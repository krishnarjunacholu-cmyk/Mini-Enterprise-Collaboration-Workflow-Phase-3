"""
Audit logging helpers.
"""

from sqlalchemy.orm import Session

from app.models import AuditLog


def create_audit_log(
    db: Session,
    user_id: int | None,
    action: str,
    entity: str,
    entity_id: int | None = None,
) -> AuditLog:
    """
    Add an immutable audit log row.

    The caller owns the transaction commit so audit rows are saved with the
    business action that caused them.
    """
    audit_log = AuditLog(
        user_id=user_id,
        action=action,
        entity=entity,
        entity_id=entity_id,
    )
    db.add(audit_log)
    return audit_log
