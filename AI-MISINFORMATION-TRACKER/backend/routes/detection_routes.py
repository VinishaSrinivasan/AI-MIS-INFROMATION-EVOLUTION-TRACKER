from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends
from auth.dependencies import require_role
from ml.sbert_detector import detect_similar_claims
from database.mongodb import claims_collection
from database.admin_seed import log_monitored_search

router = APIRouter(
    prefix="/detection",
    tags=["SBERT Claim Detection"],
    dependencies=[Depends(require_role(["user", "admin"]))]
)


class ClaimSearchRequest(BaseModel):
    query_text: str
    top_k: Optional[int] = 5


class ClaimAnalyzeRequest(BaseModel):
    claim_text: str
    source: Optional[str] = "Researcher Intake"
    platform: Optional[str] = "Twitter / X"
    credibility_score: Optional[float] = None
    top_k: Optional[int] = 5


@router.post("/analyze-claim")
async def analyze_claim_pipeline(
    request: ClaimAnalyzeRequest,
    current_user: dict = Depends(require_role(["user", "admin"]))
):
    """
    Executes the integrated 7-module misinformation pipeline for a submitted claim:
    1. Claim Input & NLP Preprocessing
    2. Claim Analysis (NLP & SBERT dense similarity)
    3. Evolution Lineage (Anchored)
    4. Influence Analysis & Propagation Network (Anchored)
    5. Relationship Analysis
    6. Misinformation Detection (Evidence & Verdict)
    7. Final Connected Dashboard Data
    """
    from ml.claim_pipeline import analyze_submitted_claim
    username = current_user.get("username", "researcher")
    
    result = analyze_submitted_claim(
        claim_text=request.claim_text,
        source=request.source,
        platform=request.platform,
        credibility_score=request.credibility_score,
        username=username,
        top_k=request.top_k or 5
    )
    
    # Log to Admin Monitoring Center
    try:
        detection_mod = result.get("modules", {}).get("misinformation_detection", {})
        score = detection_mod.get("credibility_score", 50)
        claim_id = result.get("investigated_claim", {}).get("claim_id", "N/A")
        matches = result.get("modules", {}).get("claim_analysis", {}).get("matched_claims", [])
        
        log_monitored_search(
            researcher=username,
            query_text=request.claim_text,
            result_count=len(matches),
            top_credibility=score,
            matched_claim=claim_id
        )
    except Exception as e:
        print("[Admin Monitor Note]", e)
        
    return result


@router.post("/search")
async def search_similar_claims(
    request: ClaimSearchRequest,
    current_user: dict = Depends(require_role(["user", "admin"]))
):
    """
    Evaluates input statement against indexed claims using SBERT cosine similarity,
    and logs researcher activity to Admin Monitoring Center.
    """
    result = detect_similar_claims(request.query_text, top_k=request.top_k or 5)
    
    # Real-time pipeline monitoring capture
    try:
        top_claim = result.get("most_similar_claim") or {}
        top_score = top_claim.get("credibility_score", 50)
        matched_id = top_claim.get("claim_id", "N/A")
        matches = result.get("matches") or []
        
        log_monitored_search(
            researcher=current_user.get("username", "researcher"),
            query_text=request.query_text,
            result_count=len(matches),
            top_credibility=top_score,
            matched_claim=matched_id
        )

        # Track researcher investigation in Neo4j graph
        from database.neo4j_db import test_neo4j, run_query
        if test_neo4j() and matched_id and matched_id != "N/A":
            username = current_user.get("username", "researcher")
            run_query("""
                MERGE (r:Researcher {username: $username})
                MERGE (c:Claim {claim_id: $claim_id})
                MERGE (r)-[:INVESTIGATED {query: $query_text}]->(c)
            """, {
                "username": username,
                "claim_id": matched_id,
                "query_text": request.query_text[:80]
            })
    except Exception as e:
        print("[Monitored Search Log]", e)

    return result


@router.get("/claims")
async def list_all_claims(limit: int = 50):
    """
    Returns list of tracked claims from MongoDB.
    """
    claims = list(claims_collection.find({}, {"_id": 0}).limit(limit))
    return {
        "count": len(claims),
        "claims": claims
    }
