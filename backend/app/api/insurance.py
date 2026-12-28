
from fastapi import APIRouter, HTTPException

from app.services.insurance_service import InsuranceService
from app.schemas.insurance import InsuranceRequest


router = APIRouter(
    prefix="/insurance",
    tags=["Insurance"]
)

insurance_service = InsuranceService()


@router.post("/assess")
def assess_insurance_risk(request: InsuranceRequest):
    """Generate a construction-site insurance risk assessment."""
    try:
        return insurance_service.assess_insurance_risk(
            site_data=request.site_data
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
