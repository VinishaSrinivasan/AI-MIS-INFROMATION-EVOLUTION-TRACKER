import numpy as np
from typing import List, Dict, Any, Optional
from database.mongodb import claims_collection

# Global cached model and cached claim embeddings
_sbert_model = None
_cached_embeddings = None
_cached_claim_ids = []


def get_sbert_model():
    """
    Lazy-loads the Sentence-BERT paraphrase-MiniLM-L6-v2 model.
    """
    global _sbert_model
    if _sbert_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            print("[SBERT] Loading paraphrase-MiniLM-L6-v2 model...")
            _sbert_model = SentenceTransformer('paraphrase-MiniLM-L6-v2')
            print("[SBERT] Model loaded successfully.")
        except Exception as e:
            print(f"[SBERT] Warning: Failed to load SentenceTransformer: {e}")
            _sbert_model = None
    return _sbert_model


def refresh_claim_embeddings():
    """
    Computes and caches SBERT embeddings for all claims in MongoDB.
    """
    global _cached_embeddings, _cached_claim_ids
    claims = list(claims_collection.find({}, {"claim_id": 1, "claim_text": 1, "clean_text": 1}))
    if not claims:
        _cached_embeddings = None
        _cached_claim_ids = []
        return 0

    model = get_sbert_model()
    texts = [c.get("claim_text") or c.get("clean_text") or "" for c in claims]
    _cached_claim_ids = [c.get("claim_id") or str(c.get("_id", f"CLM_{idx}")) for idx, c in enumerate(claims)]


    if model:
        embeddings = model.encode(texts, convert_to_numpy=True, normalize_embeddings=True)
        _cached_embeddings = embeddings
    else:
        # Fallback pseudo-embedding with TF-IDF / character ngrams if GPU/weights offline
        from sklearn.feature_extraction.text import TfidfVectorizer
        vec = TfidfVectorizer(max_features=384)
        _cached_embeddings = vec.fit_transform(texts).toarray()

    return len(claims)


def detect_similar_claims(query_text: str, top_k: int = 5) -> Dict[str, Any]:
    """
    Analyzes an input claim using SBERT semantic similarity.
    Calculates cosine similarity scores against all tracked claims in MongoDB.
    """
    global _cached_embeddings, _cached_claim_ids

    if _cached_embeddings is None or len(_cached_claim_ids) == 0:
        refresh_claim_embeddings()

    if _cached_embeddings is None or len(_cached_claim_ids) == 0:
        return {
            "query": query_text,
            "matched_claims": [],
            "message": "No claims available in database. Please run Data Ingestion first."
        }

    model = get_sbert_model()
    if model:
        query_embedding = model.encode([query_text], convert_to_numpy=True, normalize_embeddings=True)[0]
    else:
        # Fallback cosine calculation
        from sklearn.feature_extraction.text import TfidfVectorizer
        all_claims = list(claims_collection.find({}, {"claim_text": 1}))
        corpus = [c["claim_text"] for c in all_claims] + [query_text]
        vec = TfidfVectorizer(max_features=384)
        matrix = vec.fit_transform(corpus).toarray()
        query_embedding = matrix[-1]
        _cached_embeddings = matrix[:-1]

    # Calculate Cosine Similarities: dot product since embeddings are normalized
    similarities = np.dot(_cached_embeddings, query_embedding)
    
    # Sort top K
    top_indices = np.argsort(similarities)[::-1][:top_k]

    results = []
    for raw_idx in top_indices:
        idx = int(raw_idx)
        sim_score = float(similarities[idx])
        claim_id = _cached_claim_ids[idx]
        doc = claims_collection.find_one({"claim_id": str(claim_id)}, {"_id": 0})
        if not doc:
            doc = claims_collection.find_one({}, {"_id": 0}, skip=idx)
        if doc:


            doc["similarity_score"] = round(sim_score * 100, 2)
            # Classification based on similarity threshold
            if doc["similarity_score"] >= 80:
                doc["match_level"] = "Exact / High Semantic Match"
                doc["alert_level"] = "CRITICAL"
            elif doc["similarity_score"] >= 50:
                doc["match_level"] = "Moderate Narrative Variant"
                doc["alert_level"] = "WARNING"
            else:
                doc["match_level"] = "Weak Association"
                doc["alert_level"] = "INFO"
            results.append(doc)

    return {
        "query": query_text,
        "model": "paraphrase-MiniLM-L6-v2 (SBERT)",
        "total_claims_searched": len(_cached_claim_ids),
        "matched_claims": results
    }
