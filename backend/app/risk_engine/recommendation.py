
class RecommendationEngine:
    """Generate mitigation recommendations from detected hazards."""

    RECOMMENDATIONS = {
        "NO-Hardhat": {
            "priority": "High",
            "action": "Ensure workers wear approved protective helmets."
        },
        "NO-Safety Vest": {
            "priority": "High",
            "action": "Ensure workers wear high-visibility safety vests."
        },
        "NO-Mask": {
            "priority": "Medium",
            "action": "Verify respiratory protection requirements and provide suitable masks."
        },
        "machinery": {
            "priority": "Medium",
            "action": "Inspect machinery and maintain safe operating zones."
        },
        "vehicle": {
            "priority": "Medium",
            "action": "Maintain vehicle movement boundaries and pedestrian separation."
        }
    }

    def generate(self, findings):
        recommendations = []
        seen = set()

        for finding in findings:
            hazard = finding.get("hazard")

            if hazard not in self.RECOMMENDATIONS:
                continue

            if hazard in seen:
                continue

            seen.add(hazard)

            recommendation = self.RECOMMENDATIONS[hazard].copy()
            recommendation["hazard"] = hazard
            recommendation["confidence"] = finding.get("confidence")

            recommendations.append(recommendation)

        return recommendations
