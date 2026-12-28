
from pydantic import BaseModel, Field
from typing import Any


class InsuranceRequest(BaseModel):
    """Request model for construction-site insurance risk assessment."""

    site_data: dict[str, Any] = Field(default_factory=dict)


class InsuranceRiskResponse(BaseModel):
    """Response model for insurance risk assessment."""

    agent: str
    analysis_type: str
    risk_score: int
    risk_level: str
    findings: list[str]
    recommendations: list[str]
    assessment_status: str
    service: str
    recommendation_count: int
