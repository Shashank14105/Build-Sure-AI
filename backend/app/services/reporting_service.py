
from app.agents.reporting_agent import ReportingAgent


class ReportingService:
    """
    Coordinates construction risk report preparation.
    """

    def __init__(self):
        self.agent = ReportingAgent()

    def prepare_report(self, assessment):
        if assessment is None:
            raise ValueError("Assessment data is required.")

        result = self.agent.generate_report_data(assessment)

        return {
            **result,
            "service": "ReportingService",
            "recommendation_count": len(result["recommendations"]),
        }
