
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.database.models import (
    Project,
    Analysis,
    MediaFile,
    Detection,
    PPEViolation,
    ConstructionRiskAssessment,
)

router = APIRouter(prefix="/api/projects", tags=["Analysis History"])


@router.get("/{project_id}/analyses")
def get_project_analyses(
    project_id: int,
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    analyses = (
        db.query(Analysis)
        .filter(Analysis.project_id == project_id)
        .order_by(Analysis.id.desc())
        .all()
    )

    results = []

    for analysis in analyses:
        media = db.query(MediaFile).filter(
            MediaFile.id == analysis.media_file_id
        ).first()

        results.append({
            "analysis_id": analysis.id,
            "media_file_id": analysis.media_file_id,
            "filename": media.original_filename if media else None,
            "media_type": media.media_type if media else None,
            "risk_score": analysis.risk_score,
            "risk_level": analysis.risk_level,
            "total_detections": analysis.total_detections,
        })

    return {
        "project_id": project_id,
        "total_analyses": len(results),
        "analyses": results,
    }


@router.get("/{project_id}/analyses/{analysis_id}")
def get_project_analysis_detail(
    project_id: int,
    analysis_id: int,
    db: Session = Depends(get_db),
):
    analysis = (
        db.query(Analysis)
        .filter(
            Analysis.id == analysis_id,
            Analysis.project_id == project_id,
        )
        .first()
    )

    if not analysis:
        raise HTTPException(
            status_code=404,
            detail="Analysis not found in this project",
        )

    media = db.query(MediaFile).filter(
        MediaFile.id == analysis.media_file_id,
        MediaFile.project_id == project_id,
    ).first()
    detections = (
        db.query(Detection)
        .filter(Detection.analysis_id == analysis_id)
        .order_by(Detection.id)
        .all()
    )
    ppe_violations = (
        db.query(PPEViolation)
        .filter(
            PPEViolation.project_id == project_id,
            PPEViolation.analysis_id == analysis_id,
        )
        .order_by(PPEViolation.id)
        .all()
    )

    return {
        "project_id": project_id,
        "analysis_id": analysis.id,
        "analysis_type": analysis.analysis_type,
        "status": analysis.status,
        "risk_score": analysis.risk_score,
        "risk_level": analysis.risk_level,
        "total_detections": analysis.total_detections,
        "created_at": analysis.created_at,
        "result_data": analysis.result_data,
        "media_file": (
            {
                "id": media.id,
                "original_filename": media.original_filename,
                "media_type": media.media_type,
                "media_url": (
                    f"/api/projects/{project_id}/media/{media.id}/file"
                ),
            }
            if media
            else None
        ),
        "detections": [
            {
                "id": detection.id,
                "class_id": detection.class_id,
                "class_name": detection.class_name,
                "confidence": detection.confidence,
                "bounding_box": detection.bounding_box,
                "timestamp_seconds": detection.timestamp_seconds,
            }
            for detection in detections
        ],
        "ppe_violations": [
            {
                "id": violation.id,
                "violation_type": violation.violation_type,
                "confidence": violation.confidence,
                "timestamp_seconds": violation.timestamp_seconds,
                "verification_status": violation.verification_status,
                "created_at": violation.created_at,
            }
            for violation in ppe_violations
        ],
    }


@router.get("/{project_id}/risk-intelligence/history")
def get_risk_intelligence_history(
    project_id: int,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """
    Retrieve paginated unified risk assessment history.
    """

    # 1. Verify project exists.
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    # 2. Build project-specific assessment query.
    query = db.query(ConstructionRiskAssessment).filter(
        ConstructionRiskAssessment.project_id == project_id
    )

    # 3. Get total count before pagination.
    total_assessments = query.count()

    # 4. Retrieve the requested page.
    assessments = (
        query
        .order_by(
            ConstructionRiskAssessment.created_at.desc(),
            ConstructionRiskAssessment.id.desc()
        )
        .offset(skip)
        .limit(limit)
        .all()
    )

    # 5. Prepare results.
    results = []

    for assessment in assessments:
        results.append({
            "assessment_id": assessment.id,
            "risk_score": assessment.risk_score,
            "risk_level": assessment.risk_level,
            "assessment_status": assessment.assessment_status,
            "created_at": (
                assessment.created_at.isoformat()
                if assessment.created_at else None
            ),
            "site_risk_assessment": assessment.site_risk_result,
            "safety_assessment": assessment.safety_result,
            "compliance_assessment": assessment.compliance_result,
            "insurance_assessment": assessment.insurance_result,
            "recommendations": assessment.recommendations,
        })

    # 6. Return paginated history.
    return {
        "project_id": project_id,
        "project_name": project.name,
        "total_assessments": total_assessments,
        "skip": skip,
        "limit": limit,
        "returned_assessments": len(results),
        "has_more": skip + len(results) < total_assessments,
        "assessment_history": results,
    }
    """
    Retrieve unified risk assessment history for a project.
    """

    # 1. Verify project exists.
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    # 2. Retrieve assessments, newest first.
    assessments = (
        db.query(ConstructionRiskAssessment)
        .filter(
            ConstructionRiskAssessment.project_id == project_id
        )
        .order_by(
            ConstructionRiskAssessment.created_at.desc()
        )
        .all()
    )

    # 3. Prepare assessment history.
    results = []

    for assessment in assessments:
        results.append({
            "assessment_id": assessment.id,
            "risk_score": assessment.risk_score,
            "risk_level": assessment.risk_level,
            "assessment_status": assessment.assessment_status,
            "created_at": (
                assessment.created_at.isoformat()
                if assessment.created_at else None
            ),
            "site_risk_assessment": assessment.site_risk_result,
            "safety_assessment": assessment.safety_result,
            "compliance_assessment": assessment.compliance_result,
            "insurance_assessment": assessment.insurance_result,
            "recommendations": assessment.recommendations,
        })

    # 4. Return history.
    return {
        "project_id": project_id,
        "project_name": project.name,
        "total_assessments": len(results),
        "assessment_history": results,
    }

@router.get("/{project_id}/risk-intelligence/{assessment_id}")
def get_risk_intelligence_assessment(
    project_id: int,
    assessment_id: int,
    db: Session = Depends(get_db),
):
    """
    Retrieve an individual unified risk assessment.
    """

    # 1. Verify project exists.
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    # 2. Retrieve the requested assessment.
    assessment = (
        db.query(ConstructionRiskAssessment)
        .filter(
            ConstructionRiskAssessment.id == assessment_id,
            ConstructionRiskAssessment.project_id == project_id
        )
        .first()
    )

    if not assessment:
        raise HTTPException(
            status_code=404,
            detail="Risk assessment not found"
        )

    # 3. Return complete assessment details.
    return {
        "project_id": project_id,
        "project_name": project.name,
        "assessment_id": assessment.id,
        "risk_score": assessment.risk_score,
        "risk_level": assessment.risk_level,
        "assessment_status": assessment.assessment_status,
        "created_at": (
            assessment.created_at.isoformat()
            if assessment.created_at else None
        ),
        "site_risk_assessment": assessment.site_risk_result,
        "safety_assessment": assessment.safety_result,
        "compliance_assessment": assessment.compliance_result,
        "insurance_assessment": assessment.insurance_result,
        "recommendations": assessment.recommendations,
    }