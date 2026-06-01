"""
Rule-based AI-style dashboard insights.
"""

from datetime import datetime

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.dependencies import is_admin, is_employee, is_manager
from app.models import (
    Approval,
    ApprovalHistory,
    AuditLog,
    Comment,
    Document,
    Notification,
    Task,
    TaskActivity,
    User,
)


def visible_task_ids_query(user: User):
    query = select(Task.id)
    if is_admin(user):
        return query
    if is_manager(user):
        return query.where(
            or_(Task.created_by_id == user.id, Task.assigned_to_id == user.id)
        )
    return query.where(Task.assigned_to_id == user.id)


def visible_approval_ids_query(user: User):
    query = select(Approval.id)
    if is_admin(user):
        return query
    if is_manager(user):
        acted_approval_ids = select(ApprovalHistory.approval_id).where(
            ApprovalHistory.action_by_id == user.id
        )
        return query.where(
            or_(
                Approval.current_level == "manager",
                Approval.id.in_(acted_approval_ids),
            )
        )
    return query.where(Approval.requested_by_id == user.id)


def count_tasks(db: Session, user: User, *filters) -> int:
    return (
        db.query(func.count(Task.id))
        .filter(Task.id.in_(visible_task_ids_query(user)), *filters)
        .scalar()
        or 0
    )


def count_approvals(db: Session, user: User, *filters) -> int:
    return (
        db.query(func.count(Approval.id))
        .filter(Approval.id.in_(visible_approval_ids_query(user)), *filters)
        .scalar()
        or 0
    )


def add_insight(
    insights: list[dict],
    recommendations: list[str],
    title: str,
    message: str,
    insight_type: str,
    count: int,
    recommendation: str | None = None,
) -> None:
    if count <= 0:
        return
    insights.append(
        {
            "title": title,
            "message": message,
            "type": insight_type,
            "count": count,
        }
    )
    if recommendation and recommendation not in recommendations:
        recommendations.append(recommendation)


def generate_ai_summary(db: Session, user: User) -> dict:
    """
    Generate role-aware, rule-based workflow intelligence.
    """
    now = datetime.now()
    pending_statuses = ["todo", "in_progress", "review"]

    total_tasks = count_tasks(db, user)
    pending_tasks = count_tasks(db, user, Task.status != "done")
    high_priority_pending = count_tasks(
        db,
        user,
        Task.priority == "high",
        Task.status != "done",
    )
    delayed_tasks = count_tasks(
        db,
        user,
        Task.due_date.isnot(None),
        Task.due_date < now,
        Task.status != "done",
    )
    tasks_in_review = count_tasks(db, user, Task.status == "review")
    completed_tasks = count_tasks(db, user, Task.status == "done")
    unassigned_tasks = count_tasks(
        db,
        user,
        Task.assigned_to_id.is_(None),
        Task.status.in_(pending_statuses),
    )

    pending_approvals = count_approvals(db, user, Approval.status == "pending")
    hold_approvals = count_approvals(db, user, Approval.status == "hold")
    rejected_approvals = count_approvals(db, user, Approval.status == "rejected")
    waiting_approvals = 0
    if is_manager(user):
        waiting_approvals = count_approvals(
            db,
            user,
            Approval.current_level == "manager",
            Approval.status.in_(["pending", "hold"]),
        )
    elif is_admin(user):
        waiting_approvals = count_approvals(
            db,
            user,
            Approval.current_level == "admin",
            Approval.status.in_(["manager_approved", "hold"]),
        )

    recent_comments = (
        db.query(func.count(Comment.id))
        .filter(Comment.task_id.in_(visible_task_ids_query(user)))
    )
    if is_employee(user):
        recent_comments = recent_comments.filter(Comment.is_internal.is_(False))
    recent_comments_count = recent_comments.scalar() or 0

    recent_activity_count = (
        db.query(func.count(TaskActivity.id))
        .filter(TaskActivity.task_id.in_(visible_task_ids_query(user)))
        .scalar()
        or 0
    )

    documents_uploaded = (
        db.query(func.count(Document.id))
        .filter(
            or_(
                Document.task_id.in_(visible_task_ids_query(user)),
                Document.uploaded_by_id == user.id,
            )
        )
        .scalar()
        or 0
    )

    unread_notifications = (
        db.query(func.count(Notification.id))
        .filter(Notification.user_id == user.id, Notification.is_read.is_(False))
        .scalar()
        or 0
    )

    audit_activity = 0
    if is_admin(user):
        audit_activity = db.query(func.count(AuditLog.id)).scalar() or 0

    insights: list[dict] = []
    recommendations: list[str] = []

    add_insight(
        insights,
        recommendations,
        "Delayed Tasks",
        f"{delayed_tasks} tasks are delayed based on due date.",
        "danger",
        delayed_tasks,
        "Review delayed tasks and update their status.",
    )
    add_insight(
        insights,
        recommendations,
        "High Priority Attention",
        f"{high_priority_pending} high priority tasks are still pending.",
        "warning",
        high_priority_pending,
        "Focus on high priority pending tasks first.",
    )
    add_insight(
        insights,
        recommendations,
        "Pending Approvals",
        f"{waiting_approvals or pending_approvals} approval requests need attention.",
        "warning" if waiting_approvals else "info",
        waiting_approvals or pending_approvals,
        "Clear pending approvals to avoid workflow delays.",
    )
    add_insight(
        insights,
        recommendations,
        "Tasks In Review",
        f"{tasks_in_review} tasks are waiting in review.",
        "warning",
        tasks_in_review,
        "Review pending work and move completed tasks forward.",
    )
    add_insight(
        insights,
        recommendations,
        "Unassigned Work",
        f"{unassigned_tasks} pending tasks do not have an assignee.",
        "neutral",
        unassigned_tasks,
        "Assign unowned tasks so work has clear accountability.",
    )
    add_insight(
        insights,
        recommendations,
        "Unread Notifications",
        f"You have {unread_notifications} unread notifications.",
        "info",
        unread_notifications,
        "Check and mark notifications as read after review.",
    )
    add_insight(
        insights,
        recommendations,
        "Rejected Approvals",
        f"{rejected_approvals} approval requests were rejected.",
        "danger",
        rejected_approvals,
        "Review rejected approvals and address the feedback.",
    )
    add_insight(
        insights,
        recommendations,
        "Approvals On Hold",
        f"{hold_approvals} approval requests are on hold.",
        "warning",
        hold_approvals,
        "Follow up on approvals that are currently on hold.",
    )
    add_insight(
        insights,
        recommendations,
        "Completed Tasks",
        f"{completed_tasks} tasks are completed successfully.",
        "success",
        completed_tasks,
    )
    add_insight(
        insights,
        recommendations,
        "Document Activity",
        f"{documents_uploaded} documents are available in your workflow scope.",
        "info",
        documents_uploaded,
    )
    if is_admin(user):
        add_insight(
            insights,
            recommendations,
            "Audit Activity",
            f"{audit_activity} audit log entries are recorded.",
            "neutral",
            audit_activity,
        )

    if not insights:
        return {
            "summary": "No major workflow issues found right now.",
            "insights": [],
            "recommendations": ["Start by creating and assigning tasks."],
        }

    role_scope = "system" if is_admin(user) else "team" if is_manager(user) else "personal"
    summary_parts = [
        f"{role_scope.title()} insight: {pending_tasks} pending tasks out of {total_tasks} visible tasks."
    ]
    if high_priority_pending:
        summary_parts.append(f"{high_priority_pending} high priority tasks need attention.")
    if delayed_tasks:
        summary_parts.append(f"{delayed_tasks} tasks are delayed.")
    if waiting_approvals:
        summary_parts.append(f"{waiting_approvals} approvals are waiting for your role.")
    if unread_notifications:
        summary_parts.append(f"{unread_notifications} notifications are unread.")
    if recent_activity_count or recent_comments_count:
        summary_parts.append(
            f"Recent collaboration includes {recent_activity_count} activity events and {recent_comments_count} comments."
        )

    if not recommendations:
        recommendations.append("Keep monitoring tasks and approvals from the dashboard.")

    return {
        "summary": " ".join(summary_parts),
        "insights": insights,
        "recommendations": recommendations,
    }


def activity_item(
    item_type: str,
    title: str,
    message: str,
    user_id: int | None,
    entity: str,
    entity_id: int | None,
    created_at,
) -> dict:
    return {
        "type": item_type,
        "title": title,
        "message": message,
        "user_id": user_id,
        "entity": entity,
        "entity_id": entity_id,
        "created_at": created_at or datetime.min,
    }


def get_activity_feed(db: Session, user: User, limit: int = 15) -> list[dict]:
    """
    Return combined role-aware dashboard activity feed.
    """
    safe_limit = min(max(limit, 1), 50)
    items: list[dict] = []

    task_rows = (
        db.query(TaskActivity)
        .filter(TaskActivity.task_id.in_(visible_task_ids_query(user)))
        .order_by(TaskActivity.created_at.desc(), TaskActivity.id.desc())
        .limit(safe_limit)
        .all()
    )
    for row in task_rows:
        items.append(
            activity_item(
                "task_activity",
                row.action.replace("_", " ").title(),
                row.details or "Task activity recorded",
                row.user_id,
                "task",
                row.task_id,
                row.created_at,
            )
        )

    approval_rows = (
        db.query(ApprovalHistory)
        .filter(ApprovalHistory.approval_id.in_(visible_approval_ids_query(user)))
        .order_by(ApprovalHistory.created_at.desc(), ApprovalHistory.id.desc())
        .limit(safe_limit)
        .all()
    )
    for row in approval_rows:
        items.append(
            activity_item(
                "approval_history",
                f"Approval {row.action}",
                row.comment or f"Approval request {row.action}",
                row.action_by_id,
                "approval",
                row.approval_id,
                row.created_at,
            )
        )

    document_rows = (
        db.query(Document)
        .filter(
            or_(
                Document.task_id.in_(visible_task_ids_query(user)),
                Document.uploaded_by_id == user.id,
            )
        )
        .order_by(Document.created_at.desc(), Document.id.desc())
        .limit(safe_limit)
        .all()
    )
    for row in document_rows:
        items.append(
            activity_item(
                "document",
                "Document uploaded",
                f"{row.file_name} uploaded",
                row.uploaded_by_id,
                "document",
                row.id,
                row.created_at,
            )
        )

    comment_query = (
        db.query(Comment)
        .filter(Comment.task_id.in_(visible_task_ids_query(user)))
    )
    if is_employee(user):
        comment_query = comment_query.filter(Comment.is_internal.is_(False))
    for row in (
        comment_query.order_by(Comment.created_at.desc(), Comment.id.desc())
        .limit(safe_limit)
        .all()
    ):
        items.append(
            activity_item(
                "comment",
                "Comment added",
                row.content[:120],
                row.user_id,
                "task",
                row.task_id,
                row.created_at,
            )
        )

    notification_rows = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(safe_limit)
        .all()
    )
    for row in notification_rows:
        items.append(
            activity_item(
                "notification",
                type_title(row.notification_type),
                row.message,
                row.user_id,
                row.related_entity or "notification",
                row.related_entity_id,
                row.created_at,
            )
        )

    if is_admin(user):
        audit_rows = (
            db.query(AuditLog)
            .order_by(AuditLog.timestamp.desc(), AuditLog.id.desc())
            .limit(safe_limit)
            .all()
        )
        for row in audit_rows:
            items.append(
                activity_item(
                    "audit_log",
                    row.action.replace("_", " ").title(),
                    f"{row.action} on {row.entity}",
                    row.user_id,
                    row.entity,
                    row.entity_id,
                    row.timestamp,
                )
            )

    return sorted(items, key=lambda item: item["created_at"], reverse=True)[:safe_limit]


def type_title(notification_type: str | None) -> str:
    if not notification_type:
        return "Notification"
    return notification_type.replace("_", " ").title()
