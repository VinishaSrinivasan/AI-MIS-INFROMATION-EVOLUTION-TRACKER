from datetime import datetime, timezone
from typing import Dict, Any, List
import numpy as np
import hdbscan
from ml.sbert_detector import get_sbert_model
from database.mongodb import claims_collection, clusters_collection


def run_hdbscan_clustering(min_cluster_size: int = 2) -> Dict[str, Any]:
    """
    Executes HDBSCAN unsupervised clustering on all claims in MongoDB using SBERT embeddings.
    Assigns claims to narrative clusters and stores metadata in `clusters` collection.
    """
    claims = list(claims_collection.find({}, {"claim_id": 1, "claim_text": 1, "category": 1, "credibility_score": 1, "timestamp": 1}))
    if not claims or len(claims) < min_cluster_size:
        return {
            "status": "skipped",
            "message": f"Insufficient claims ({len(claims)}) to perform clustering. Minimum required: {min_cluster_size}."
        }

    model = get_sbert_model()
    texts = [c.get("claim_text", "") for c in claims]

    if model:
        embeddings = model.encode(texts, convert_to_numpy=True, normalize_embeddings=True)
    else:
        from sklearn.feature_extraction.text import TfidfVectorizer
        vec = TfidfVectorizer(max_features=128)
        embeddings = vec.fit_transform(texts).toarray()

    # HDBSCAN clustering
    clusterer = hdbscan.HDBSCAN(
        min_cluster_size=min_cluster_size,
        min_samples=1,
        metric='euclidean',
        cluster_selection_epsilon=0.25
    )
    labels = clusterer.fit_predict(embeddings)

    # Group claims by cluster
    cluster_groups: Dict[int, List[Dict[str, Any]]] = {}
    for idx, label in enumerate(labels):
        int_label = int(label)
        if int_label not in cluster_groups:
            cluster_groups[int_label] = []
        cluster_groups[int_label].append(claims[idx])

    # Clear previous clusters
    clusters_collection.delete_many({})

    created_clusters = []
    now_iso = datetime.now(timezone.utc).isoformat()

    for label, group in cluster_groups.items():
        if label == -1:
            cluster_id = "CLUSTER_NOISE"
            cluster_name = "Isolated / Uncorrelated Misinformation Claims"
        else:
            cluster_id = f"CLUST_{label+1:02d}"
            # Extract sample title as theme
            sample_title = group[0]["claim_text"]
            words = [w for w in sample_title.split() if len(w) > 4][:3]
            cluster_name = f"Narrative: {' '.join(words).title()}" if words else f"Narrative Cluster #{label+1}"

        claim_ids = [c.get("claim_id") or str(c.get("_id")) for c in group]
        categories = [c.get("category", "General") for c in group]
        dominant_cat = max(set(categories), key=categories.count) if categories else "General"
        avg_cred = round(sum(c.get("credibility_score", 50) for c in group) / len(group), 1)

        cluster_doc = {
            "cluster_id": cluster_id,
            "name": cluster_name,
            "label": label,
            "claim_count": len(group),
            "claim_ids": claim_ids,
            "dominant_category": dominant_cat,
            "avg_credibility": avg_cred,
            "sample_claims": [c.get("claim_text", "") for c in group[:3]],
            "updated_at": now_iso
        }
        clusters_collection.insert_one(cluster_doc)
        created_clusters.append(cluster_doc)

        # Update claims in MongoDB with assigned cluster_id
        claims_collection.update_many(
            {"$or": [{"claim_id": {"$in": claim_ids}}, {"_id": {"$in": claim_ids}}]},
            {"$set": {"cluster_id": cluster_id, "cluster_label": label}}
        )


    return {
        "status": "success",
        "total_claims_clustered": len(claims),
        "total_clusters_identified": len([c for c in created_clusters if c["label"] != -1]),
        "noise_anomalies_detected": len([c for c in created_clusters if c["label"] == -1]),
        "clusters": [
            {
                "cluster_id": c["cluster_id"],
                "name": c["name"],
                "claim_count": c["claim_count"],
                "dominant_category": c["dominant_category"],
                "avg_credibility": c["avg_credibility"]
            }
            for c in created_clusters
        ]
    }
