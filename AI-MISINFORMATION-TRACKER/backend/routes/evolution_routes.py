from typing import Optional
from fastapi import APIRouter, Depends
from auth.dependencies import require_role
from ml.evolution_tracker import track_claim_evolution

router = APIRouter(
    prefix="/evolution",
    tags=["Misinformation Evolution Tracking"],
    dependencies=[Depends(require_role(["user", "admin"]))]
)


@router.get("/track")
async def get_evolution_lineage(claim_id: Optional[str] = None):
    """
    Computes chronological mutation timeline, semantic drift, and platform migration.
    """
    evolution_data = track_claim_evolution(claim_id)
    return evolution_data
