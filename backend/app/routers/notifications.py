"""
Notification router.
Provides current-user notification listing and read tracking.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Notification, User
from app.schemas import NotificationOut
from app.services.notification_service import (
    get_unread_count,
    get_user_notifications,
    mark_notification_as_read,
)


router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("/", response_model=list[NotificationOut])
def list_notifications(
    unread_only: bool = False,
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Return notifications for the logged-in user only.
    """
    return get_user_notifications(db, current_user, unread_only, limit)


@router.get("/unread-count")
def unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Return unread notification count for the logged-in user.
    """
    return {"unread_count": get_unread_count(db, current_user)}


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def read_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Mark one current-user notification as read.
    """
    notification = mark_notification_as_read(db, notification_id, current_user)
    db.commit()
    db.refresh(notification)
    return notification


@router.patch("/read-all")
def read_all_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Mark all current-user notifications as read.
    """
    (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .update({Notification.is_read: True}, synchronize_session=False)
    )
    db.commit()
    return {"message": "All notifications marked as read"}
