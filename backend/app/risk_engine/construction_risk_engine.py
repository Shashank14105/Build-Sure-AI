import json
from app.agents.safety_agent import SafetyAgent
from app.agents.site_risk_agent import SiteRiskAgent
from app.services.compliance_service import ComplianceService
from app.services.insurance_service import InsuranceService


class ConstructionRiskIntelligenceEngine:
    """
    Coordinates Site Risk, Safety, Compliance and Insurance
    assessments into a unified construction-site risk report.

    Experimental decision-support system. Human verification
    is required for all assessment results.
    """

    COMPONENT_WEIGHTS = {
        "detection_risk": 40,
        "compliance_risk": 30,
        "incident_history_risk": 30,
    }

    SEVERITY_WEIGHTS = {
        "critical": 4,
        "high": 3,
        "moderate": 2,
        "low": 1,
    }

    def __init__(self):
        self.site_risk_agent = SiteRiskAgent()
        self.safety_agent = SafetyAgent()
        self.compliance_service = ComplianceService()
        self.insurance_service = InsuranceService()

    @staticmethod
    def _get_risk_level(score):
        if score < 20:
            return "Low"
        elif score < 50:
            return "Moderate"
        elif score < 75:
            return "High"
        return "Critical"

    def _calculate_compliance_risk(self, compliance_result):
        """
        Calculate the percentage of severity-weighted
        non-compliant findings among assessable findings.

        Insufficient evidence is excluded from this calculation.
        """

        findings = compliance_result.get("findings", [])

        assessed_weight = 0
        non_compliant_weight = 0

        for finding in findings:
            status = finding.get("status")

            if status not in {"compliant", "non_compliant"}:
                continue

            severity = str(
                finding.get("severity", "moderate")
            ).lower()

            severity_weight = self.SEVERITY_WEIGHTS.get(
                severity, 2
            )

            assessed_weight += severity_weight

            if status == "non_compliant":
                non_compliant_weight += severity_weight

        if assessed_weight == 0:
            return None

        return round(
            (non_compliant_weight / assessed_weight) * 100,
            2,
        )

    @staticmethod
    def _deduplicate_recommendations(recommendations):
        unique = []
        seen = set()

        for recommendation in recommendations:
            key = json.dumps(
                recommendation,
                sort_keys=True,
                default=str,
            )

            if key not in seen:
                seen.add(key)
                unique.append(recommendation)

        return unique

    @staticmethod
    def _calculate_incident_risk(previous_accidents):
        """
        Experimental incident-history tiers.

        0 accidents: 0
        1-4 accidents: 50
        5 or more: 100
        """

        if previous_accidents == 0:
            return 0

        if previous_accidents < 5:
            return 50

        return 100

    def _calculate_unified_risk(
        self,
        site_risk_result,
        compliance_result,
        previous_accidents,
    ):
        # Normalize Site Risk Agent score to a 0-100 scale.
        maximum_site_score = sum(
            self.site_risk_agent.risk_scoring.RISK_WEIGHTS.values()
        )

        raw_site_score = site_risk_result["risk_score"]

        if maximum_site_score > 0:
            detection_score = min(
                max(raw_site_score / maximum_site_score * 100, 0),
                100,
            )
        else:
            detection_score = 0

        detection_score = round(detection_score, 2)

        compliance_score = self._calculate_compliance_risk(
            compliance_result
        )

        incident_score = self._calculate_incident_risk(
            previous_accidents
        )

        # Only include compliance when there is assessable evidence.
        components = {
            "detection_risk": {
                "score": detection_score,
                "weight": self.COMPONENT_WEIGHTS["detection_risk"],
            },
            "incident_history_risk": {
                "score": incident_score,
                "weight": self.COMPONENT_WEIGHTS[
                    "incident_history_risk"
                ],
            },
        }

        if compliance_score is not None:
            components["compliance_risk"] = {
                "score": compliance_score,
                "weight": self.COMPONENT_WEIGHTS["compliance_risk"],
            }

        total_weight = sum(
            component["weight"]
            for component in components.values()
        )

        weighted_score = sum(
            component["score"] * component["weight"]
            for component in components.values()
        ) / total_weight

        unified_score = round(weighted_score, 2)

        return {
            "risk_score": unified_score,
            "risk_level": self._get_risk_level(unified_score),
            "scoring_method": "experimental_weighted_risk_model",
            "score_components": components,
            "applied_total_weight": total_weight,
            "compliance_risk_score": compliance_score,
            "detection_risk_score": detection_score,
            "incident_history_risk_score": incident_score,
            "insufficient_evidence_count": compliance_result.get(
                "insufficient_evidence_count", 0
            ),
        }

    def analyze_site(
        self,
        detections,
        inspection_evidence=None,
        previous_accidents=0,
        insurance_coverage="unknown",
    ):
        if not isinstance(detections, list):
            raise ValueError("Detections must be provided as a list.")

        if (
            not isinstance(previous_accidents, (int, float))
            or isinstance(previous_accidents, bool)
            or previous_accidents < 0
        ):
            raise ValueError(
                "Previous accidents must be a non-negative number."
            )

        if inspection_evidence is None:
            inspection_evidence = {}

        if not isinstance(inspection_evidence, dict):
            raise ValueError(
                "Inspection evidence must be a dictionary."
            )

        # 1. Site risk assessment from YOLO detections.
        site_risk_result = self.site_risk_agent.analyze(detections)

        # 2. Detailed worker PPE safety assessment.
        safety_result = self.safety_agent.analyze(detections)

        # 3. Compliance assessment.
        compliance_result = self.compliance_service.assess_from_safety(
            safety_result=safety_result,
            inspection_evidence=inspection_evidence,
        )

        # 4. Independent insurance exposure assessment.
        insurance_result = self.insurance_service.assess_from_compliance(
            site_data={
                "safety_violations": safety_result["ppe_violation_count"],
                "previous_accidents": previous_accidents,
                "insurance_coverage": insurance_coverage,
            },
            compliance_result=compliance_result,
        )

        # 5. Calculate unified project risk.
        overall_risk = self._calculate_unified_risk(
            site_risk_result=site_risk_result,
            compliance_result=compliance_result,
            previous_accidents=previous_accidents,
        )

        # Keep insurance risk separate from unified project risk.
        overall_risk["insurance_risk_score"] = insurance_result[
            "risk_score"
        ]
        overall_risk["insurance_risk_level"] = insurance_result[
            "risk_level"
        ]

        # 6. Consolidate recommendations.
        recommendations = self._deduplicate_recommendations(
            site_risk_result.get("recommendations", [])
            + safety_result.get("recommendations", [])
            + [
                finding["recommendation"]
                for finding in compliance_result.get("findings", [])
            ]
            + insurance_result.get("recommendations", [])
        )

        return {
            "engine": "ConstructionRiskIntelligenceEngine",
            "analysis_type": "unified_construction_risk_assessment",
            "site_risk_assessment": site_risk_result,
            "safety_assessment": safety_result,
            "compliance_assessment": compliance_result,
            "insurance_assessment": insurance_result,
            "overall_risk": overall_risk,
            "total_recommendations": len(recommendations),
            "recommendations": recommendations,
            "assessment_status": "requires_human_verification",
        }
