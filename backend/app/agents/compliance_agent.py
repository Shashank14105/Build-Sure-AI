
class ComplianceAgent:
    """
    Evaluates construction-site compliance using configurable
    requirements and submitted site evidence.

    This is an experimental compliance assessment agent.
    It does not independently certify legal compliance.
    """

    VALID_STATUSES = {
        "compliant",
        "non_compliant",
        "insufficient_evidence",
    }

    def __init__(self):
        self.agent_name = "ComplianceAgent"

    @staticmethod
    def _get_value(data, key, default=None):
        if isinstance(data, dict):
            return data.get(key, default)

        return getattr(data, key, default)

    def evaluate_requirement(self, requirement, evidence):
        """
        Evaluate one requirement against supplied evidence.

        Requirement format:
        {
            "requirement_id": "PPE-001",
            "title": "Hardhat usage",
            "evidence_key": "hardhat_available",
            "expected_value": True,
            "severity": "High",
            "regulatory_reference": "Optional reference"
        }
        """

        requirement_id = self._get_value(
            requirement, "requirement_id", "UNKNOWN"
        )

        title = self._get_value(
            requirement, "title", "Unnamed requirement"
        )

        evidence_key = self._get_value(
            requirement, "evidence_key"
        )

        expected_value = self._get_value(
            requirement, "expected_value"
        )

        severity = self._get_value(
            requirement, "severity", "Moderate"
        )

        regulatory_reference = self._get_value(
            requirement, "regulatory_reference"
        )

        if not evidence_key:
            status = "insufficient_evidence"
            actual_value = None

        elif evidence_key not in evidence:
            status = "insufficient_evidence"
            actual_value = None

        else:
            actual_value = evidence[evidence_key]

            if actual_value is None:
                status = "insufficient_evidence"

            elif actual_value == expected_value:
                status = "compliant"

            else:
                status = "non_compliant"

        finding = {
            "requirement_id": requirement_id,
            "title": title,
            "status": status,
            "severity": severity,
            "expected_value": expected_value,
            "actual_value": actual_value,
            "regulatory_reference": regulatory_reference,
            "verification_status": "requires_human_verification",
        }

        if status == "non_compliant":
            finding["recommendation"] = (
                f"Review and address the compliance issue: {title}."
            )

        elif status == "insufficient_evidence":
            finding["recommendation"] = (
                f"Collect additional evidence for: {title}."
            )

        else:
            finding["recommendation"] = (
                f"Maintain the existing compliance measure: {title}."
            )

        return finding

    def analyze(self, requirements, evidence):
        """
        Evaluate multiple configurable requirements.

        requirements: list of requirement dictionaries
        evidence: dictionary containing observed site information
        """

        findings = []

        for requirement in requirements:
            finding = self.evaluate_requirement(
                requirement,
                evidence
            )

            findings.append(finding)

        summary = {
            "compliant": 0,
            "non_compliant": 0,
            "insufficient_evidence": 0,
        }

        for finding in findings:
            summary[finding["status"]] += 1

        return {
            "agent": self.agent_name,
            "analysis_type": "experimental_compliance_assessment",
            "total_requirements": len(requirements),
            "compliant_count": summary["compliant"],
            "non_compliant_count": summary["non_compliant"],
            "insufficient_evidence_count": (
                summary["insufficient_evidence"]
            ),
            "findings": findings,
            "assessment_status": "requires_human_verification",
        }
