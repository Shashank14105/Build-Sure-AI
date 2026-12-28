
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Any

from app.services.compliance_service import ComplianceService

router = APIRouter(
    prefix="/compliance",
    tags=["Compliance"]
)

compliance_service = ComplianceService()


class ComplianceRequest(BaseModel):
    evidence: dict[str, Any] = Field(default_factory=dict)
    requirements: list[dict[str, Any]] | None = None


@router.get("/requirements")
def get_requirements():
    """Return the default compliance checklist."""

    return {
        "requirements": compliance_service.get_default_requirements()
    }


@router.post("/assess")
def assess_compliance(request: ComplianceRequest):
    """Assess construction-site compliance using supplied evidence."""

    try:
        return compliance_service.assess_compliance(
            evidence=request.evidence,
            requirements=request.requirements,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        ) from exc
