
import hashlib
import logging
import math
from pathlib import Path
from datetime import date, datetime, time, timedelta, timezone
from xml.sax.saxutils import escape

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import func, text
from sqlalchemy.orm import Session
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
)

from app.database.database import get_db
from app.services.reporting_service import ReportingService
from app.database.models import (
    Project,
    Analysis,
    SiteRisk,
    Report,
    ConstructionRiskAssessment,
    PPEViolation,
    SafetyIncident,
    ComplianceCheck,
    Alert,
)

router = APIRouter(tags=["Reports"])
logger = logging.getLogger(__name__)

# backend/reports/
REPORTS_DIR = Path(__file__).resolve().parents[2] / "reports"


def safe_text(value):
    """Escape database text before inserting it into PDF paragraphs."""
    return escape(str(value if value is not None else "Not available"))


def safe_number(value):
    if value is None or isinstance(value, bool):
        return None

    try:
        number = float(value)
    except (TypeError, ValueError):
        return None

    return number if math.isfinite(number) else None


def format_confidence(value):
    confidence = safe_number(value)
    return (
        f"{confidence * 100:.1f}%"
        if confidence is not None
        else "Not available"
    )


def format_seconds(value):
    seconds = safe_number(value)
    return f"{seconds:.1f}s" if seconds is not None else "Not available"


def generate_project_pdf(
    project,
    analyses,
    risks,
    output_path,
    latest_assessment,
    report_data,
):
    """Build a project risk report using the existing database records."""

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Title"],
        alignment=TA_CENTER,
        fontSize=20,
        textColor=colors.HexColor("#17365D"),
        spaceAfter=8,
    )

    section_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        textColor=colors.HexColor("#17365D"),
        spaceBefore=14,
        spaceAfter=7,
    )

    body_style = styles["BodyText"]
    small_style = ParagraphStyle(
        "SmallText",
        parent=body_style,
        fontSize=8,
        leading=11,
    )

    total_analyses = len(analyses)
    total_uploads = len({a.media_file_id for a in analyses})
    total_detections = sum(a.total_detections or 0 for a in analyses)

    risk_scores = [a.risk_score for a in analyses if a.risk_score is not None]
    average_risk_score = (
        round(sum(risk_scores) / len(risk_scores), 2)
        if risk_scores else None
    )

    risk_levels = {}
    for analysis in analyses:
        level = analysis.risk_level or "Not available"
        risk_levels[level] = risk_levels.get(level, 0) + 1

    verification_counts = {
        "verified": 0,
        "rejected": 0,
        "requires_human_verification": 0,
    }

    hazard_counts = {}
    for risk in risks:
        status = (risk.verification_status or "requires_human_verification").lower()
        verification_counts[status] = verification_counts.get(status, 0) + 1

        hazard = risk.hazard_type or "Unknown"
        hazard_counts[hazard] = hazard_counts.get(hazard, 0) + 1

    report_data = report_data if isinstance(report_data, dict) else {}

    def get_component_result(component):
        result = report_data.get(component)
        return result if isinstance(result, dict) else {}

    def get_component_list(result, key):
        value = result.get(key)
        return value if isinstance(value, list) else []

    site_result = get_component_result("site_risk")
    safety_result = get_component_result("safety")
    compliance_result = get_component_result("compliance")
    insurance_result = get_component_result("insurance")

    def unified_risk_summary(assessment):
        if assessment is None:
            return "Not available"

        score = safe_number(assessment.risk_score)
        score_text = (
            f"{score:.2f} / 100"
            if score is not None
            else "Score not available"
        )
        return f"{score_text} - {safe_text(assessment.risk_level)}"

    def component_risk_summary(result, score_scale=None):
        score = result.get("risk_score")
        level = result.get("risk_level")

        if score is None and not level:
            return "Not available"

        summary_parts = []
        if score is not None:
            score_text = safe_text(score)
            if score_scale is not None:
                score_text += f" / {score_scale}"
            summary_parts.append(f"Score {score_text}")
        if level:
            summary_parts.append(f"Level {safe_text(level)}")

        return " - ".join(summary_parts)

    story = [
        Paragraph("CONSTRUCTION RISK ASSESSMENT REPORT", title_style),
        Paragraph(f"Project: {safe_text(project.name)}", styles["Heading2"]),
        Paragraph(f"Location: {safe_text(project.location)}", body_style),
        Paragraph(
            f"Generated: {datetime.now().strftime('%d %B %Y, %I:%M %p')}",
            body_style,
        ),
        Spacer(1, 8),
        Paragraph("1. Executive Summary", section_style),
        Paragraph(
            "The following summary reflects the latest stored unified "
            "assessment and project records available at report generation. "
            "Missing information is shown as unavailable, not as evidence "
            "that the project is safe or compliant.",
            body_style,
        ),
        Spacer(1, 8),
    ]

    assessment_timestamp = (
        latest_assessment.created_at.strftime("%d %B %Y, %I:%M %p")
        if latest_assessment and latest_assessment.created_at
        else "Not available"
    )
    safety_observation_summary = (
        f"{safe_text(safety_result['ppe_violation_count'])} AI-generated "
        "PPE observation(s); individual worker identity is not inferred."
        if "ppe_violation_count" in safety_result
        else "Not available"
    )
    compliance_summary = (
        "Compliant: "
        f"{safe_text(compliance_result.get('compliant_count'))}; "
        "non-compliant: "
        f"{safe_text(compliance_result.get('non_compliant_count'))}; "
        "insufficient evidence: "
        f"{safe_text(compliance_result.get('insufficient_evidence_count'))}"
        if "total_requirements" in compliance_result
        else "Not available"
    )

    executive_summary_data = [
        ["Executive Metric", "Available Information"],
        ["Project", f"{safe_text(project.name)} (ID {project.id})"],
        ["Location", safe_text(project.location)],
        [
            "Unified Project Risk",
            unified_risk_summary(latest_assessment),
        ],
        [
            "Source Assessment",
            (
                f"Assessment #{latest_assessment.id}; "
                f"assessed {assessment_timestamp}"
                if latest_assessment
                else "Not available"
            ),
        ],
        ["Site Risk", component_risk_summary(site_result)],
        ["Safety/PPE", safety_observation_summary],
        ["Compliance", compliance_summary],
        [
            "Insurance Risk Indicators",
            (
                f"{component_risk_summary(insurance_result, score_scale=100)} "
                "(indicators only; not a claim prediction or underwriting decision)"
                if component_risk_summary(insurance_result) != "Not available"
                else "Not available"
            ),
        ],
        [
            "Human Verification",
            (
                safe_text(latest_assessment.assessment_status)
                .replace("_", " ")
                .title()
                if latest_assessment
                else "No unified assessment available"
            ),
        ],
    ]

    executive_summary_table = Table(
        executive_summary_data,
        colWidths=[55 * mm, 115 * mm],
        repeatRows=1,
    )
    executive_summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17365D")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
        ("PADDING", (0, 0), (-1, -1), 6),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    story.append(executive_summary_table)
    story.append(Spacer(1, 8))

    executive_findings = []
    for finding in get_component_list(site_result, "findings"):
        if isinstance(finding, dict) and finding.get("hazard"):
            executive_findings.append(
                "Site-risk observation requiring human verification: "
                f"{safe_text(finding['hazard'])}."
            )

    for finding in get_component_list(safety_result, "violations"):
        if isinstance(finding, dict) and finding.get("violation_type"):
            executive_findings.append(
                "AI-generated safety/PPE observation requiring human "
                f"verification: {safe_text(finding['violation_type'])}."
            )

    for finding in get_component_list(compliance_result, "findings"):
        if (
            isinstance(finding, dict)
            and finding.get("status") == "non_compliant"
            and finding.get("title")
        ):
            executive_findings.append(
                "Compliance finding requiring review: "
                f"{safe_text(finding['title'])}."
            )

    story.append(Paragraph("Most Important Available Findings", styles["Heading3"]))
    if executive_findings:
        for finding in executive_findings[:3]:
            story.append(Paragraph(f"&bull; {finding}", body_style))
    elif latest_assessment:
        story.append(
            Paragraph(
                "No detailed findings were available in the stored assessment. "
                "Missing findings do not establish that no risk is present.",
                body_style,
            )
        )
    else:
        story.append(
            Paragraph(
                "No unified assessment is available for this project.",
                body_style,
            )
        )

    recommendations = report_data.get("recommendations", [])
    if isinstance(recommendations, list):
        priority_order = {
            "critical": 0,
            "high": 1,
            "moderate": 2,
            "medium": 2,
            "low": 3,
        }
        prioritized_recommendations = sorted(
            enumerate(recommendations),
            key=lambda item: (
                priority_order.get(
                    str(item[1].get("priority", "")).lower()
                    if isinstance(item[1], dict)
                    else "",
                    4,
                ),
                item[0],
            ),
        )
        story.append(
            Paragraph("Priority Corrective Actions", styles["Heading3"])
        )

        available_actions = 0
        for _, recommendation in prioritized_recommendations:
            if isinstance(recommendation, dict):
                action = recommendation.get("action")
                if not action:
                    continue
                priority = recommendation.get("priority")
                hazard = recommendation.get("hazard")
                details = []
                if priority:
                    details.append(f"[{safe_text(priority)}]")
                if hazard:
                    details.append(f"Finding: {safe_text(hazard)}")
                suffix = f" ({'; '.join(details)})" if details else ""
                action_text = f"{safe_text(action)}{suffix}"
            elif isinstance(recommendation, str) and recommendation.strip():
                action_text = safe_text(recommendation)
            else:
                continue

            available_actions += 1
            story.append(
                Paragraph(f"{available_actions}. {action_text}", body_style)
            )
            if available_actions == 3:
                break

        if available_actions == 0:
            story.append(
                Paragraph(
                    (
                        "No corrective actions are available in the stored assessment."
                        if latest_assessment
                        else "No stored assessment is available to provide corrective actions."
                    ),
                    body_style,
                )
            )

    story.append(Spacer(1, 8))

    # Unified Construction Risk Intelligence
    story.append(
        Paragraph("Unified Construction Risk Intelligence", section_style)
    )

    if latest_assessment:
        unified_data = [
            ["Assessment Component", "Result"],
            [
                "Unified Project Risk",
                unified_risk_summary(latest_assessment),
            ],
            [
                "Site Risk Agent",
                component_risk_summary(site_result),
            ],
            [
                "Site Risk Detections",
                safe_text(site_result.get("total_detections")),
            ],
            [
                "Safety Agent",
                f"{safe_text(safety_result.get('person_detection_count'))} "
                "person detections (not unique worker counts); "
                f"{safe_text(safety_result.get('ppe_violation_count'))} "
                "AI-generated PPE observations",
            ],
            [
                "Compliance Agent",
                f"{safe_text(compliance_result.get('compliant_count'))} compliant; "
                f"{safe_text(compliance_result.get('non_compliant_count'))} "
                f"non-compliant; "
                f"{safe_text(compliance_result.get('insufficient_evidence_count'))} "
                f"insufficient evidence",
            ],
            [
                "Insurance Agent",
                f"{safe_text(insurance_result.get('risk_score'))} / 100 - "
                f"{safe_text(insurance_result.get('risk_level'))}",
            ],
            [
                "Assessment Status",
                safe_text(latest_assessment.assessment_status)
                .replace("_", " ").title(),
            ],
        ]

        unified_table = Table(
            unified_data,
            colWidths=[65 * mm, 105 * mm],
        )
        unified_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17365D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 7),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))


        story.append(unified_table)
        story.append(Spacer(1, 8))

        # Detailed Site Risk Findings
        story.append(
            Paragraph("Site Risk Findings", section_style)
        )

        site_findings = get_component_list(site_result, "findings")

        if site_findings:
            site_findings_data = [
                [
                    "Hazard",
                    "Confidence",
                    "Risk Contribution",
                    "Timestamp",
                    "Verification",
                ]
            ]

            for finding in site_findings:
                if not isinstance(finding, dict):
                    continue

                site_findings_data.append([
                    safe_text(finding.get("hazard", "Unknown")),
                    format_confidence(finding.get("confidence")),
                    safe_text(finding.get("risk_contribution")),
                    format_seconds(finding.get("timestamp")),
                    (
                        "Required"
                        if finding.get("verification_required", True)
                        else "Not required"
                    ),
                ])

            site_findings_table = Table(
                site_findings_data,
                colWidths=[38 * mm, 27 * mm, 35 * mm, 25 * mm, 45 * mm],
                repeatRows=1,
            )

            site_findings_table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17365D")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
                ("PADDING", (0, 0), (-1, -1), 6),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]))

            story.append(site_findings_table)
        else:
            story.append(
                Paragraph("No site risk findings available.", body_style)
            )

        story.append(Spacer(1, 8))

    else:

        story.append(
            Paragraph(
                "No unified risk assessment is available for this project.",
                body_style,
            )
        )


    if latest_assessment:
        # Detailed Safety and PPE Findings
        story.append(
            Paragraph("Safety and PPE Findings", section_style)
        )

        safety_violations = get_component_list(safety_result, "violations")

        if safety_violations:
            safety_data = [
                [
                    "Violation",
                    "Severity",
                    "Confidence",
                    "Timestamp",
                    "Verification",
                ]
            ]

            for violation in safety_violations:
                if not isinstance(violation, dict):
                    continue

                safety_data.append([
                    safe_text(
                        violation.get("violation_type", "Unknown")
                    ),
                    safe_text(violation.get("severity", "Unknown")),
                    format_confidence(violation.get("confidence")),
                    format_seconds(violation.get("timestamp_seconds")),
                    safe_text(
                        violation.get(
                            "verification_status",
                            "requires_human_verification",
                        )
                    ).replace("_", " ").title(),
                ])

            if len(safety_data) > 1:
                safety_table = Table(
                    safety_data,
                    colWidths=[
                        43 * mm,
                        25 * mm,
                        25 * mm,
                        25 * mm,
                        52 * mm,
                    ],
                    repeatRows=1,
                )

                safety_table.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0),
                     colors.HexColor("#17365D")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
                    ("PADDING", (0, 0), (-1, -1), 6),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ]))

                story.append(safety_table)

                story.append(Spacer(1, 5))
                story.append(
                    Paragraph(
                        "<b>Note:</b> These are model-generated "
                        "detections, not verified worker-level violations. "
                        "Each finding requires human verification.",
                        body_style,
                    )
                )
            else:
                story.append(
                    Paragraph("No valid safety violations available.", body_style)
                )
        else:
            story.append(
                Paragraph("No safety violations recorded.", body_style)
            )

        story.append(Spacer(1, 8))


    if latest_assessment:
        # Compliance findings
        story.append(
            Paragraph("Compliance Findings", section_style)
        )

        compliance_findings = get_component_list(compliance_result, "findings")

        if compliance_findings:
            for index, finding in enumerate(compliance_findings, start=1):
                if not isinstance(finding, dict):
                    continue

                story.append(
                    Paragraph(
                        f"{index}. {safe_text(finding.get('title'))}",
                        styles["Heading3"],
                    )
                )

                details = [
                    f"Requirement ID: {safe_text(finding.get('requirement_id'))}",
                    f"Status: {safe_text(finding.get('status'))}",
                    f"Severity: {safe_text(finding.get('severity'))}",
                    f"Verification: {safe_text(finding.get('verification_status'))}",
                    f"Recommendation: {safe_text(finding.get('recommendation'))}",
                ]

                for detail in details:
                    story.append(Paragraph(detail, small_style))

                story.append(Spacer(1, 5))
        else:
            story.append(
                Paragraph("No compliance findings available.", body_style)
            )


        # Insurance Risk Summary
        story.append(
            Paragraph("Insurance Risk Summary", section_style)
        )

        insurance_findings = get_component_list(
            insurance_result, "findings"
        )
        insurance_recommendations = get_component_list(
            insurance_result, "recommendations"
        )
        insurance_integration = insurance_result.get("integration")
        if not isinstance(insurance_integration, dict):
            insurance_integration = {}

        insurance_data = [
            ["Insurance Risk Metric", "Assessment"],
            [
                "Risk Score",
                f"{safe_text(insurance_result.get('risk_score', 'N/A'))} / 100",
            ],
            [
                "Risk Classification",
                safe_text(insurance_result.get('risk_level', 'Unavailable')),
            ],
            [
                "Assessment Status",
                safe_text(
                    insurance_result.get(
                        "assessment_status",
                        "requires_human_verification",
                    )
                ).replace("_", " ").title(),
            ],
            [
                "Compliance Status",
                safe_text(
                    insurance_integration.get("compliance_status")
                ).replace("_", " ").title(),
            ],
            [
                "Non-compliant Requirements",
                safe_text(insurance_integration.get("non_compliant_count")),
            ],
        ]

        insurance_table = Table(
            insurance_data,
            colWidths=[65 * mm, 105 * mm],
        )

        insurance_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0),
             colors.HexColor("#17365D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 7),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))

        story.append(insurance_table)
        story.append(Spacer(1, 5))

        story.append(
            Paragraph("<b>Identified Claim-Risk Indicators</b>", body_style)
        )

        if insurance_findings:
            for finding in insurance_findings:
                story.append(
                    Paragraph(
                        f"&bull; {safe_text(finding)}",
                        body_style,
                    )
                )
        else:
            story.append(
                Paragraph("No insurance risk indicators available.", body_style)
            )

        story.append(Spacer(1, 5))
        story.append(
            Paragraph("<b>Insurance Recommendations</b>", body_style)
        )

        if insurance_recommendations:
            for recommendation in insurance_recommendations:
                story.append(
                    Paragraph(
                        f"&bull; {safe_text(recommendation)}",
                        body_style,
                    )
                )
        else:
            story.append(
                Paragraph("No insurance recommendations available.", body_style)
            )

        story.append(Spacer(1, 8))


        # Consolidated recommendations
        story.append(
            Paragraph("Consolidated Recommendations", section_style)
        )

        recommendations = (
            report_data.get("recommendations", [])
            if report_data
            else []
        )

        if recommendations:
            for index, recommendation in enumerate(
                recommendations, start=1
            ):
                if isinstance(recommendation, dict):
                    priority = safe_text(
                        recommendation.get("priority", "Not specified")
                    )
                    action = safe_text(
                        recommendation.get("action", "Not specified")
                    )
                    hazard = safe_text(
                        recommendation.get("hazard", "General")
                    )

                    story.append(
                        Paragraph(
                            f"{index}. [{priority}] {action}",
                            body_style,
                        )
                    )
                    story.append(
                        Paragraph(f"Hazard: {hazard}", small_style)
                    )

                else:
                    story.append(
                        Paragraph(
                            f"{index}. {safe_text(recommendation)}",
                            body_style,
                        )
                    )

                story.append(Spacer(1, 4))
        else:
            story.append(
                Paragraph("No consolidated recommendations available.", body_style)
            )

    summary_data = [
        ["Metric", "Value"],
        ["Total analyses", str(total_analyses)],
        ["Unique uploaded files in completed analyses", str(total_uploads)],
        ["Total recorded detections", str(total_detections)],
        [
            "Average analysis risk score",
            str(average_risk_score) if average_risk_score is not None else "Not available",
        ],
        ["Recorded risk findings", str(len(risks))],
    ]

    summary_table = Table(summary_data, colWidths=[95 * mm, 75 * mm])
    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17365D")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
        ("PADDING", (0, 0), (-1, -1), 7),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    story.extend([summary_table, Paragraph("2. Risk Level Distribution", section_style)])

    if risk_levels:
        level_data = [["Risk level", "Number of analyses"]]
        level_data.extend([[safe_text(k), str(v)] for k, v in sorted(risk_levels.items())])
        level_table = Table(level_data, colWidths=[95 * mm, 75 * mm])
        level_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17365D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 7),
        ]))
        story.append(level_table)
    else:
        story.append(Paragraph("No analysis risk levels are available.", body_style))

    story.append(Paragraph("3. Human Verification Summary", section_style))

    verification_data = [["Verification status", "Findings"]]
    verification_data.extend([
        [safe_text(status.replace("_", " ").title()), str(count)]
        for status, count in verification_counts.items()
    ])
    verification_data.append(["Other statuses", str(
        sum(
            count for status, count in verification_counts.items()
            if status not in {
                "verified", "rejected", "requires_human_verification"
            }
        )
    )])

    verification_table = Table(verification_data, colWidths=[95 * mm, 75 * mm])
    verification_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17365D")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
        ("PADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(verification_table)

    story.append(Paragraph("4. Hazard Distribution", section_style))
    if hazard_counts:
        hazard_data = [["Hazard type", "Recorded findings"]]
        hazard_data.extend([
            [safe_text(name), str(count)]
            for name, count in sorted(hazard_counts.items())
        ])
        hazard_table = Table(hazard_data, colWidths=[95 * mm, 75 * mm])
        hazard_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17365D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 7),
        ]))
        story.append(hazard_table)
    else:
        story.append(Paragraph("No risk findings recorded.", body_style))

    story.append(Paragraph("5. Risk Findings and Corrective Actions", section_style))

    if risks:
        for index, risk in enumerate(risks, start=1):
            story.append(Paragraph(
                f"{index}. {safe_text(risk.hazard_type)}",
                styles["Heading3"],
            ))
            details = [
                f"Risk ID: {risk.id}",
                f"Severity: {safe_text(risk.severity)}",
                (
                    f"Model confidence: {risk.confidence * 100:.1f}%"
                    if risk.confidence is not None
                    else "Model confidence: Not available"
                ),
                (
                    f"Timestamp: {risk.timestamp_seconds:.2f} seconds"
                    if risk.timestamp_seconds is not None
                    else "Timestamp: Not available"
                ),
                f"Verification: {safe_text(risk.verification_status)}",
                f"Description: {safe_text(risk.description)}",
                f"Recommended action: {safe_text(risk.recommendation)}",
            ]
            for detail in details:
                story.append(Paragraph(detail, small_style))
            story.append(Spacer(1, 7))
    else:
        story.append(Paragraph("No risk findings are currently recorded.", body_style))

    story.extend([
        Spacer(1, 12),
        Paragraph("6. Important Limitations", section_style),
        Paragraph(
            "This report is based on records available in the project database "
            "at the time of generation. Model detections and risk scores are "
            "experimental and are not independently validated safety incidents. "
            "Confidence scores are model outputs, not probabilities of an actual "
            "incident. A missing detection does not establish that a site is safe. "
            "Qualified personnel should inspect the site and verify findings "
            "before taking compliance, insurance, or disciplinary decisions.",
            body_style,
        ),
    ])

    document = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title=f"Risk Report - {project.name}",
        author="BUILD SURE AI",
    )
    document.build(story)


def generate_daily_site_pdf(
    project,
    start_date,
    end_date,
    analyses,
    site_risks,
    ppe_violations,
    incidents,
    compliance_checks,
    assessments,
    output_path,
):
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "DailyReportTitle",
        parent=styles["Title"],
        alignment=TA_CENTER,
        fontSize=20,
        textColor=colors.HexColor("#17365D"),
        spaceAfter=8,
    )
    section_style = ParagraphStyle(
        "DailyReportSection",
        parent=styles["Heading2"],
        textColor=colors.HexColor("#17365D"),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = styles["BodyText"]
    small_style = ParagraphStyle(
        "DailyReportSmall",
        parent=body_style,
        fontSize=8,
        leading=11,
    )

    def format_datetime(value):
        if value is None:
            return "Not available"
        if isinstance(value, datetime):
            if value.tzinfo is not None:
                value = value.astimezone(timezone.utc)
            timezone_label = "UTC" if value.tzinfo is not None else "timezone not recorded"
            return f"{value.strftime('%d %b %Y, %H:%M')} ({timezone_label})"
        return safe_text(value)

    def add_table(data, widths):
        table = Table(data, colWidths=widths, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17365D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 5),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        story.append(table)
        story.append(Spacer(1, 6))

    story = [
        Paragraph("DAILY SITE REPORT", title_style),
        Paragraph(
            f"Project: {safe_text(project.name)} (ID {project.id})",
            styles["Heading2"],
        ),
        Paragraph(f"Location: {safe_text(project.location)}", body_style),
        Paragraph(
            f"Reporting period (UTC): {start_date.isoformat()} through "
            f"{end_date.isoformat()}",
            body_style,
        ),
        Paragraph(
            f"Generated: {format_datetime(datetime.now(timezone.utc))}",
            body_style,
        ),
        Spacer(1, 8),
        Paragraph(
            "This report summarizes records stored for the selected period. "
            "AI-generated detections require human verification. Person "
            "detections are not unique worker counts. Missing records do not "
            "establish that a site is safe, compliant, or incident-free.",
            body_style,
        ),
        Spacer(1, 8),
    ]

    recorded_detection_counts = [
        analysis.total_detections
        for analysis in analyses
        if analysis.total_detections is not None
    ]
    detection_summary = (
        str(sum(recorded_detection_counts))
        if recorded_detection_counts
        else "Not available"
    )

    summary_data = [
        ["Activity", "Stored Records"],
        ["Analyses conducted", str(len(analyses))],
        ["Detections recorded in analyses", detection_summary],
        ["Site risk findings", str(len(site_risks))],
        ["AI-generated PPE observations", str(len(ppe_violations))],
        ["Incident records", str(len(incidents))],
        ["Compliance check records", str(len(compliance_checks))],
        ["Unified assessments", str(len(assessments))],
    ]
    story.append(Paragraph("Activity Summary", section_style))
    add_table(summary_data, [95 * mm, 75 * mm])

    if not any((
        analyses,
        site_risks,
        ppe_violations,
        incidents,
        compliance_checks,
        assessments,
    )):
        story.append(
            Paragraph(
                "No activity records were found in this period. This reflects "
                "stored data only and does not establish that no site activity occurred.",
                body_style,
            )
        )

    story.append(Paragraph("Analyses", section_style))
    if analyses:
        rows = [["Analysis ID", "Type", "Recorded", "Detections", "Risk"]]
        for analysis in analyses:
            detections = (
                str(analysis.total_detections)
                if analysis.total_detections is not None
                else "Not available"
            )
            risk = (
                f"{safe_text(analysis.risk_level)} "
                f"({safe_text(analysis.risk_score)})"
                if analysis.risk_level or analysis.risk_score is not None
                else "Not available"
            )
            rows.append([
                str(analysis.id),
                safe_text(analysis.analysis_type),
                format_datetime(analysis.created_at),
                detections,
                risk,
            ])
        add_table(rows, [20 * mm, 28 * mm, 52 * mm, 25 * mm, 45 * mm])
    else:
        story.append(Paragraph("No analysis records were stored for this period.", body_style))

    story.append(Paragraph("Site Risk Findings and Corrective Actions", section_style))
    if site_risks:
        rows = [[
            "Hazard",
            "Priority",
            "Confidence",
            "Recorded",
            "Verification",
            "Recommended action",
        ]]
        for risk in site_risks:
            rows.append([
                safe_text(risk.hazard_type),
                safe_text(risk.severity),
                format_confidence(risk.confidence),
                format_datetime(risk.created_at),
                safe_text(risk.verification_status).replace("_", " ").title(),
                safe_text(risk.recommendation),
            ])
        add_table(rows, [29 * mm, 20 * mm, 22 * mm, 34 * mm, 31 * mm, 34 * mm])
    else:
        story.append(Paragraph("No site risk records were stored for this period.", body_style))

    high_priority_unverified = [
        risk for risk in site_risks
        if str(risk.severity or "").lower() in {"high", "critical"}
        and str(risk.verification_status or "").lower()
        not in {"verified", "rejected"}
    ]
    story.append(
        Paragraph("High-Priority Findings Awaiting Verification", styles["Heading3"])
    )
    if high_priority_unverified:
        for risk in high_priority_unverified:
            story.append(
                Paragraph(
                    f"Risk #{risk.id}: {safe_text(risk.hazard_type)} "
                    f"({safe_text(risk.severity)}). "
                    f"Recommended action: {safe_text(risk.recommendation)}",
                    small_style,
                )
            )
    else:
        story.append(
            Paragraph(
                "No high-priority unverified site-risk records were found in this period. "
                "This does not establish that no other risks exist.",
                body_style,
            )
        )

    story.append(Paragraph("Safety and PPE Observations", section_style))
    if ppe_violations:
        rows = [[
            "Observation",
            "Confidence",
            "Recorded",
            "Source analysis",
            "Verification",
        ]]
        for violation in ppe_violations:
            rows.append([
                safe_text(violation.violation_type),
                format_confidence(violation.confidence),
                format_datetime(violation.created_at),
                safe_text(violation.analysis_id),
                safe_text(violation.verification_status).replace("_", " ").title(),
            ])
        add_table(rows, [38 * mm, 24 * mm, 42 * mm, 28 * mm, 38 * mm])
        story.append(
            Paragraph(
                "These are model-generated observations requiring human "
                "verification, not confirmed worker-level violations.",
                body_style,
            )
        )
    else:
        story.append(
            Paragraph(
                "No PPE observation records were stored for this period. "
                "This is not evidence that PPE requirements were met.",
                body_style,
            )
        )

    story.append(Paragraph("Compliance Checks", section_style))
    if compliance_checks:
        rows = [["Recorded", "Requirement", "Status", "Description"]]
        for check in compliance_checks:
            rows.append([
                format_datetime(check.checked_at),
                safe_text(check.regulation_name),
                safe_text(check.status).replace("_", " ").title(),
                safe_text(check.check_description),
            ])
        add_table(rows, [38 * mm, 38 * mm, 28 * mm, 66 * mm])
    else:
        story.append(
            Paragraph(
                "No compliance check records were stored for this period; "
                "compliance status is unavailable.",
                body_style,
            )
        )

    story.append(Paragraph("Incident Records", section_style))
    if incidents:
        rows = [["Incident", "Event time", "Severity", "Verification", "Description"]]
        for incident in incidents:
            event_time = (
                format_datetime(incident.incident_time)
                if incident.incident_time
                else (
                    "Event time not recorded; record created "
                    f"{format_datetime(incident.created_at)}"
                )
            )
            rows.append([
                safe_text(incident.incident_type),
                event_time,
                safe_text(incident.severity),
                safe_text(incident.verification_status).replace("_", " ").title(),
                safe_text(incident.description),
            ])
        add_table(rows, [28 * mm, 48 * mm, 23 * mm, 32 * mm, 39 * mm])
    else:
        story.append(
            Paragraph(
                "No incident records were stored for this period. This does "
                "not establish that no incidents occurred.",
                body_style,
            )
        )

    story.append(Paragraph("Unified Assessments", section_style))
    if assessments:
        rows = [["Assessment ID", "Assessed", "Risk score", "Level", "Verification"]]
        for assessment in assessments:
            score = safe_number(assessment.risk_score)
            rows.append([
                str(assessment.id),
                format_datetime(assessment.created_at),
                f"{score:.2f} / 100" if score is not None else "Not available",
                safe_text(assessment.risk_level),
                safe_text(assessment.assessment_status).replace("_", " ").title(),
            ])
        add_table(rows, [25 * mm, 42 * mm, 28 * mm, 25 * mm, 50 * mm])
    else:
        story.append(
            Paragraph(
                "No unified assessments were stored for this period.",
                body_style,
            )
        )

    document = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title=f"Daily Site Report - {project.name}",
        author="BUILD SURE AI",
    )
    document.build(story)


def generate_project_health_pdf(
    project,
    analyses,
    assessment_history,
    alerts,
    report_data,
    output_path,
):
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ProjectHealthTitle",
        parent=styles["Title"],
        alignment=TA_CENTER,
        fontSize=20,
        textColor=colors.HexColor("#17365D"),
        spaceAfter=8,
    )
    section_style = ParagraphStyle(
        "ProjectHealthSection",
        parent=styles["Heading2"],
        textColor=colors.HexColor("#17365D"),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = styles["BodyText"]
    small_style = ParagraphStyle(
        "ProjectHealthSmall",
        parent=body_style,
        fontSize=8,
        leading=11,
    )
    report_data = report_data if isinstance(report_data, dict) else {}

    def component_result(name):
        result = report_data.get(name)
        return result if isinstance(result, dict) else {}

    def result_list(result, name):
        values = result.get(name)
        return values if isinstance(values, list) else []

    def format_datetime(value):
        if value is None:
            return "Not available"
        if isinstance(value, datetime):
            if value.tzinfo is not None:
                value = value.astimezone(timezone.utc)
            label = "UTC" if value.tzinfo is not None else "timezone not recorded"
            return f"{value.strftime('%d %b %Y, %H:%M')} ({label})"
        return safe_text(value)

    def add_table(data, widths):
        table = Table(data, colWidths=widths, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17365D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 5),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        story.append(table)
        story.append(Spacer(1, 6))

    site_result = component_result("site_risk")
    safety_result = component_result("safety")
    compliance_result = component_result("compliance")
    insurance_result = component_result("insurance")
    current_assessment = assessment_history[-1] if assessment_history else None
    unread_alerts = [alert for alert in alerts if alert.is_read is not True]

    story = [
        Paragraph("PROJECT HEALTH REPORT", title_style),
        Paragraph(
            f"Project: {safe_text(project.name)} (ID {project.id})",
            styles["Heading2"],
        ),
        Paragraph(f"Location: {safe_text(project.location)}", body_style),
        Paragraph(
            f"Generated: {format_datetime(datetime.now(timezone.utc))}",
            body_style,
        ),
        Spacer(1, 8),
        Paragraph(
            "This is an experimental decision-support summary of stored "
            "project records. It is not a certified safety, legal, regulatory, "
            "or insurance determination. Missing information is not evidence "
            "of safety or compliance.",
            body_style,
        ),
        Spacer(1, 8),
    ]

    def assessment_risk_summary(assessment):
        if assessment is None:
            return "Not available"
        score = safe_number(assessment.risk_score)
        score_label = (
            f"{score:.2f} / 100"
            if score is not None
            else "Score not available"
        )
        return f"{score_label} - {safe_text(assessment.risk_level)}"

    safety_summary = (
        f"{safe_text(safety_result.get('ppe_violation_count'))} "
        "AI-generated PPE observations"
        if "ppe_violation_count" in safety_result
        else "Not available"
    )
    compliance_summary = (
        "Compliant: "
        f"{safe_text(compliance_result.get('compliant_count'))}; "
        "non-compliant: "
        f"{safe_text(compliance_result.get('non_compliant_count'))}; "
        "insufficient evidence: "
        f"{safe_text(compliance_result.get('insufficient_evidence_count'))}"
        if "total_requirements" in compliance_result
        else "Not available"
    )
    insurance_summary = (
        f"{safe_text(insurance_result.get('risk_score'))} / 100 - "
        f"{safe_text(insurance_result.get('risk_level'))} "
        "(risk indicators only)"
        if insurance_result.get("risk_score") is not None
        or insurance_result.get("risk_level")
        else "Not available"
    )

    story.append(Paragraph("Current Project Condition", section_style))
    add_table([
        ["Metric", "Current Stored Information"],
        ["Analysis records", str(len(analyses))],
        [
            "Current assessment",
            (
                f"Assessment #{current_assessment.id}; "
                f"{format_datetime(current_assessment.created_at)}"
                if current_assessment
                else "Not available"
            ),
        ],
        ["Unified risk", assessment_risk_summary(current_assessment)],
        [
            "Assessment verification",
            (
                safe_text(current_assessment.assessment_status)
                .replace("_", " ")
                .title()
                if current_assessment
                else "No assessment is available"
            ),
        ],
        [
            "Site risk",
            (
                f"Score {safe_text(site_result.get('risk_score'))}; "
                f"level {safe_text(site_result.get('risk_level'))}"
                if site_result.get("risk_score") is not None
                or site_result.get("risk_level")
                else "Not available"
            ),
        ],
        ["Safety/PPE", safety_summary],
        ["Compliance", compliance_summary],
        ["Insurance risk", insurance_summary],
        [
            "Project alerts",
            f"{len(alerts)} stored; {len(unread_alerts)} unread",
        ],
    ], [55 * mm, 115 * mm])

    story.append(Paragraph("Historical Assessment Trend", section_style))
    story.append(
        Paragraph(
            "This history uses assessment creation timestamps, not report "
            "generation dates. The latest stored assessment is labeled Current; "
            "older rows are historical.",
            body_style,
        )
    )
    if assessment_history:
        rows = [[
            "Assessment",
            "Assessed",
            "Unified risk",
            "Classification",
            "Status",
        ]]
        for index, assessment in enumerate(assessment_history):
            score = safe_number(assessment.risk_score)
            rows.append([
                (
                    f"#{assessment.id} (Current)"
                    if index == len(assessment_history) - 1
                    else f"#{assessment.id} (Historical)"
                ),
                format_datetime(assessment.created_at),
                f"{score:.2f} / 100" if score is not None else "Not available",
                safe_text(assessment.risk_level),
                safe_text(assessment.assessment_status).replace("_", " ").title(),
            ])
        add_table(rows, [34 * mm, 42 * mm, 30 * mm, 28 * mm, 44 * mm])
    else:
        story.append(
            Paragraph(
                "No unified assessments are stored for this project.",
                body_style,
            )
        )

    story.append(Paragraph("Current Assessment Findings", section_style))
    if not current_assessment:
        story.append(
            Paragraph(
                "No current assessment is available. The project condition "
                "cannot be inferred from missing assessment data.",
                body_style,
            )
        )
    else:
        current_findings = []
        for finding in result_list(site_result, "findings"):
            if isinstance(finding, dict) and finding.get("hazard"):
                current_findings.append([
                    "Site risk",
                    safe_text(finding.get("hazard")),
                    safe_text(finding.get("verification_status"))
                    if finding.get("verification_status")
                    else "Requires human verification",
                ])
        for finding in result_list(safety_result, "violations"):
            if isinstance(finding, dict) and finding.get("violation_type"):
                current_findings.append([
                    "AI safety/PPE observation",
                    safe_text(finding.get("violation_type")),
                    safe_text(
                        finding.get(
                            "verification_status",
                            "requires_human_verification",
                        )
                    ).replace("_", " ").title(),
                ])
        for finding in result_list(compliance_result, "findings"):
            if isinstance(finding, dict) and finding.get("title"):
                current_findings.append([
                    "Compliance",
                    safe_text(finding.get("title")),
                    safe_text(finding.get("status")),
                ])

        if current_findings:
            add_table(
                [["Finding Type", "Finding", "Recorded Status"], *current_findings],
                [42 * mm, 75 * mm, 61 * mm],
            )
        else:
            story.append(
                Paragraph(
                    "No detailed findings were stored in the current assessment. "
                    "This does not establish that no risk is present.",
                    body_style,
                )
            )

    story.append(
        Paragraph(
            "Stored Recommendations (Completion Status Not Tracked)",
            section_style,
        )
    )
    recommendations = report_data.get("recommendations")
    if isinstance(recommendations, list) and recommendations:
        for index, recommendation in enumerate(recommendations, start=1):
            if isinstance(recommendation, dict):
                action = recommendation.get("action")
                if not action:
                    continue
                priority = recommendation.get("priority")
                hazard = recommendation.get("hazard")
                details = []
                if priority:
                    details.append(f"Priority: {safe_text(priority)}")
                if hazard:
                    details.append(f"Finding: {safe_text(hazard)}")
                suffix = f" ({'; '.join(details)})" if details else ""
                text_value = f"{safe_text(action)}{suffix}"
            elif isinstance(recommendation, str):
                text_value = safe_text(recommendation)
            else:
                continue
            story.append(Paragraph(f"{index}. {text_value}", small_style))
    else:
        story.append(
            Paragraph(
                "No stored recommendations are available for the current assessment.",
                body_style,
            )
        )

    story.append(Paragraph("Insurance Risk Indicators", section_style))
    insurance_findings = result_list(insurance_result, "findings")
    story.append(
        Paragraph(
            "These indicators are not actual insurance claim predictions, "
            "underwriting decisions, coverage determinations, or financial advice.",
            body_style,
        )
    )
    if insurance_findings:
        for finding in insurance_findings:
            story.append(Paragraph(f"&bull; {safe_text(finding)}", small_style))
    else:
        story.append(
            Paragraph(
                "No insurance findings are available in the current assessment.",
                body_style,
            )
        )

    story.append(Paragraph("Project Alert History", section_style))
    story.append(
        Paragraph(
            "The alert model stores read state but not acknowledgement, "
            "resolution, or dismissal state. Alerts below are not represented "
            "as unresolved or resolved.",
            body_style,
        )
    )
    if alerts:
        rows = [["Alert", "Severity", "Created", "Read state", "Message"]]
        for alert in alerts[:10]:
            rows.append([
                str(alert.id),
                safe_text(alert.severity),
                format_datetime(alert.created_at),
                "Read" if alert.is_read else "Unread",
                safe_text(alert.message),
            ])
        add_table(rows, [15 * mm, 23 * mm, 38 * mm, 24 * mm, 78 * mm])
        if len(alerts) > 10:
            story.append(
                Paragraph(
                    f"Showing the 10 most recent of {len(alerts)} stored alerts.",
                    small_style,
                )
            )
    else:
        story.append(
            Paragraph(
                "No alert records are stored for this project.",
                body_style,
            )
        )

    document = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title=f"Project Health Report - {project.name}",
        author="BUILD SURE AI",
    )
    document.build(story)


@router.post("/api/projects/{project_id}/reports/generate")
def generate_report(project_id: int, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    analyses = (
        db.query(Analysis)
        .filter(Analysis.project_id == project_id)
        .order_by(Analysis.created_at.desc())
        .all()
    )

    risks = (
            db.query(SiteRisk)
            .filter(SiteRisk.project_id == project_id)
            .order_by(SiteRisk.created_at.desc())
            .all()
        )
    latest_assessment = (
        db.query(ConstructionRiskAssessment)
        .filter(
            ConstructionRiskAssessment.project_id == project_id
        )
        .order_by(
            ConstructionRiskAssessment.created_at.desc(),
            ConstructionRiskAssessment.id.desc(),
        )
        .first()
    )

    report_data = (
    ReportingService().prepare_report(latest_assessment)
    if latest_assessment
    else None
    )

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    project_dir = REPORTS_DIR / str(project_id)
    project_dir.mkdir(parents=True, exist_ok=True)

    report_name = f"project_{project_id}_risk_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    output_path = project_dir / report_name

    generate_project_pdf(
        project,
        analyses,
        risks,
        output_path,
        latest_assessment,
        report_data,
    )

    summary = (
        f"{len(analyses)} analyses, "
        f"{sum(a.total_detections or 0 for a in analyses)} detections, "
        f"{len(risks)} recorded risk findings."
    )

    if latest_assessment:
        score = safe_number(latest_assessment.risk_score)
        if score is not None:
            summary += (
                f" Unified Project Risk: {score:.2f}/100 "
                f"({safe_text(latest_assessment.risk_level)})."
            )
        else:
            summary += " Unified Project Risk: Not available."

    report = Report(
        project_id=project_id,
        assessment_id=(
            latest_assessment.id if latest_assessment else None
        ),
        report_type="construction_risk_assessment",
        file_path=str(output_path),
        summary=summary,
    )

    try:
        db.add(report)
        db.commit()
        db.refresh(report)
    except Exception:
        db.rollback()
        output_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="Could not save report record")

    return {
        "message": "Report generated successfully",
        "report_id": report.id,
        "project_id": project_id,
        "assessment_id": report.assessment_id,
        "report_type": report.report_type,
        "summary": report.summary,
        "generated_at": report.generated_at,
        "download_url": f"/api/projects/{project_id}/reports/{report.id}/download",
    }


@router.post("/api/projects/{project_id}/reports/daily")
def generate_daily_site_report(
    project_id: int,
    start_date: date,
    end_date: date,
    db: Session = Depends(get_db),
):
    if start_date > end_date:
        raise HTTPException(
            status_code=400,
            detail="start_date must be on or before end_date.",
        )

    if end_date == date.max:
        raise HTTPException(
            status_code=400,
            detail="end_date is outside the supported reporting range.",
        )

    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    lock_material = (
        f"daily-site-report:{project_id}:"
        f"{start_date.isoformat()}:{end_date.isoformat()}"
    )
    lock_key = int.from_bytes(
        hashlib.sha256(lock_material.encode("utf-8")).digest()[:8],
        byteorder="big",
        signed=True,
    )
    db.execute(
        text("SELECT pg_advisory_xact_lock(:lock_key)"),
        {"lock_key": lock_key},
    )

    period_marker = (
        f"Reporting period (UTC): {start_date.isoformat()} through "
        f"{end_date.isoformat()}."
    )
    existing_report = (
        db.query(Report)
        .filter(
            Report.project_id == project_id,
            Report.report_type == "daily_site_report",
            Report.summary.like(f"{period_marker}%"),
        )
        .order_by(Report.generated_at.desc())
        .first()
    )
    if existing_report:
        existing_file = (
            Path(existing_report.file_path)
            if existing_report.file_path
            else None
        )
        if not existing_file or not existing_file.is_file():
            raise HTTPException(
                status_code=409,
                detail=(
                    "A report record already exists for this period, but its "
                    "PDF is missing. The historical record was not replaced."
                ),
            )

        return {
            "message": "A saved daily report already exists for this period.",
            "report_id": existing_report.id,
            "project_id": project_id,
            "report_type": existing_report.report_type,
            "summary": existing_report.summary,
            "generated_at": existing_report.generated_at,
            "download_url": (
                f"/api/projects/{project_id}/reports/"
                f"{existing_report.id}/download"
            ),
            "reused_existing": True,
        }

    period_start = datetime.combine(
        start_date,
        time.min,
        tzinfo=timezone.utc,
    )
    period_end = datetime.combine(
        end_date + timedelta(days=1),
        time.min,
        tzinfo=timezone.utc,
    )

    def records_in_period(model, timestamp_column):
        return (
            db.query(model)
            .filter(
                model.project_id == project_id,
                timestamp_column >= period_start,
                timestamp_column < period_end,
            )
            .order_by(timestamp_column.asc())
            .all()
        )

    analyses = records_in_period(Analysis, Analysis.created_at)
    site_risks = records_in_period(SiteRisk, SiteRisk.created_at)
    ppe_violations = records_in_period(PPEViolation, PPEViolation.created_at)
    compliance_checks = records_in_period(
        ComplianceCheck,
        ComplianceCheck.checked_at,
    )
    assessments = records_in_period(
        ConstructionRiskAssessment,
        ConstructionRiskAssessment.created_at,
    )

    incident_timestamp = func.coalesce(
        SafetyIncident.incident_time,
        SafetyIncident.created_at,
    )
    incidents = (
        db.query(SafetyIncident)
        .filter(
            SafetyIncident.project_id == project_id,
            incident_timestamp >= period_start,
            incident_timestamp < period_end,
        )
        .order_by(incident_timestamp.asc())
        .all()
    )

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    project_dir = REPORTS_DIR / str(project_id)
    project_dir.mkdir(parents=True, exist_ok=True)
    generated_at = datetime.now(timezone.utc)
    report_name = (
        f"project_{project_id}_daily_site_report_"
        f"{start_date.isoformat()}_{end_date.isoformat()}_"
        f"{generated_at.strftime('%Y%m%d_%H%M%S_%f')}.pdf"
    )
    output_path = project_dir / report_name

    try:
        generate_daily_site_pdf(
            project,
            start_date,
            end_date,
            analyses,
            site_risks,
            ppe_violations,
            incidents,
            compliance_checks,
            assessments,
            output_path,
        )

        summary = (
            f"{period_marker} "
            f"{len(analyses)} analysis records, {len(site_risks)} site-risk "
            f"records, {len(ppe_violations)} PPE observation records, "
            f"{len(incidents)} incident records, "
            f"{len(compliance_checks)} compliance-check records, "
            f"{len(assessments)} unified assessment records. "
            "Record counts describe stored data only."
        )
        report = Report(
            project_id=project_id,
            report_type="daily_site_report",
            file_path=str(output_path),
            summary=summary,
        )
        db.add(report)
        db.commit()
        db.refresh(report)
    except Exception as error:
        db.rollback()
        output_path.unlink(missing_ok=True)
        logger.exception(
            "Could not save daily report for project_id=%s",
            project_id,
        )
        raise HTTPException(
            status_code=500,
            detail="Could not save the daily report record.",
        ) from error

    return {
        "message": "Daily site report generated successfully.",
        "report_id": report.id,
        "project_id": project_id,
        "report_type": report.report_type,
        "summary": report.summary,
        "generated_at": report.generated_at,
        "download_url": (
            f"/api/projects/{project_id}/reports/{report.id}/download"
        ),
        "reused_existing": False,
    }


@router.post("/api/projects/{project_id}/reports/health")
def generate_project_health_report(
    project_id: int,
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    analyses = (
        db.query(Analysis)
        .filter(Analysis.project_id == project_id)
        .order_by(Analysis.created_at.desc(), Analysis.id.desc())
        .all()
    )
    assessment_history = (
        db.query(ConstructionRiskAssessment)
        .filter(ConstructionRiskAssessment.project_id == project_id)
        .order_by(
            ConstructionRiskAssessment.created_at.asc(),
            ConstructionRiskAssessment.id.asc(),
        )
        .all()
    )
    alerts = (
        db.query(Alert)
        .filter(Alert.project_id == project_id)
        .order_by(Alert.created_at.desc(), Alert.id.desc())
        .all()
    )
    current_assessment = (
        assessment_history[-1] if assessment_history else None
    )
    report_data = (
        ReportingService().prepare_report(current_assessment)
        if current_assessment
        else None
    )

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    project_dir = REPORTS_DIR / str(project_id)
    project_dir.mkdir(parents=True, exist_ok=True)
    generated_at = datetime.now(timezone.utc)
    report_name = (
        f"project_{project_id}_health_report_"
        f"{generated_at.strftime('%Y%m%d_%H%M%S_%f')}.pdf"
    )
    output_path = project_dir / report_name

    try:
        generate_project_health_pdf(
            project,
            analyses,
            assessment_history,
            alerts,
            report_data,
            output_path,
        )
        source_assessment = (
            f"Current assessment #{current_assessment.id}"
            if current_assessment
            else "Current assessment unavailable"
        )
        summary = (
            f"{source_assessment}; "
            f"{len(assessment_history)} historical assessment record(s); "
            f"{len(analyses)} analysis record(s); "
            f"{len(alerts)} stored alert record(s)."
        )
        report = Report(
            project_id=project_id,
            assessment_id=(
                current_assessment.id if current_assessment else None
            ),
            report_type="project_health_report",
            file_path=str(output_path),
            summary=summary,
        )
        db.add(report)
        db.commit()
        db.refresh(report)
    except Exception as error:
        db.rollback()
        output_path.unlink(missing_ok=True)
        logger.exception(
            "Could not generate project health report for project_id=%s",
            project_id,
        )
        raise HTTPException(
            status_code=500,
            detail="Could not generate the project health report.",
        ) from error

    return {
        "message": "Project health report generated successfully.",
        "report_id": report.id,
        "project_id": project_id,
        "assessment_id": report.assessment_id,
        "report_type": report.report_type,
        "summary": report.summary,
        "generated_at": report.generated_at,
        "download_url": (
            f"/api/projects/{project_id}/reports/{report.id}/download"
        ),
    }


@router.get("/api/projects/{project_id}/reports")
def get_reports(project_id: int, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    reports = (
        db.query(Report)
        .filter(Report.project_id == project_id)
        .order_by(Report.generated_at.desc())
        .all()
    )

    return [
        {
            "id": report.id,
            "project_id": report.project_id,
            "assessment_id": report.assessment_id,
            "report_type": report.report_type,
            "summary": report.summary,
            "generated_at": report.generated_at,
            "download_url": (
                f"/api/projects/{project_id}/reports/{report.id}/download"
            ),
        }
        for report in reports
    ]


@router.get("/api/projects/{project_id}/reports/{report_id}/download")
def download_report(
    project_id: int,
    report_id: int,
    db: Session = Depends(get_db),
):
    report = (
        db.query(Report)
        .filter(
            Report.id == report_id,
            Report.project_id == project_id,
        )
        .first()
    )

    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    file_path = Path(report.file_path) if report.file_path else None

    if not file_path or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Report PDF file not found")

    return FileResponse(
        path=str(file_path),
        media_type="application/pdf",
        filename=file_path.name,
    )
