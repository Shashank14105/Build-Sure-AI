
from app.agents.compliance_agent import ComplianceAgent


class ComplianceService:
    """
    Coordinates compliance assessments and Safety Agent integration.

    Default requirements are illustrative and are not a
    complete legal or regulatory compliance standard.
    """

    def __init__(self):
        self.agent = ComplianceAgent()

    def get_default_requirements(self):
        return [
            {
                "requirement_id": "PPE-001",
                "title": "Hardhat usage",
                "evidence_key": "hardhat_available",
                "expected_value": True,
                "severity": "High",
            },
            {
                "requirement_id": "PPE-002",
                "title": "Safety vest usage",
                "evidence_key": "vest_available",
                "expected_value": True,
                "severity": "High",
            },
            {
                "requirement_id": "FIRE-001",
                "title": "Fire extinguisher availability",
                "evidence_key": "fire_extinguisher",
                "expected_value": True,
                "severity": "Critical",
            },
            {
                "requirement_id": "FIRST-AID-001",
                "title": "First aid kit availability",
                "evidence_key": "first_aid_kit",
                "expected_value": True,
                "severity": "High",
            },
        ]

    def assess_compliance(self, evidence, requirements=None):
        if not isinstance(evidence, dict):
            raise ValueError("Evidence must be provided as a dictionary.")

        if requirements is None:
            requirements = self.get_default_requirements()

        if not isinstance(requirements, list):
            raise ValueError("Requirements must be provided as a list.")

        result = self.agent.analyze(
            requirements=requirements,
            evidence=evidence,
        )

        return {
            **result,
            "service": "ComplianceService",
            "recommendation_count": len(result["findings"]),
        }

    def assess_from_safety(self, safety_result, inspection_evidence=None):
        """
        Generate compliance evidence from Safety Agent findings.

        PPE requirements are marked non-compliant when corresponding
        violations are detected. Absence of a violation is treated
        as insufficient evidence.

        Non-PPE requirements require separate inspection evidence.
        """

        if not isinstance(safety_result, dict):
            raise ValueError("Safety result must be a dictionary.")

        violations = safety_result.get("violations", [])

        if not isinstance(violations, list):
            raise ValueError("Safety violations must be provided as a list.")

        inspection_evidence = inspection_evidence or {}

        if not isinstance(inspection_evidence, dict):
            raise ValueError("Inspection evidence must be a dictionary.")

        evidence = {}

        # Only positive violation findings can establish
        # a missing-PPE condition.
        for violation in violations:
            if not isinstance(violation, dict):
                continue

            violation_type = violation.get("violation_type", "").lower()

            if "hardhat" in violation_type:
                evidence["hardhat_available"] = False

            elif "safety vest" in violation_type:
                evidence["vest_available"] = False

        # Carry separately verified inspection evidence.
        # A detected PPE violation must not be overwritten by
        # a positive availability inspection result.
        for key, value in inspection_evidence.items():
            if key not in evidence:
                evidence[key] = value
        result = self.assess_compliance(evidence)

        result["evidence_source"] = {
            "safety_agent": "SafetyAgent",
            "inspection_evidence_provided": bool(inspection_evidence),
        }

        return result
