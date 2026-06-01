"""
Notification helpers for user-specific workflow messages.
"""

from collections.abc import Iterable

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import Notification, User
from app.services.audit_service import create_audit_log


def unique_user_ids(user_ids: Iterable[int | None]) -> list[int]:
    """
    Return user ids without duplicates while keeping original order.
    """
    seen = set()
    unique_ids = []
    for user_id in user_ids:
        if user_id is None or user_id in seen:
            continue
        seen.add(user_id)
        unique_ids.append(user_id)
    return unique_ids


def create_notification(
    db: Session,
    user_id: int,
    message: str,
    notification_type: str | None = None,
    related_entity: str | None = None,
    related_entity_id: int | None = None,
) -> Notification:
    """
    Create one user-specific notification.
    """
    notification = Notification(
        user_id=user_id,
        message=message,
        notification_type=notification_type,
        related_entity=related_entity,
        related_entity_id=related_entity_id,
    )
    db.add(notification)
    db.flush()
    create_audit_log(
        db=db,
        user_id=user_id,
        action="notification_created",
        entity="notification",
        entity_id=notification.id,
    )
    return notification


def create_bulk_notifications(
    db: Session,
    user_ids: Iterable[int | None],
    message: str,
    notification_type: str | None = None,
    related_entity: str | None = None,
    related_entity_id: int | None = None,
) -> list[Notification]:
    """
    Create notifications for several users without duplicates.
    """
    return [
        create_notification(
            db=db,
            user_id=user_id,
            message=message,
            notification_type=notification_type,
            related_entity=related_entity,
            related_entity_id=related_entity_id,
        )
        for user_id in unique_user_ids(user_ids)
    ]


def get_notification_for_user(
    db: Session,
    notification_id: int,
    current_user: User,
) -> Notification:
    """
    Return a notification only if it belongs to the current user.
    """
    notification = (
        db.query(Notification)
        .filter(Notification.id == notification_id)
        .first()
    )
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )
    if notification.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this notification",
        )
    return notification


def mark_notification_as_read(
    db: Session,
    notification_id: int,
    current_user: User,
) -> Notification:
    """
    Mark one current-user notification as read.
    """
    notification = get_notification_for_user(db, notification_id, current_user)
    notification.is_read = True
    return notification


def get_user_notifications(
    db: Session,
    current_user: User,
    unread_only: bool = False,
    limit: int = 20,
) -> list[Notification]:
    """
    Return current-user notifications ordered newest first.
    """
    safe_limit = min(max(limit, 1), 100)
    query = db.query(Notification).filter(Notification.user_id == current_user.id)
    if unread_only:
        query = query.filter(Notification.is_read.is_(False))
    return (
        query.order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(safe_limit)
        .all()
    )


def get_unread_count(db: Session, current_user: User) -> int:
    """
    Return unread notification count for the current user.
    """
    return (
        db.query(Notification)
        .filter(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
        )
        .count()
    )
