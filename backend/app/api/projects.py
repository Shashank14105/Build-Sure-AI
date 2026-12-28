
import mimetypes
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Body
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database.database import get_db
from app.database.models import Project, MediaFile, Analysis, Detection, SiteRisk

router = APIRouter(
    prefix="/api/projects",
    tags=["Projects"]
)

BACKEND_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIR = BACKEND_DIR / "uploads"


# Request schema
class ProjectCreate(BaseModel):
    name: str
    description: str | None = None
    location: str | None = None


# Response schema
class ProjectResponse(BaseModel):
    id: int
    name: str
    description: str | None
    location: str | None
    status: str

    model_config = ConfigDict(from_attributes=True)


# Create a project
@router.post("/", response_model=ProjectResponse, status_code=201)
def create_project(
    project_data: ProjectCreate,
    db: Session = Depends(get_db)
):
    project = Project(
        name=project_data.name,
        description=project_data.description,
        location=project_data.location
    )

    db.add(project)
    db.commit()
    db.refresh(project)

    return project


# Get all projects
@router.get("/", response_model=list[ProjectResponse])
def get_projects(db: Session = Depends(get_db)):
    return db.query(Project).order_by(Project.id.desc()).all()


# Get one project
@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: int,
    db: Session = Depends(get_db)
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return project


@router.get("/{project_id}/media")
def get_project_media(
    project_id: int,
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    media_files = (
        db.query(MediaFile)
        .filter(MediaFile.project_id == project_id)
        .order_by(MediaFile.uploaded_at.desc(), MediaFile.id.desc())
        .all()
    )
    analyses = (
        db.query(Analysis)
        .filter(Analysis.project_id == project_id)
        .order_by(Analysis.id.desc())
        .all()
    )

    analyses_by_media: dict[int, list[Analysis]] = {}
    for analysis in analyses:
        analyses_by_media.setdefault(analysis.media_file_id, []).append(analysis)

    return {
        "project_id": project_id,
        "total_media": len(media_files),
        "media_files": [
            {
                "id": media.id,
                "project_id": media.project_id,
                "original_filename": media.original_filename,
                "media_type": media.media_type,
                "file_size": media.file_size,
                "duration_seconds": media.duration_seconds,
                "status": media.status,
                "uploaded_at": media.uploaded_at,
                "media_url": (
                    f"/api/projects/{project_id}/media/{media.id}/file"
                ),
                "analyses": [
                    {
                        "analysis_id": analysis.id,
                        "analysis_type": analysis.analysis_type,
                        "status": analysis.status,
                        "risk_score": analysis.risk_score,
                        "risk_level": analysis.risk_level,
                        "total_detections": analysis.total_detections,
                        "created_at": analysis.created_at,
                    }
                    for analysis in analyses_by_media.get(media.id, [])
                ],
            }
            for media in media_files
        ],
    }


@router.get("/{project_id}/media/{media_id}/file")
def get_project_media_file(
    project_id: int,
    media_id: int,
    db: Session = Depends(get_db),
):
    media = db.query(MediaFile).filter(
        MediaFile.id == media_id,
        MediaFile.project_id == project_id,
    ).first()

    if not media:
        raise HTTPException(status_code=404, detail="Media file not found")

    backend_dir = BACKEND_DIR.resolve()
    upload_dir = UPLOAD_DIR.resolve()
    stored_path = Path(media.storage_path)
    file_path = (
        stored_path.resolve()
        if stored_path.is_absolute()
        else (backend_dir / stored_path).resolve()
    )

    try:
        file_path.relative_to(upload_dir)
    except ValueError:
        raise HTTPException(status_code=404, detail="Media file not found")

    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Media file not found")

    media_type = mimetypes.guess_type(file_path.name)[0]
    return FileResponse(
        path=str(file_path),
        media_type=media_type or "application/octet-stream",
    )


@router.get("/{project_id}/analytics")
def get_project_analytics(
    project_id: int,
    db: Session = Depends(get_db)
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    total_uploads = db.query(func.count(MediaFile.id)).filter(
        MediaFile.project_id == project_id
    ).scalar() or 0

    total_analyses = db.query(func.count(Analysis.id)).filter(
        Analysis.project_id == project_id
    ).scalar() or 0

    total_detections = db.query(
        func.coalesce(func.sum(Analysis.total_detections), 0)
    ).filter(
        Analysis.project_id == project_id
    ).scalar() or 0

    unverified_risks = db.query(func.count(SiteRisk.id)).filter(
        SiteRisk.project_id == project_id,
        SiteRisk.verification_status == "requires_human_verification"
    ).scalar() or 0

    media_distribution = db.query(
        MediaFile.media_type,
        func.count(MediaFile.id)
    ).filter(
        MediaFile.project_id == project_id
    ).group_by(
        MediaFile.media_type
    ).all()

    risk_distribution = db.query(
        Analysis.risk_level,
        func.count(Analysis.id)
    ).filter(
        Analysis.project_id == project_id
    ).group_by(
        Analysis.risk_level
    ).all()

    hazard_distribution = db.query(
        SiteRisk.hazard_type,
        func.count(SiteRisk.id)
    ).filter(
        SiteRisk.project_id == project_id
    ).group_by(
        SiteRisk.hazard_type
    ).all()

    return {
        "project_id": project_id,
        "project_name": project.name,
        "total_uploads": total_uploads,
        "total_analyses": total_analyses,
        "total_detections": int(total_detections),
        "unverified_risks": unverified_risks,
        "media_distribution": {
            str(media_type): count
            for media_type, count in media_distribution
        },
        "risk_distribution": {
            str(level): count
            for level, count in risk_distribution
        },
        "hazard_distribution": {
            str(hazard): count
            for hazard, count in hazard_distribution
        }
    }


@router.get("/{project_id}/risks")
def get_project_risks(
    project_id: int,
    db: Session = Depends(get_db)
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    risks = db.query(SiteRisk).filter(
        SiteRisk.project_id == project_id
    ).order_by(
        SiteRisk.id.desc()
    ).all()

    return {
        "project_id": project_id,
        "total_risks": len(risks),
        "risks": [
            {
                "id": risk.id,
                "hazard_type": risk.hazard_type,
                "severity": risk.severity,
                "confidence": risk.confidence,
                "description": risk.description,
                "recommendation": risk.recommendation,
                "timestamp_seconds": risk.timestamp_seconds,
                "verification_status": risk.verification_status,
            }
            for risk in risks
        ]
    }


@router.patch("/{project_id}/risks/{risk_id}/verification")
def update_risk_verification(
    project_id: int,
    risk_id: int,
    verification_status: str = Body(..., embed=True),
    db: Session = Depends(get_db)
):
    allowed_statuses = {
        "requires_human_verification",
        "verified",
        "rejected"
    }

    if verification_status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid verification status"
        )

    risk = db.query(SiteRisk).filter(
        SiteRisk.id == risk_id,
        SiteRisk.project_id == project_id
    ).first()

    if not risk:
        raise HTTPException(
            status_code=404,
            detail="Risk finding not found in this project"
        )

    risk.verification_status = verification_status

    db.commit()
    db.refresh(risk)

    return {
        "message": "Risk verification status updated",
        "risk_id": risk.id,
        "project_id": project_id,
        "verification_status": risk.verification_status
    }
