
class ReportingAgent:
    """
    Coordinates construction risk report preparation
    using outputs from the existing assessment agents.
    """

    def generate_report_data(self, assessment):
        if not assessment:
            raise ValueError("Assessment data is required")

        site_risk = assessment.site_risk_result or {}
        safety = assessment.safety_result or {}
        compliance = assessment.compliance_result or {}
        insurance = assessment.insurance_result or {}

        return {
            "assessment_id": assessment.id,
            "project_id": assessment.project_id,
            "unified_risk": {
                "score": assessment.risk_score,
                "level": assessment.risk_level,
            },
            "site_risk": site_risk,
            "safety": safety,
            "compliance": compliance,
            "insurance": insurance,
            "recommendations": assessment.recommendations or [],
            "assessment_status": assessment.assessment_status,
            "generated_at": assessment.created_at,
        }
