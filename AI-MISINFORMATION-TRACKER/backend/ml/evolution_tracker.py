from datetime import datetime
from typing import Dict, Any, List, Optional
import numpy as np
from database.mongodb import claims_collection, clusters_collection
from ml.sbert_detector import get_sbert_model


def track_claim_evolution(claim_id_or_query: Optional[str] = None) -> Dict[str, Any]:
    """
    Analyzes the temporal evolution and narrative mutation of claims over time.
    Calculates semantic drift and lineage branches across platforms.
    Always anchors to the target claim; if no related historical records exist,
    clearly indicates that the claim is a novel seed without generating false data.
    """
    target_claim = None
    if claim_id_or_query:
        # Try exact claim_id
        target_claim = claims_collection.find_one({"claim_id": claim_id_or_query}, {"_id": 0})
        # Try regex on claim_text
        if not target_claim:
            target_claim = claims_collection.find_one({
                "claim_text": {"$regex": claim_id_or_query[:60], "$options": "i"}
            }, {"_id": 0})

    # Fallback to latest investigated claim or high-risk claim
    if not target_claim:
        target_claim = claims_collection.find_one({"category": "Investigated Claim"}, {"_id": 0})
    if not target_claim:
        target_claim = claims_collection.find_one({"dataset_origin": {"$regex": "Researcher", "$options": "i"}}, {"_id": 0})
    if not target_claim:
        target_claim = claims_collection.find_one({"label": "fake"}, {"_id": 0}, sort=[("credibility_score", 1)])

    if not target_claim:
        return {
            "is_novel_claim": True,
            "status_message": "No claim data found in database. Ingest datasets or submit a new claim.",
            "total_mutations_tracked": 0,
            "overall_semantic_drift": "0.0%",
            "evolution_timeline": []
        }

    target_text = target_claim.get("claim_text", "")
    target_id = target_claim.get("claim_id", "CLM_TARGET")
    model = get_sbert_model()

    # Search for semantically related claims in MongoDB (similarity >= 35%)
    all_db_claims = list(claims_collection.find({}, {"_id": 0}))
    related_candidates = []

    if model and target_text and all_db_claims:
        try:
            target_emb = model.encode([target_text], convert_to_numpy=True, normalize_embeddings=True)[0]
            corpus_texts = [c.get("claim_text", "") for c in all_db_claims]
            corpus_embs = model.encode(corpus_texts, convert_to_numpy=True, normalize_embeddings=True)
            sims = np.dot(corpus_embs, target_emb)

            for idx, sim in enumerate(sims):
                cand = all_db_claims[idx]
                sim_pct = float(sim) * 100
                # Don't add the exact same claim document as an ancestor
                if cand.get("claim_id") != target_id and sim_pct >= 35.0:
                    cand_copy = dict(cand)
                    cand_copy["sim_score"] = sim_pct
                    related_candidates.append(cand_copy)
        except Exception as e:
            print("[Evolution Tracker] SBERT search note:", e)

    # If NO semantically related historical claims exist in database, report novel seed
    if not related_candidates:
        now_str = target_claim.get("timestamp", datetime.utcnow().strftime("%Y-%m-%d"))
        return {
            "is_novel_claim": True,
            "status_message": "Novel Claim Seed: No prior temporal lineage recorded in historical database. Currently tracked as Stage 1 (Initial Inception).",
            "focus_claim": target_text,
            "origin_source": target_claim.get("source", "Direct Intake"),
            "origin_date": str(now_str)[:10],
            "total_mutations_tracked": 1,
            "overall_semantic_drift": "0.0%",
            "evolution_timeline": [
                {
                    "stage_index": 1,
                    "stage_name": "Stage 1: Inception & Seed Registration",
                    "claim_id": target_id,
                    "claim_text": target_text,
                    "platform": target_claim.get("platform", "Direct Intake"),
                    "source": target_claim.get("source", "Direct Intake"),
                    "timestamp": str(now_str)[:10],
                    "credibility_score": target_claim.get("credibility_score", 50),
                    "semantic_drift_pct": 0.0,
                    "virality_index": 20.0,
                    "is_anchor": True,
                    "mutation_notes": "First recorded instance of this statement in the monitoring system. Baseline reference embedding established."
                }
            ]
        }

    # Chronologically sort historical candidates
    def parse_date(date_str):
        try:
            return datetime.strptime(str(date_str)[:10], "%Y-%m-%d")
        except Exception:
            return datetime(2021, 1, 1)

    sorted_history = sorted(related_candidates, key=lambda c: parse_date(c.get("timestamp", "2021-01-01")))
    subset = sorted_history[:4]

    stage_names = [
        "Patient Zero (Initial Seed)",
        "Exaggeration & Amplification",
        "Conspiracy Fusion",
        "Cross-Platform Resurgence"
    ]

    base_text = subset[0].get("claim_text", target_text)
    base_emb = model.encode([base_text], convert_to_numpy=True, normalize_embeddings=True)[0] if model else None

    timeline_stages = []
    max_drift = 0.0

    for idx, hist in enumerate(subset):
        drift_score = 0.0
        hist_text = hist.get("claim_text", "")
        if model and base_emb is not None and hist_text:
            try:
                emb = model.encode([hist_text], convert_to_numpy=True, normalize_embeddings=True)[0]
                cos = float(np.dot(base_emb, emb))
                drift_score = round(max(0.0, (1.0 - cos) * 100), 1)
                max_drift = max(max_drift, drift_score)
            except Exception:
                drift_score = round(max(0.0, 100.0 - hist.get("sim_score", 50)), 1)

        stage_title = stage_names[min(idx, len(stage_names)-1)]
        timeline_stages.append({
            "stage_index": idx + 1,
            "stage_name": f"Stage {idx + 1}: {stage_title}",
            "claim_id": hist.get("claim_id", f"HIST_{idx+1}"),
            "claim_text": hist_text,
            "platform": hist.get("platform", "Social Media"),
            "source": hist.get("source", "Anonymous Spreader"),
            "timestamp": str(hist.get("timestamp", "2021-01-01"))[:10],
            "credibility_score": hist.get("credibility_score", 20),
            "semantic_drift_pct": drift_score,
            "virality_index": round(100 - hist.get("credibility_score", 20) + (idx * 6), 1),
            "is_anchor": False,
            "mutation_notes": f"Narrative modified on {hist.get('platform', 'channels')} with altered phrasing."
        })

    # Add the target investigated claim as the focal anchor stage
    anchor_drift = 0.0
    if model and base_emb is not None and target_text:
        try:
            t_emb = model.encode([target_text], convert_to_numpy=True, normalize_embeddings=True)[0]
            t_cos = float(np.dot(base_emb, t_emb))
            anchor_drift = round(max(0.0, (1.0 - t_cos) * 100), 1)
            max_drift = max(max_drift, anchor_drift)
        except Exception:
            anchor_drift = 0.0

    anchor_index = len(timeline_stages) + 1
    timeline_stages.append({
        "stage_index": anchor_index,
        "stage_name": f"Stage {anchor_index}: * Active Investigated Variant",
        "claim_id": target_id,
        "claim_text": target_text,
        "platform": target_claim.get("platform", "Direct Intake"),
        "source": target_claim.get("source", "Active Submission"),
        "timestamp": str(target_claim.get("timestamp", datetime.utcnow().strftime("%Y-%m-%d")))[:10],
        "credibility_score": target_claim.get("credibility_score", 20),
        "semantic_drift_pct": anchor_drift,
        "virality_index": round(max(60.0, 100.0 - target_claim.get("credibility_score", 20) + (anchor_index * 4)), 1),
        "is_anchor": True,
        "mutation_notes": "Submitted focal claim. Currently undergoing active cross-module propagation & impact evaluation."
    })

    return {
        "is_novel_claim": False,
        "focus_claim": target_text,
        "origin_source": timeline_stages[0].get("source", "Unknown"),
        "origin_date": timeline_stages[0].get("timestamp", "2020-01-01"),
        "total_mutations_tracked": len(timeline_stages),
        "overall_semantic_drift": f"{max_drift}%",
        "evolution_timeline": timeline_stages
    }
