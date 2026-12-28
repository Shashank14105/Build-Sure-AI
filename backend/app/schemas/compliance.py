
from pydantic import BaseModel, Field
from typing import Any


class ComplianceRequest(BaseModel):
    """Request model for construction-site compliance assessment."""

    evidence: dict[str, Any] = Field(default_factory=dict)
    requirements: list[dict[str, Any]] | None = None


class ComplianceRequirement(BaseModel):
    """Defines an individual compliance requirement."""

    requirement_id: str
    title: str
    evidence_key: str | None = None
    expected_value: Any = None
    severity: str = "Moderate"
    regulatory_reference: str | None = None
