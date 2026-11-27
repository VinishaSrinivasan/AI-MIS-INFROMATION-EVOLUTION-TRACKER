"""
Comprehensive End-to-End Pipeline Verification for AI Misinformation Evolution Tracker.
Tests Phases 6 - 15:
- Dataset Ingestion (Phase 8 & 9)
- SBERT Semantic Claim Detection (Phase 10)
- HDBSCAN Clustering (Phase 11)
- Evolution Tracking (Phase 12)
- Influence Analysis & Cytoscape Graph (Phase 13 & 14)
- Reports & Export (Phase 15)
"""
import sys
import os

# Ensure UTF-8 stdout on Windows
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def run_tests():
    print("=== STARTING FULL-STACK AI/ML PIPELINE VERIFICATION ===")

    # 1. Login as Admin
    print("\n[Step 1] Authenticating as Admin...")
    admin_login = client.post("/auth/login", json={"username_or_email": "admin", "password": "admin123"})
    assert admin_login.status_code == 200, f"Admin login failed: {admin_login.text}"
    admin_token = admin_login.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    print("[OK] Admin authenticated.")

    # 2. Login as Researcher
    print("\n[Step 2] Authenticating as Researcher...")
    user_login = client.post("/auth/login", json={"username_or_email": "researcher", "password": "user123"})
    assert user_login.status_code == 200, f"Researcher login failed: {user_login.text}"
    user_token = user_login.json()["access_token"]
    user_headers = {"Authorization": f"Bearer {user_token}"}
    print("[OK] Researcher authenticated.")

    # 3. Trigger Ingestion (Phase 8 & 9)
    print("\n[Step 3] Triggering Data Ingestion across all 5 Kaggle datasets...")
    ingest_resp = client.post("/pipeline/ingest", headers=admin_headers)
    assert ingest_resp.status_code == 200, f"Ingestion failed: {ingest_resp.text}"
    ingest_data = ingest_resp.json()
    print(f"[OK] Ingested {ingest_data.get('total_claims_ingested')} claims. Datasets: {ingest_data.get('dataset_breakdown')}")

    # 4. Trigger HDBSCAN Clustering (Phase 11)
    print("\n[Step 4] Triggering HDBSCAN Unsupervised Semantic Clustering...")
    cluster_resp = client.post("/pipeline/cluster?min_cluster_size=2", headers=admin_headers)
    assert cluster_resp.status_code == 200, f"Clustering failed: {cluster_resp.text}"
    cluster_data = cluster_resp.json()
    print(f"[OK] HDBSCAN formed {cluster_data.get('total_clusters_identified')} narrative clusters from {cluster_data.get('total_claims_clustered')} claims.")

    # 5. Test SBERT Semantic Claim Detection (Phase 10)
    print("\n[Step 5] Evaluating query using SBERT Semantic Similarity...")
    query = "5G towers and vaccines containing injectable microchips"
    detect_resp = client.post("/detection/search", json={"query_text": query, "top_k": 3}, headers=user_headers)
    assert detect_resp.status_code == 200, f"Detection failed: {detect_resp.text}"
    detect_data = detect_resp.json()
    assert len(detect_data["matched_claims"]) > 0
    top_match = detect_data["matched_claims"][0]
    print(f"[OK] SBERT matched: '{top_match.get('claim_text')}' with {top_match.get('similarity_score')}% similarity. Alert: {top_match.get('alert_level')}")

    # 6. Test Evolution Tracking (Phase 12)
    print("\n[Step 6] Tracking Misinformation Evolution & Semantic Drift...")
    evo_resp = client.get("/evolution/track", headers=user_headers)
    assert evo_resp.status_code == 200, f"Evolution tracking failed: {evo_resp.text}"
    evo_data = evo_resp.json()
    stages = evo_data.get("evolution_timeline", [])
    assert len(stages) > 0
    print(f"[OK] Evolution tracked: {len(stages)} mutation stages. Max Drift: {evo_data.get('overall_semantic_drift')}")

    # 7. Test Propagation Network & Influence Analysis (Phase 13 & 14)
    print("\n[Step 7] Calculating PageRank and Cytoscape Network Elements...")
    graph_resp = client.get("/graph/network", headers=user_headers)
    assert graph_resp.status_code == 200, f"Graph failed: {graph_resp.text}"
    graph_data = graph_resp.json()
    stats = graph_data.get("network_statistics", {})
    influencers = graph_data.get("top_influential_sources", [])
    assert stats.get("total_nodes", 0) > 0
    print(f"[OK] Network built: {stats.get('total_nodes')} nodes, {stats.get('total_edges')} edges. Top Spreader: {influencers[0].get('name')} (PageRank: {influencers[0].get('pagerank')})")

    # 8. Test Reports & Export (Phase 15)
    print("\n[Step 8] Generating Executive Fact-Checker Report Summary...")
    rep_resp = client.get("/reports/summary", headers=user_headers)
    assert rep_resp.status_code == 200, f"Report failed: {rep_resp.text}"
    rep_data = rep_resp.json()
    print(f"[OK] Report ID: {rep_data.get('report_id')}, Threat Level: {rep_data.get('summary', {}).get('system_threat_level')}")

    # 9. Test CSV Export Stream
    print("\n[Step 9] Testing CSV Export...")
    csv_resp = client.get("/reports/export/csv", headers=user_headers)
    assert csv_resp.status_code == 200
    assert "Claim ID" in csv_resp.text
    print(f"[OK] CSV exported successfully ({len(csv_resp.text)} bytes).")

    print("\n=== ALL AI/ML FULL-STACK BACKEND PIPELINE TESTS PASSED (100%) ===")

if __name__ == "__main__":
    run_tests()
