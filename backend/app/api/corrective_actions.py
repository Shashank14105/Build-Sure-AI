from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.database.models import (
    Alert,
    ConstructionRiskAssessment,
    CorrectiveAction,
    Project,
)

router = APIRouter(
    prefix="/api/projects",
    tags=["Corrective Actions"],
)

VALID_FINDING_TYPES = {
    "safety",
    "ppe",
    "site_risk",
    "compliance",
    "insurance",
}
VALID_STATUSES = {"pending", "in_progress", "completed"}


class CorrectiveActionCreate(BaseModel):
    finding_type: str
    finding_id: int | None = None
    assessment_id: int | None = None
    alert_id: int | None = None
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1)
    severity: str | None = None
    source_key: str | None = None


class CorrectiveActionUpdate(BaseModel):
    status: str


def verify_project(project_id: int, db: Session) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


def validate_scoped_links(
    project_id: int,
    assessment_id: int | None,
    alert_id: int | None,
    db: Session,
) -> None:
    if assessment_id is not None:
        assessment = db.query(ConstructionRiskAssessment).filter(
            ConstructionRiskAssessment.id == assessment_id,
            ConstructionRiskAssessment.project_id == project_id,
        ).first()
        if not assessment:
            raise HTTPException(
                status_code=404,
                detail="Assessment not found in this project",
            )

    if alert_id is not None:
        alert = db.query(Alert).filter(
            Alert.id == alert_id,
            Alert.project_id == project_id,
        ).first()
        if not alert:
            raise HTTPException(
                status_code=404,
                detail="Alert not found in this project",
            )


def serialize_action(action: CorrectiveAction) -> dict:
    return {
        "id": action.id,
        "project_id": action.project_id,
        "finding_type": action.finding_type,
        "finding_id": action.finding_id,
        "assessment_id": action.assessment_id,
        "alert_id": action.alert_id,
        "title": action.title,
        "description": action.description,
        "severity": action.severity,
        "status": action.status,
        "source_key": action.source_key,
        "created_at": action.created_at.isoformat() if action.created_at else None,
        "updated_at": action.updated_at.isoformat() if action.updated_at else None,
        "completed_at": action.completed_at.isoformat() if action.completed_at else None,
    }


@router.get("/{project_id}/corrective-actions")
def list_corrective_actions(
    project_id: int,
    status: str | None = None,
    db: Session = Depends(get_db),
):
    verify_project(project_id, db)
    if status is not None and status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid action status")

    query = db.query(CorrectiveAction).filter(
        CorrectiveAction.project_id == project_id
    )
    if status is not None:
        query = query.filter(CorrectiveAction.status == status)

    actions = query.order_by(
        CorrectiveAction.created_at.desc(),
        CorrectiveAction.id.desc(),
    ).all()

    return {
        "project_id": project_id,
        "total_actions": len(actions),
        "actions": [serialize_action(action) for action in actions],
    }


@router.post("/{project_id}/corrective-actions", status_code=201)
def create_corrective_action(
    project_id: int,
    payload: CorrectiveActionCreate,
    db: Session = Depends(get_db),
):
    verify_project(project_id, db)

    if payload.finding_type not in VALID_FINDING_TYPES:
        raise HTTPException(status_code=400, detail="Invalid finding type")

    validate_scoped_links(
        project_id,
        payload.assessment_id,
        payload.alert_id,
        db,
    )

    if payload.source_key:
        existing = db.query(CorrectiveAction).filter(
            CorrectiveAction.project_id == project_id,
            CorrectiveAction.source_key == payload.source_key,
        ).first()
        if existing:
            raise HTTPException(
                status_code=409,
                detail="A corrective action already exists for this finding",
            )

    action = CorrectiveAction(
        project_id=project_id,
        finding_type=payload.finding_type,
        finding_id=payload.finding_id,
        assessment_id=payload.assessment_id,
        alert_id=payload.alert_id,
        title=payload.title,
        description=payload.description,
        severity=payload.severity,
        status="pending",
        source_key=payload.source_key,
    )
    db.add(action)
    db.commit()
    db.refresh(action)
    return serialize_action(action)


@router.patch("/{project_id}/corrective-actions/{action_id}")
def update_corrective_action(
    project_id: int,
    action_id: int,
    payload: CorrectiveActionUpdate,
    db: Session = Depends(get_db),
):
    verify_project(project_id, db)
    if payload.status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid action status")

    action = db.query(CorrectiveAction).filter(
        CorrectiveAction.id == action_id,
        CorrectiveAction.project_id == project_id,
    ).first()
    if not action:
        raise HTTPException(
            status_code=404,
            detail="Corrective action not found in this project",
        )

    action.status = payload.status
    action.completed_at = (
        datetime.now(timezone.utc)
        if payload.status == "completed"
        else None
    )
    db.commit()
    db.refresh(action)
    return serialize_action(action)
