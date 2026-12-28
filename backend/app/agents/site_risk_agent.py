
from app.risk_engine.risk_scoring import RiskScoring
from app.risk_engine.recommendation import RecommendationEngine


class SiteRiskAgent:
    """Coordinates experimental construction-site risk analysis."""

    def __init__(self):
        self.risk_scoring = RiskScoring()
        self.recommendation_engine = RecommendationEngine()

    def analyze(self, detections):
        # Step 1: Calculate risk from YOLO detections
        risk_result = self.risk_scoring.calculate_risk(detections)

        # Step 2: Generate recommendations from findings
        recommendations = self.recommendation_engine.generate(
            risk_result["findings"]
        )

        # Step 3: Combine results
        return {
            **risk_result,
            "recommendations": recommendations,
            "total_detections": len(detections),
            "analysis_type": "experimental_site_risk",
        }
