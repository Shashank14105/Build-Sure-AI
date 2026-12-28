
class InsuranceAgent:
    """
    Performs an experimental construction-site insurance
    risk assessment using safety and project information.

    This agent provides risk indicators only. It does not
    determine insurance eligibility, premiums, or coverage.
    """

    def __init__(self):
        self.agent_name = "InsuranceAgent"

    def assess_risk(self, site_data):
        if not isinstance(site_data, dict):
            raise ValueError("Site data must be provided as a dictionary.")

        risk_score = 0
        findings = []
        recommendations = []

        # 1. Safety violations
        safety_violations = site_data.get("safety_violations", 0)

        if not isinstance(safety_violations, (int, float)) or safety_violations < 0:
            raise ValueError("Safety violations must be a non-negative number.")

        if safety_violations >= 10:
            risk_score += 40
            findings.append("High number of safety violations detected.")
            recommendations.append(
                "Implement immediate corrective safety measures."
            )
        elif safety_violations >= 5:
            risk_score += 25
            findings.append("Moderate number of safety violations detected.")
            recommendations.append(
                "Improve safety monitoring and worker compliance."
            )
        elif safety_violations > 0:
            risk_score += 10
            findings.append("Some safety violations have been reported.")

        # 2. Previous accident history
        accident_history = site_data.get("previous_accidents", 0)

        if not isinstance(accident_history, (int, float)) or accident_history < 0:
            raise ValueError("Previous accidents must be a non-negative number.")

        if accident_history >= 5:
            risk_score += 30
            findings.append("High number of previous accidents.")
            recommendations.append(
                "Investigate recurring accidents and strengthen preventive controls."
            )
        elif accident_history > 0:
            risk_score += 15
            findings.append("Previous accidents have been reported.")
            recommendations.append(
                "Review previous accident reports and corrective actions."
            )

        # 3. Compliance status
        compliance_status = site_data.get(
            "compliance_status", "unknown"
        )

        if compliance_status == "non_compliant":
            risk_score += 20
            findings.append("Site compliance issues have been reported.")
            recommendations.append(
                "Resolve outstanding compliance findings."
            )
        elif compliance_status == "unknown":
            risk_score += 10
            findings.append("Compliance status has not been verified.")
            recommendations.append(
                "Complete the site compliance assessment."
            )

        # 4. Insurance coverage information
        insurance_coverage = site_data.get(
            "insurance_coverage", "unknown"
        )

        if insurance_coverage == "not_available":
            risk_score += 10
            findings.append("Insurance coverage information indicates no available coverage.")
            recommendations.append(
                "Review insurance requirements with a qualified insurance professional."
            )
        elif insurance_coverage == "unknown":
            findings.append("Insurance coverage information is unavailable.")
            recommendations.append(
                "Verify the site's existing insurance documentation."
            )

        # Determine overall risk category
        if risk_score >= 60:
            risk_level = "High"
        elif risk_score >= 30:
            risk_level = "Moderate"
        else:
            risk_level = "Low"

        if not findings:
            findings.append("No risk indicators were identified in the supplied information.")

        if not recommendations:
            recommendations.append(
                "Continue routine safety monitoring and periodic risk reviews."
            )

        return {
            "agent": self.agent_name,
            "analysis_type": "experimental_insurance_risk_assessment",
            "risk_score": min(risk_score, 100),
            "risk_level": risk_level,
            "findings": findings,
            "recommendations": recommendations,
            "assessment_status": "requires_human_verification"
        }

    def analyze(self, site_data):
        return self.assess_risk(site_data)
