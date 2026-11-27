from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends
from auth.dependencies import require_role
from ml.influence_analyzer import compute_influence_metrics
from database.neo4j_db import test_neo4j, add_researcher_claim_to_graph

router = APIRouter(
    prefix="/graph",
    tags=["Network Propagation & Influence"],
    dependencies=[Depends(require_role(["user", "admin"]))]
)


class ResearcherClaimRequest(BaseModel):
    claim_text: str
    source: Optional[str] = "Investigative Findings"
    platform: Optional[str] = "Twitter / X"
    credibility_score: Optional[float] = 20.0
    label: Optional[str] = "fake"
    cluster_id: Optional[str] = None


@router.get("/network")
async def get_network_graph(claim_id: Optional[str] = None):
    """
    Returns Cytoscape.js formatted node-link propagation graph, PageRank and Degree Centrality scores.
    Pulls directly from Neo4j when connected, otherwise uses MongoDB.
    """
    metrics = compute_influence_metrics(claim_id=claim_id)
    return metrics


@router.post("/claim")
async def add_claim_to_graph(
    req: ResearcherClaimRequest,
    current_user: dict = Depends(require_role(["user", "admin"]))
):
    """
    Stores a researcher claim into Neo4j and MongoDB, creating Researcher, Claim, Source, and Platform nodes and edges.
    """
    username = current_user.get("username", "researcher")
    result = add_researcher_claim_to_graph(
        username=username,
        claim_text=req.claim_text,
        source=req.source or "Investigative Findings",
        platform=req.platform or "Twitter / X",
        credibility_score=req.credibility_score if req.credibility_score is not None else 20.0,
        label=req.label or "fake",
        cluster_id=req.cluster_id
    )
    return {
        "status": "success",
        "message": "Claim successfully stored in Neo4j Knowledge Graph and MongoDB!",
        "data": result
    }


@router.get("/status")
async def get_neo4j_status():
    """
    Returns real-time Neo4j connection status.
    """
    return {
        "neo4j_connected": test_neo4j()
    }
