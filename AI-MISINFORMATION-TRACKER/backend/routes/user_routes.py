from fastapi import APIRouter, Depends
from auth.dependencies import require_role
from database.mongodb import claims_collection, clusters_collection

router = APIRouter(
    prefix="/user",
    tags=["User/Researcher Modules"]
)


@router.get("/verify")
async def verify_user(current_user: dict = Depends(require_role("user"))):
    """
    Verifies that caller has active User/Researcher clearance.
    """
    return {
        "status": "authorized",
        "role": "user",
        "message": f"Welcome, Researcher {current_user.get('username')}. Access granted to Research Intelligence Hub."
    }


@router.get("/overview")
async def get_user_overview(current_user: dict = Depends(require_role(["user", "admin"]))):
    """
    Provides researcher dashboard metrics, module access, and recent claims.
    """
    # Sample or actual indexed claims for quick view
    recent_claims = list(claims_collection.find({}, {"_id": 0}).limit(5))
    if not recent_claims:
        recent_claims = [
            {
                "claim_text": "Vaccines contain tracking microchips and 5G antennas",
                "source": "Unverified Social Post",
                "platform": "Twitter/X",
                "timestamp": "2025-01-10",
                "credibility_score": 18
            },
            {
                "claim_text": "Drinking mineral solution instantly cures respiratory infections",
                "source": "Alternative Wellness Forum",
                "platform": "Telegram",
                "timestamp": "2025-01-12",
                "credibility_score": 12
            }
        ]

    return {
        "researcher": current_user.get("username"),
        "role": current_user.get("role"),
        "modules_available": [
            {"id": "claim_detection", "name": "SBERT Claim Detection", "phase": 10, "ready": True},
            {"id": "evolution_tracking", "name": "Evolution Tracking", "phase": 12, "ready": True},
            {"id": "influence_analysis", "name": "Influence & Propagation Analysis", "phase": 13, "ready": True},
            {"id": "network_visualization", "name": "Cytoscape/D3 Graph Visualizer", "phase": 14, "ready": True},
            {"id": "reports_export", "name": "Reports & PDF/CSV Export", "phase": 15, "ready": True}
        ],
        "recent_claims": recent_claims
    }
