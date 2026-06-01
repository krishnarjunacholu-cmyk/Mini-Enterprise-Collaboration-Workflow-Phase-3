"""
Document management router.
Handles upload, versioning, task-scoped document lists, and downloads.
"""

from datetime import UTC, datetime
from pathlib import Path
import re

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, is_admin, is_employee, is_manager
from app.models import Document, Task, User
from app.schemas import DocumentOut
from app.services.audit_service import create_audit_log
from app.services.notification_service import create_bulk_notifications, unique_user_ids


router = APIRouter(prefix="/documents", tags=["Documents"])

UPLOAD_DIR = Path("uploads/documents")
ALLOWED_EXTENSIONS = {"pdf", "doc", "docx", "xls", "xlsx", "png", "jpg", "jpeg", "txt"}
MAX_FILE_SIZE = 10 * 1024 * 1024


def safe_file_name(file_name: str) -> str:
    name = Path(file_name).name.strip()
    name = re.sub(r"[^A-Za-z0-9._-]", "_", name)
    return name or "document"


def file_extension(file_name: str) -> str:
    return Path(file_name).suffix.lower().lstrip(".")


def get_task_or_404(task_id: int, db: Session) -> Task:
    task = db.query(Task).filter(Task.id == task_id).first()
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found",
        )
    return task


def ensure_can_access_task(user: User, task: Task) -> None:
    if is_admin(user):
        return
    if is_manager(user) and (
        task.created_by_id == user.id or task.assigned_to_id == user.id
    ):
        return
    if is_employee(user) and task.assigned_to_id == user.id:
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have permission to access this task",
    )


def ensure_can_access_document(user: User, document: Document) -> None:
    if is_admin(user):
        return

    if document.task is None:
        if document.uploaded_by_id == user.id:
            return
    else:
        ensure_can_access_task(user, document.task)
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have permission to access this document",
    )


def next_document_version(db: Session, file_name: str, task_id: int | None) -> int:
    query = db.query(Document).filter(Document.file_name == file_name)
    if task_id is None:
        query = query.filter(Document.task_id.is_(None))
    else:
        query = query.filter(Document.task_id == task_id)

    latest = query.order_by(Document.version.desc()).first()
    return (latest.version + 1) if latest else 1


def save_upload_file(upload_file: UploadFile, saved_path: Path) -> None:
    total_size = 0
    with saved_path.open("wb") as destination:
        while chunk := upload_file.file.read(1024 * 1024):
            total_size += len(chunk)
            if total_size > MAX_FILE_SIZE:
                destination.close()
                saved_path.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="File size exceeds 10 MB limit",
                )
            destination.write(chunk)


@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def upload_document(
    file: UploadFile = File(...),
    task_id: int | None = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Upload a document, optionally linked to a task, with versioning.
    """
    original_file_name = safe_file_name(file.filename or "")
    extension = file_extension(original_file_name)
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type",
        )

    task = None
    if task_id is not None:
        task = get_task_or_404(task_id, db)
        ensure_can_access_task(current_user, task)

    version = next_document_version(db, original_file_name, task_id)
    timestamp = datetime.now(UTC).strftime("%Y%m%d%H%M%S%f")
    stem = Path(original_file_name).stem
    saved_name = f"{stem}_task{task_id or 'general'}_v{version}_{timestamp}.{extension}"
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    saved_path = UPLOAD_DIR / saved_name

    save_upload_file(file, saved_path)

    document = Document(
        file_name=original_file_name,
        file_path=str(saved_path),
        version=version,
        uploaded_by_id=current_user.id,
        task_id=task.id if task else None,
    )
    db.add(document)
    db.flush()
    create_audit_log(
        db=db,
        user_id=current_user.id,
        action="document_uploaded",
        entity="document",
        entity_id=document.id,
    )
    if task is not None:
        recipient_ids = [
            user_id
            for user_id in unique_user_ids([task.created_by_id, task.assigned_to_id])
            if user_id != current_user.id
        ]
        create_bulk_notifications(
            db=db,
            user_ids=recipient_ids,
            message=f"New document uploaded for task: {task.title}",
            notification_type="document_uploaded",
            related_entity="task",
            related_entity_id=task.id,
        )
    db.commit()
    db.refresh(document)
    return document


@router.get("/task/{task_id}", response_model=list[DocumentOut])
def list_task_documents(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Return documents linked to a task.
    """
    task = get_task_or_404(task_id, db)
    ensure_can_access_task(current_user, task)
    return (
        db.query(Document)
        .filter(Document.task_id == task.id)
        .order_by(Document.created_at.desc(), Document.version.desc(), Document.id.desc())
        .all()
    )


@router.get("/{document_id}")
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Download a document if the current user has access.
    """
    document = db.query(Document).filter(Document.id == document_id).first()
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    ensure_can_access_document(current_user, document)

    file_path = Path(document.file_path)
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document file not found",
        )

    create_audit_log(
        db=db,
        user_id=current_user.id,
        action="document_downloaded",
        entity="document",
        entity_id=document.id,
    )
    db.commit()

    return FileResponse(
        path=file_path,
        filename=document.file_name,
        media_type="application/octet-stream",
    )
