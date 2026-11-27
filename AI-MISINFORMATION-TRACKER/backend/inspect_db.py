import sys
import os

sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from database.mongodb import (
    users_collection,
    claims_collection,
    posts_collection,
    clusters_collection,
    sources_collection,
    reports_collection,
    db
)

def inspect():
    print("=" * 70)
    print("      AI MISINFORMATION TRACKER - DATABASE INSPECTOR (MONGODB)       ")
    print("=" * 70)
    print(f"Database Name: {db.name}")
    print(f"Connection   : mongodb://localhost:27017/{db.name}\n")

    collections = [
        ("Users", users_collection),
        ("Claims (Ingested News)", claims_collection),
        ("Social Posts", posts_collection),
        ("HDBSCAN Clusters", clusters_collection),
        ("Tracked Sources / Channels", sources_collection),
        ("Generated Reports", reports_collection)
    ]

    print(f"{'Collection Name':<32} | {'Document Count':<15}")
    print("-" * 50)
    for name, col in collections:
        count = col.count_documents({})
        print(f"{name:<32} | {count:<15}")

    # Show Users
    print("\n" + "=" * 70)
    print("1. REGISTERED USERS (users)")
    print("-" * 70)
    for u in users_collection.find({}, {"_id": 0, "password_hash": 0}):
        print(f" - Username: {u.get('username'):<15} Role: {u.get('role'):<10} Email: {u.get('email')}")

    # Show Sample Claims
    print("\n" + "=" * 70)
    print("2. SAMPLE INDEXED CLAIMS (claims)")
    print("-" * 70)
    claims = list(claims_collection.find({}, {"_id": 0}).limit(5))
    for i, c in enumerate(claims, 1):
        label_str = str(c.get('label', 'unknown')).upper()
        print(f" [{i}] [{c.get('claim_id')}] (Label: {label_str}, Credibility: {c.get('credibility_score')}%)")
        print(f"     Title   : {c.get('claim_text')}")
        print(f"     Origin  : {c.get('dataset_origin')} | Platform: {c.get('platform')} | Source: {c.get('source')}\n")

    # Show Clusters
    print("=" * 70)
    print("3. NARRATIVE CLUSTERS (clusters)")
    print("-" * 70)
    clusters = list(clusters_collection.find({}, {"_id": 0}).limit(5))
    if clusters:
        for cl in clusters:
            print(f" - Cluster: {cl.get('cluster_id')} | Size: {cl.get('size')} claims | Name: {cl.get('cluster_name')}")
    else:
        print(" (No clusters formed yet. Trigger clustering via Admin Dashboard or API)")

    # Show Sources
    print("\n" + "=" * 70)
    print("4. TRACKED SOURCES / CHANNELS (sources)")
    print("-" * 70)
    for s in sources_collection.find({}, {"_id": 0}).limit(6):
        print(f" - Source: {s.get('name'):<30} Platform: {s.get('platform'):<20} Risk: {s.get('risk_rating')}")

    # Show Neo4j Status
    print("\n" + "=" * 70)
    print("5. NEO4J GRAPH DATABASE CONNECTIVITY")
    print("-" * 70)
    from database.neo4j_db import test_neo4j, get_credentials
    uri, user, _ = get_credentials()
    print(f" - Configured URI : {uri}")
    print(f" - Username       : {user}")
    is_connected = test_neo4j()
    print(f" - Status         : {'ONLINE (Connected)' if is_connected else 'OFFLINE / AUTH PENDING'}")
    if not is_connected:
        print("   -> Note: If Neo4j Desktop is running, update NEO4J_PASSWORD in backend/.env to match.")

    print("\n" + "=" * 70)
    print("Database inspection complete.")
    print("=" * 70)

if __name__ == "__main__":
    inspect()
