
from pydantic import BaseModel, Field
from typing import Any


class RiskIntelligenceRequest(BaseModel):
    """Input model for unified construction risk analysis."""

    project_id: int = Field(..., gt=0)

    # Optional: detections will be retrieved from the
    # latest completed YOLO analysis when not provided.
    detections: list[dict[str, Any]] | None = None

    inspection_evidence: dict[str, Any] = Field(
        default_factory=dict
    )

    previous_accidents: int = Field(default=0, ge=0)

    insurance_coverage: str = "unknown"
