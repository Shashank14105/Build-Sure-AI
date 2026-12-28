
from app.agents.insurance_agent import InsuranceAgent


class InsuranceService:
    """
    Coordinates construction-site insurance risk assessments
    and compliance integration.
    """

    def __init__(self):
        self.agent = InsuranceAgent()

    def assess_insurance_risk(self, site_data):
        if not isinstance(site_data, dict):
            raise ValueError("Site data must be provided as a dictionary.")

        result = self.agent.assess_risk(site_data)

        return {
            **result,
            "service": "InsuranceService",
            "recommendation_count": len(result["recommendations"]),
        }

    def assess_from_compliance(self, site_data, compliance_result):
        """
        Generate an insurance assessment using Compliance Agent output.
        """

        if not isinstance(site_data, dict):
            raise ValueError("Site data must be provided as a dictionary.")

        if not isinstance(compliance_result, dict):
            raise ValueError("Compliance result must be a dictionary.")

        # Derive compliance status from actual assessment counts.
        non_compliant = compliance_result.get("non_compliant_count", 0)
        insufficient = compliance_result.get(
            "insufficient_evidence_count", 0
        )

        if not isinstance(non_compliant, int) or non_compliant < 0:
            raise ValueError("Invalid non-compliant requirement count.")

        if not isinstance(insufficient, int) or insufficient < 0:
            raise ValueError("Invalid insufficient evidence count.")

        if non_compliant > 0:
            compliance_status = "non_compliant"
        elif insufficient > 0:
            compliance_status = "unknown"
        else:
            compliance_status = "compliant"

        integrated_site_data = {
            **site_data,
            "compliance_status": compliance_status,
        }

        result = self.assess_insurance_risk(integrated_site_data)

        result["integration"] = {
            "compliance_source": "ComplianceService",
            "compliance_status": compliance_status,
            "non_compliant_count": non_compliant,
            "insufficient_evidence_count": insufficient,
        }

        return result
