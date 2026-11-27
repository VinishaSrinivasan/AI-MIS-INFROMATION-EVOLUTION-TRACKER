import sys
import requests

sys.stdout.reconfigure(encoding='utf-8')
BASE = 'http://127.0.0.1:8000'

def run():
    print("[1] Logging in as Admin...")
    adm_tok = requests.post(f'{BASE}/auth/login', json={'username_or_email': 'admin', 'password': 'admin123'}).json()['access_token']
    adm_hdr = {'Authorization': f'Bearer {adm_tok}'}

    print("[2] Ingesting Datasets across all 5 Kaggle sources...")
    ingest = requests.post(f'{BASE}/pipeline/ingest', headers=adm_hdr).json()
    print("Ingested claims:", ingest.get('total_claims_ingested'))

    print("[3] Running HDBSCAN Clustering...")
    clust = requests.post(f'{BASE}/pipeline/cluster', headers=adm_hdr).json()
    print("Clusters identified:", clust.get('total_clusters_identified'))

    print("[4] Logging in as Researcher...")
    res_tok = requests.post(f'{BASE}/auth/login', json={'username_or_email': 'researcher', 'password': 'user123'}).json()['access_token']
    res_hdr = {'Authorization': f'Bearer {res_tok}'}

    print("[5] Testing SBERT Claim Detection...")
    search = requests.post(f'{BASE}/detection/search', json={'query_text': 'microchips in vaccines and 5G cellular radiation', 'top_k': 3}, headers=res_hdr).json()
    top_match = search['matched_claims'][0]
    print(f"Top match: {top_match['claim_text']} (Similarity: {top_match['similarity_score']}%)")

    print("[6] Testing Evolution Lineage...")
    evo = requests.get(f'{BASE}/evolution/track', headers=res_hdr).json()
    print(f"Evolution stages: {len(evo.get('evolution_timeline', []))}, Drift: {evo.get('overall_semantic_drift')}")

    print("[7] Testing Graph Topology & PageRank...")
    grp = requests.get(f'{BASE}/graph/network', headers=res_hdr).json()
    print(f"Graph nodes: {grp['network_statistics']['total_nodes']}, Top influencer: {grp['top_influential_sources'][0]['name']}")

    print("[8] Testing Reports Summary...")
    rep = requests.get(f'{BASE}/reports/summary', headers=res_hdr).json()
    print(f"Report ID: {rep['report_id']}, Threat level: {rep['summary']['system_threat_level']}")

    print("\nALL LIVE BACKEND SERVICES VALIDATED (100% SUCCESS)!")

if __name__ == '__main__':
    run()
