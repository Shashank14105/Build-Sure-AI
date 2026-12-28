from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.database.models import (
    Project,
    PPEViolation,
    SafetyIncident,
    Alert,
)

router = APIRouter(prefix="/api/projects", tags=["Safety"])


def verify_project(project_id: int, db: Session):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    return project


@router.get("/{project_id}/safety/summary")
def get_safety_summary(project_id: int, db: Session = Depends(get_db)):
    project = verify_project(project_id, db)

    violations = db.query(PPEViolation).filter(
        PPEViolation.project_id == project_id
    ).all()

    incidents = db.query(SafetyIncident).filter(
        SafetyIncident.project_id == project_id
    ).all()

    alerts = db.query(Alert).filter(
        Alert.project_id == project_id
    ).all()

    violation_breakdown = {}

    for violation in violations:
        violation_type = violation.violation_type or "Unknown"
        violation_breakdown[violation_type] = (
            violation_breakdown.get(violation_type, 0) + 1
        )

    pending_verification = sum(
        1 for v in violations
        if v.verification_status != "verified"
    )

    verified_violations = sum(
        1 for v in violations
        if v.verification_status == "verified"
    )

    unverified_incidents = sum(
        1 for i in incidents
        if i.verification_status != "verified"
    )

    unread_alerts = sum(1 for a in alerts if not a.is_read)

    return {
        "project_id": project_id,
        "project_name": project.name,
        "statistics": {
            "total_ppe_violations": len(violations),
            "pending_verification": pending_verification,
            "verified_violations": verified_violations,
            "total_incidents": len(incidents),
            "unverified_incidents": unverified_incidents,
            "total_alerts": len(alerts),
            "unread_alerts": unread_alerts,
        },
        "violation_breakdown": violation_breakdown,
    }


@router.get("/{project_id}/safety/violations")
def get_safety_violations(project_id: int, db: Session = Depends(get_db)):
    verify_project(project_id, db)

    violations = (
        db.query(PPEViolation)
        .filter(PPEViolation.project_id == project_id)
        .order_by(PPEViolation.created_at.desc())
        .all()
    )

    return {
        "project_id": project_id,
        "total_violations": len(violations),
        "violations": [
            {
                "id": v.id,
                "analysis_id": v.analysis_id,
                "violation_type": v.violation_type,
                "confidence": v.confidence,
                "timestamp_seconds": v.timestamp_seconds,
                "verification_status": v.verification_status,
                "created_at": v.created_at,
            }
            for v in violations
        ],
    }


@router.get("/{project_id}/safety/alerts")
def get_safety_alerts(project_id: int, db: Session = Depends(get_db)):
    verify_project(project_id, db)

    alerts = (
        db.query(Alert)
        .filter(Alert.project_id == project_id)
        .order_by(Alert.created_at.desc())
        .all()
    )

    return {
        "project_id": project_id,
        "total_alerts": len(alerts),
        "unread_alerts": sum(1 for a in alerts if not a.is_read),
        "alerts": [
            {
                "id": a.id,
                "alert_type": a.alert_type,
                "message": a.message,
                "severity": a.severity,
                "is_read": a.is_read,
                "created_at": a.created_at,
            }
            for a in alerts
        ],
    }


@router.patch("/{project_id}/safety/alerts/{alert_id}/read")
def update_safety_alert_read_state(
    project_id: int,
    alert_id: int,
    is_read: bool = Body(..., embed=True),
    db: Session = Depends(get_db),
):
    verify_project(project_id, db)

    alert = db.query(Alert).filter(
        Alert.id == alert_id,
        Alert.project_id == project_id,
    ).first()

    if not alert:
        raise HTTPException(
            status_code=404,
            detail="Safety alert not found in this project",
        )

    alert.is_read = is_read
    db.commit()
    db.refresh(alert)

    return {
        "message": "Safety alert read state updated",
        "project_id": project_id,
        "alert_id": alert.id,
        "is_read": alert.is_read,
    }


@router.patch(
    "/{project_id}/safety/violations/{violation_id}/verification"
)
def update_ppe_verification(
    project_id: int,
    violation_id: int,
    verification_status: str = Body(..., embed=True),
    db: Session = Depends(get_db),
):
    allowed_statuses = {
        "requires_human_verification",
        "verified",
        "rejected",
    }

    if verification_status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid verification status",
        )

    verify_project(project_id, db)

    violation = db.query(PPEViolation).filter(
        PPEViolation.id == violation_id,
        PPEViolation.project_id == project_id,
    ).first()

    if not violation:
        raise HTTPException(
            status_code=404,
            detail="PPE violation not found in this project",
        )

    violation.verification_status = verification_status

    db.commit()
    db.refresh(violation)

    return {
        "message": "PPE verification status updated",
        "project_id": project_id,
        "violation_id": violation.id,
        "verification_status": violation.verification_status,
    }
