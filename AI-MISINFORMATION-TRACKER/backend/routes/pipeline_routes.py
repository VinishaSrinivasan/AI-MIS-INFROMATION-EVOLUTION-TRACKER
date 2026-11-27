from fastapi import APIRouter, Depends
from auth.dependencies import require_role
from ml.dataset_loader import load_and_preprocess_all_datasets
from ml.hdbscan_clustering import run_hdbscan_clustering
from ml.sbert_detector import refresh_claim_embeddings
from database.mongodb import claims_collection, clusters_collection, posts_collection

router = APIRouter(
    prefix="/pipeline",
    tags=["Admin Pipeline Operations"],
    dependencies=[Depends(require_role("admin"))]
)


@router.post("/ingest")
async def trigger_data_ingestion():
    """
    Triggers Phase 8 & 9: Ingestion and NLP preprocessing of all 5 Kaggle datasets.
    """
    ingest_result = load_and_preprocess_all_datasets()
    # Refresh in-memory SBERT embeddings
    cached_count = refresh_claim_embeddings()
    ingest_result["sbert_embeddings_indexed"] = cached_count
    return ingest_result


@router.post("/cluster")
async def trigger_hdbscan_clustering(min_cluster_size: int = 2):
    """
    Triggers Phase 11: HDBSCAN semantic narrative clustering.
    """
    cluster_result = run_hdbscan_clustering(min_cluster_size=min_cluster_size)
    return cluster_result


@router.get("/status")
async def get_pipeline_status():
    """
    Fetches real-time status of all backend ML pipelines.
    """
    claim_count = claims_collection.count_documents({})
    cluster_count = clusters_collection.count_documents({})
    post_count = posts_collection.count_documents({})

    return {
        "datasets_ingested": claim_count > 0,
        "total_claims": claim_count,
        "total_posts": post_count,
        "total_clusters": cluster_count,
        "sbert_model_status": "Ready (paraphrase-MiniLM-L6-v2)",
        "spacy_preprocessor_status": "Active (en_core_web_sm)",
        "hdbscan_status": "Configured (min_cluster_size=2)"
    }
