
class RiskScoring:
    """Experimental video-level risk scoring."""

    RISK_WEIGHTS = {
        "NO-Hardhat": 25,
        "NO-Safety Vest": 20,
        "NO-Mask": 10,
    }

    def calculate_risk(self, detections):
        # Keep the highest-confidence observation per hazard type.
        aggregated = {}

        for detection in detections:
            hazard = detection.get("class_name")
            confidence = detection.get("confidence", 0)

            if hazard not in self.RISK_WEIGHTS:
                continue

            if confidence < 0.35:
                continue

            if (
                hazard not in aggregated
                or confidence > aggregated[hazard]["confidence"]
            ):
                aggregated[hazard] = detection

        findings = []
        score = 0

        for hazard, detection in aggregated.items():
            weight = self.RISK_WEIGHTS[hazard]
            score += weight

            findings.append({
                "hazard": hazard,
                "confidence": detection["confidence"],
                "risk_contribution": weight,
                "timestamp": detection.get("timestamp"),
                "verification_required": True,
            })

        score = min(score, 100)

        if score < 20:
            level = "Low"
        elif score < 50:
            level = "Moderate"
        elif score < 75:
            level = "High"
        else:
            level = "Critical"

        return {
            "risk_score": score,
            "risk_level": level,
            "findings": findings,
            "assessment_status": "requires_human_verification",
        }
