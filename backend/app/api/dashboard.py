
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.database.models import (
    Project,
    MediaFile,
    Analysis,
    SiteRisk,
    ConstructionRiskAssessment,
    PPEViolation,
    ComplianceCheck,
    Alert,
    Report,
)

router = APIRouter(prefix="/api/projects", tags=["Dashboard"])


@router.get("/{project_id}/dashboard")
def get_project_dashboard(
    project_id: int,
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    media_files = db.query(MediaFile).filter(
        MediaFile.project_id == project_id
    ).all()

    analyses = (
        db.query(Analysis)
        .filter(Analysis.project_id == project_id)
        .order_by(Analysis.id.desc())
        .all()
    )

    site_risks = db.query(SiteRisk).filter(
        SiteRisk.project_id == project_id
    ).all()

    # Unified Risk Intelligence assessment history
    risk_assessments = (
        db.query(ConstructionRiskAssessment)
        .filter(
            ConstructionRiskAssessment.project_id == project_id
        )
        .order_by(
            ConstructionRiskAssessment.created_at.desc()
        )
        .all()
    )

    ppe_violations = db.query(PPEViolation).filter(
        PPEViolation.project_id == project_id
    ).all()

    compliance_checks = db.query(ComplianceCheck).filter(
        ComplianceCheck.project_id == project_id
    ).all()

    alerts = db.query(Alert).filter(
        Alert.project_id == project_id
    ).order_by(Alert.created_at.desc()).all()

    reports = db.query(Report).filter(
        Report.project_id == project_id
    ).order_by(Report.generated_at.desc()).all()

    total_risk_assessments = len(risk_assessments)

    latest_risk_assessment = (
        risk_assessments[0] if risk_assessments else None
    )

    # Upload statistics
    total_images = sum(
        1 for media in media_files
        if media.media_type == "image"
    )

    total_videos = sum(
        1 for media in media_files
        if media.media_type == "video"
    )

    # Analysis statistics
    total_detections = sum(
        analysis.total_detections or 0
        for analysis in analyses
    )

    risk_distribution = {
        "Low": 0,
        "Moderate": 0,
        "High": 0,
        "Critical": 0,
    }

    for analysis in analyses:
        level = analysis.risk_level

        if level in risk_distribution:
            risk_distribution[level] += 1

    # Human verification statistics
    unverified_risks = sum(
        1 for risk in site_risks
        if risk.verification_status != "verified"
    )

    # Recent analysis activity
    recent_activity = []

    for analysis in analyses[:5]:
        media = db.query(MediaFile).filter(
            MediaFile.id == analysis.media_file_id
        ).first()

        recent_activity.append({
            "analysis_id": analysis.id,
            "filename": media.original_filename if media else None,
            "media_type": media.media_type if media else None,
            "risk_score": analysis.risk_score,
            "risk_level": analysis.risk_level,
            "total_detections": analysis.total_detections,
        })

    # Latest unified risk assessment summary
    latest_assessment_data = None

    if latest_risk_assessment:
        latest_assessment_data = {
            "assessment_id": latest_risk_assessment.id,
            "risk_score": latest_risk_assessment.risk_score,
            "risk_level": latest_risk_assessment.risk_level,
            "assessment_status": latest_risk_assessment.assessment_status,
            "created_at": (
                latest_risk_assessment.created_at.isoformat()
                if latest_risk_assessment.created_at else None
            ),
            "safety_assessment": latest_risk_assessment.safety_result,
            "compliance_assessment": latest_risk_assessment.compliance_result,
            "insurance_assessment": latest_risk_assessment.insurance_result,
            "recommendations": latest_risk_assessment.recommendations,
        }

    safety_findings = {
        "total_ppe_violations": len(ppe_violations),
        "verified": sum(
            1 for item in ppe_violations
            if item.verification_status == "verified"
        ),
        "pending_human_verification": sum(
            1 for item in ppe_violations
            if item.verification_status != "verified"
        ),
    }

    compliance_status = {
        "total_checks": len(compliance_checks),
        "compliant": sum(
            1 for item in compliance_checks
            if item.status == "compliant"
        ),
        "non_compliant": sum(
            1 for item in compliance_checks
            if item.status == "non_compliant"
        ),
        "pending": sum(
            1 for item in compliance_checks
            if item.status not in {"compliant", "non_compliant"}
        ),
    }

    important_alerts = [
        {
            "id": alert.id,
            "alert_type": alert.alert_type,
            "message": alert.message,
            "severity": alert.severity,
            "is_read": alert.is_read,
            "created_at": (
                alert.created_at.isoformat()
                if alert.created_at else None
            ),
        }
        for alert in alerts[:5]
    ]

    recent_reports = [
        {
            "id": report.id,
            "report_type": report.report_type,
            "assessment_id": report.assessment_id,
            "summary": report.summary,
            "generated_at": (
                report.generated_at.isoformat()
                if report.generated_at else None
            ),
        }
        for report in reports[:5]
    ]

    return {
        "project_id": project_id,
        "project_name": project.name,
        "unified_risk_intelligence": {
        "total_assessments": total_risk_assessments,
        "latest_assessment": latest_assessment_data,
        },
        "statistics": {
            "total_uploads": len(media_files),
            "total_images": total_images,
            "total_videos": total_videos,
            "total_analyses": len(analyses),
            "total_detections": total_detections,
            "total_site_risks": len(site_risks),
            "unverified_risks": unverified_risks,
        },
        "risk_distribution": risk_distribution,
        "recent_activity": recent_activity,
        "safety_findings": safety_findings,
        "compliance_status": compliance_status,
        "alerts": {
            "total": len(alerts),
            "unread": sum(1 for alert in alerts if not alert.is_read),
            "important": important_alerts,
        },
        "recent_reports": recent_reports,
        "project_health": {
            "latest_assessment": latest_assessment_data,
            "total_assessments": total_risk_assessments,
            "unverified_risks": unverified_risks,
            "pending_safety_verifications":
                safety_findings["pending_human_verification"],
        },
    }


@router.get("/{project_id}/risk-matrix")
def get_project_risk_matrix(
    project_id: int,
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    severity_levels = [
        "Negligible",
        "Low",
        "Moderate",
        "High",
        "Critical",
    ]

    confidence_bands = [
        {"label": "0–20%", "min": 0, "max": 20},
        {"label": "20–40%", "min": 20, "max": 40},
        {"label": "40–60%", "min": 40, "max": 60},
        {"label": "60–80%", "min": 60, "max": 80},
        {"label": "80–100%", "min": 80, "max": 100},
    ]

    severity_aliases = {
        "negligible": "Negligible",
        "very low": "Negligible",
        "low": "Low",
        "minor": "Low",
        "moderate": "Moderate",
        "medium": "Moderate",
        "high": "High",
        "major": "High",
        "critical": "Critical",
        "severe": "Critical",
    }

    # Create all 25 cells, including empty cells.
    cells = {
        (severity, band["label"]): []
        for severity in severity_levels
        for band in confidence_bands
    }

    risks = (
        db.query(SiteRisk)
        .filter(SiteRisk.project_id == project_id)
        .order_by(SiteRisk.created_at.desc())
        .all()
    )

    excluded_missing_confidence = 0
    excluded_unknown_severity = 0

    for risk in risks:
        severity_key = str(risk.severity or "").strip().lower()
        severity = severity_aliases.get(severity_key)

        if severity is None:
            excluded_unknown_severity += 1
            continue

        if risk.confidence is None:
            excluded_missing_confidence += 1
            continue

        confidence = float(risk.confidence)

        # Support both 0–1 and 0–100 storage formats.
        if 0 <= confidence <= 1:
            confidence *= 100

        confidence = max(0, min(100, confidence))

        band = next(
            (
                item for item in confidence_bands
                if item["min"] <= confidence < item["max"]
            ),
            confidence_bands[-1],
        )

        cells[(severity, band["label"])].append({
            "risk_id": risk.id,
            "hazard_type": risk.hazard_type,
            "severity": severity,
            "confidence": round(confidence, 2),
            "verification_status": risk.verification_status,
            "description": risk.description,
            "recommendation": risk.recommendation,
            "timestamp_seconds": risk.timestamp_seconds,
        })

    matrix = []

    for severity in severity_levels:
        row = {
            "severity": severity,
            "cells": [],
        }

        for band in confidence_bands:
            findings = cells[(severity, band["label"])]

            row["cells"].append({
                "confidence_band": band["label"],
                "count": len(findings),
                "findings": findings,
            })

        matrix.append(row)

    return {
        "project_id": project_id,
        "project_name": project.name,
        "title": "Severity vs Model Confidence",
        "severity_levels": severity_levels,
        "confidence_bands": [
            band["label"] for band in confidence_bands
        ],
        "total_risks": len(risks),
        "included_findings": sum(
            len(findings)
            for findings in cells.values()
        ),
        "excluded_missing_confidence": excluded_missing_confidence,
        "excluded_unknown_severity": excluded_unknown_severity,
        "matrix": matrix,
    }
