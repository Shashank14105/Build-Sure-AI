
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.database.models import Project, Analysis, VideoFrame

router = APIRouter(prefix="/api/projects", tags=["Frame Gallery"])


@router.get("/{project_id}/frames")
def get_project_frames(
    project_id: int,
    analysis_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    query = (
        db.query(VideoFrame)
        .join(Analysis, VideoFrame.analysis_id == Analysis.id)
        .filter(Analysis.project_id == project_id)
    )

    if analysis_id is not None:
        query = query.filter(VideoFrame.analysis_id == analysis_id)

    frames = query.order_by(
        VideoFrame.analysis_id,
        VideoFrame.frame_number
    ).all()

    return {
        "project_id": project_id,
        "total_frames": len(frames),
        "frames": [
            {
                "id": frame.id,
                "analysis_id": frame.analysis_id,
                "frame_number": frame.frame_number,
                "timestamp_seconds": frame.timestamp_seconds,
                "detection_count": frame.detection_count,
                "frame_path": frame.frame_path,
                "frame_url": "/" + frame.frame_path.replace("\\", "/").lstrip("/")
            }
            for frame in frames
        ],
    }
