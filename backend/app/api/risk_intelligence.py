
import logging

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.database.models import (
    Project,
    Analysis,
    Detection,
    ConstructionRiskAssessment,
)

from app.risk_engine.construction_risk_engine import (
    ConstructionRiskIntelligenceEngine
)

from app.schemas.risk_intelligence import RiskIntelligenceRequest

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/risk-intelligence",
    tags=["Risk Intelligence"]
)

risk_engine = ConstructionRiskIntelligenceEngine()


@router.post("/analyze")
def analyze_construction_risk(
    request: RiskIntelligenceRequest,
    db: Session = Depends(get_db)
):
    """Generate and persist a unified construction-site risk assessment."""

    try:
        # 1. Verify project.
        project = db.query(Project).filter(
            Project.id == request.project_id
        ).first()

        if not project:
            raise HTTPException(
                status_code=404,
                detail="Project not found."
            )

        # 2. Retrieve detections automatically unless
        # explicitly supplied for testing.
        source_analysis_id = None

        if request.detections is not None:
            detections = request.detections
            detection_source = "manual"
        else:
            latest_analysis = (
                db.query(Analysis)
                .filter(
                    Analysis.project_id == request.project_id,
                    Analysis.status == "completed",
                    Analysis.total_detections > 0,
                )
                .order_by(Analysis.created_at.desc())
                .first()
            )

            if latest_analysis is None:
                raise HTTPException(
                    status_code=404,
                    detail=(
                        "No completed YOLO analysis with detections "
                        "was found for this project. Upload and analyze "
                        "an image or video first."
                    )
                )

            source_analysis_id = latest_analysis.id

            stored_detections = (
                db.query(Detection)
                .filter(
                    Detection.analysis_id == latest_analysis.id
                )
                .all()
            )

            detections = [
                {
                    "class_id": item.class_id,
                    "class_name": item.class_name,
                    "confidence": item.confidence,
                    "bbox": item.bounding_box,
                    "timestamp": item.timestamp_seconds,
                }
                for item in stored_detections
            ]

            if not detections:
                raise HTTPException(
                    status_code=404,
                    detail=(
                        "The latest completed analysis contains no "
                        "retrievable detections. Please analyze the "
                        "site media again."
                    )
                )

            detection_source = "database"

        # 3. Run unified risk engine.
        result = risk_engine.analyze_site(
            detections=detections,
            inspection_evidence=request.inspection_evidence,
            previous_accidents=request.previous_accidents,
            insurance_coverage=request.insurance_coverage,
        )

        # 4. Save assessment.
        overall_risk = result.get("overall_risk", {})

        assessment = ConstructionRiskAssessment(
            project_id=request.project_id,
            site_risk_result=result.get(
                "site_risk_assessment", {}
            ),
            risk_score=overall_risk.get(
                "risk_score", 0
            ),
            risk_level=overall_risk.get(
                "risk_level", "Unknown"
            ),
            safety_result=result.get(
                "safety_assessment", {}
            ),
            compliance_result=result.get(
                "compliance_assessment", {}
            ),
            insurance_result=result.get(
                "insurance_assessment", {}
            ),
            recommendations=result.get(
                "recommendations", []
            ),
            assessment_status=result.get(
                "assessment_status",
                "requires_human_verification"
            )
        )

        db.add(assessment)
        db.commit()
        db.refresh(assessment)

        # 5. Return assessment and detection source.
        return {
            **result,
            "assessment_id": assessment.id,
            "project_id": assessment.project_id,
            "source_analysis_id": source_analysis_id,
            "detection_source": detection_source,
            "detection_count": len(detections),
            "created_at": (
                assessment.created_at.isoformat()
                if assessment.created_at else None
            )
        }

    except HTTPException:
        db.rollback()
        raise

    except ValueError as exc:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        ) from exc

    except Exception:
        db.rollback()
        logger.exception(
            "Risk assessment failed for project_id=%s",
            request.project_id
        )
        raise HTTPException(
            status_code=500,
            detail="An internal error occurred while processing the risk assessment."
        )
