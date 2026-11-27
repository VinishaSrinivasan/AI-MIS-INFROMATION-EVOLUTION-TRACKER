"""
sync_neo4j.py - Automatic MongoDB to Neo4j Knowledge Graph Synchronizer
Synchronizes claims, sources, platforms, and clusters from MongoDB into Neo4j.
"""

import sys
import os

sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from database.mongodb import (
    claims_collection,
    sources_collection,
    clusters_collection,
    users_collection
)
from database.neo4j_db import get_driver, test_neo4j, get_credentials, sync_influence_network_to_neo4j


def sync_data():
    print("=" * 70)
    print("    AI MISINFORMATION TRACKER - NEO4J KNOWLEDGE GRAPH SYNC")
    print("=" * 70)

    uri, user, _ = get_credentials()
    print(f"Connecting to Neo4j at: {uri} (User: {user})...")

    if not test_neo4j():
        print("\n[!] Error: Unable to connect to Neo4j.")
        print("Please ensure:")
        print(" 1. Neo4j Desktop or Neo4j Service is started (DBMS running).")
        print(" 2. Bolt port 7687 is open.")
        print(" 3. NEO4J_PASSWORD in backend/.env matches your active DBMS password.")
        return False

    driver = get_driver()

    with driver.session() as session:
        print("\n[1/5] Creating Constraints and Indexes...")
        # Create unique constraints
        constraints = [
            "CREATE CONSTRAINT claim_id_unique IF NOT EXISTS FOR (c:Claim) REQUIRE c.claim_id IS UNIQUE",
            "CREATE CONSTRAINT source_name_unique IF NOT EXISTS FOR (s:Source) REQUIRE s.name IS UNIQUE",
            "CREATE CONSTRAINT platform_name_unique IF NOT EXISTS FOR (p:Platform) REQUIRE p.name IS UNIQUE",
            "CREATE CONSTRAINT cluster_id_unique IF NOT EXISTS FOR (cl:Cluster) REQUIRE cl.cluster_id IS UNIQUE",
            "CREATE CONSTRAINT user_name_unique IF NOT EXISTS FOR (u:User) REQUIRE u.username IS UNIQUE",
        ]
        for query in constraints:
            try:
                session.run(query)
            except Exception as e:
                # Fallback for older Neo4j versions without IF NOT EXISTS
                pass

        print("[2/5] Ingesting Registered Researchers & Users...")
        users = list(users_collection.find({}, {"_id": 0, "password_hash": 0}))
        for u in users:
            session.run("""
                MERGE (user:User {username: $username})
                SET user.role = $role, user.email = $email
            """, username=u.get("username"), role=u.get("role", "user"), email=u.get("email", ""))

        print(f"      Synced {len(users)} users.")

        print("[3/5] Ingesting Tracked Sources & Propagation Channels...")
        sources = list(sources_collection.find({}, {"_id": 0}))
        for s in sources:
            src_name = s.get("name", "Unknown Source")
            platform_name = s.get("platform", "Social Media")
            risk = s.get("risk_rating", "Moderate")

            session.run("""
                MERGE (src:Source {name: $name})
                SET src.risk_rating = $risk_rating
                MERGE (plt:Platform {name: $platform})
                MERGE (src)-[:ACTIVE_ON]->(plt)
            """, name=src_name, risk_rating=risk, platform=platform_name)

        print(f"      Synced {len(sources)} sources.")

        print("[4/5] Ingesting Claims, Evolution Vectors & Platform Associations...")
        claims = list(claims_collection.find({}, {"_id": 0}))
        for c in claims:
            cid = c.get("claim_id")
            if not cid:
                continue
            text = c.get("claim_text", "")
            label = c.get("label", "unknown")
            credibility = c.get("credibility_score", 50)
            origin = c.get("dataset_origin", "General")
            timestamp = str(c.get("timestamp", "2021-01-01"))[:10]
            source_name = c.get("source", "Unverified Source")
            platform_name = c.get("platform", "Social Media")
            cluster_id = c.get("cluster_id")

            # Merge Claim node
            session.run("""
                MERGE (claim:Claim {claim_id: $cid})
                SET claim.claim_text = $text,
                    claim.label = $label,
                    claim.credibility_score = $credibility,
                    claim.dataset_origin = $origin,
                    claim.timestamp = $timestamp

                MERGE (src:Source {name: $source_name})
                MERGE (plt:Platform {name: $platform_name})

                MERGE (src)-[:SPREADS {credibility: $credibility}]->(claim)
                MERGE (claim)-[:HOSTED_ON]->(plt)
            """, cid=cid, text=text, label=label, credibility=credibility,
                 origin=origin, timestamp=timestamp, source_name=source_name,
                 platform_name=platform_name)

            if cluster_id:
                session.run("""
                    MERGE (claim:Claim {claim_id: $cid})
                    MERGE (cl:Cluster {cluster_id: $cluster_id})
                    MERGE (claim)-[:BELONGS_TO]->(cl)
                """, cid=cid, cluster_id=cluster_id)

        print(f"      Synced {len(claims)} claims with propagation relationships.")

        print("[5/5] Generating Narrative Mutation & Evolution Chains...")
        # Create mutation links between claims in the same narrative cluster
        clusters = list(clusters_collection.find({}, {"_id": 0}))
        cluster_ids = set([c.get("cluster_id") for c in claims if c.get("cluster_id") and c.get("cluster_id") != "CLUSTER_NOISE"])

        mutations_count = 0
        for cid in cluster_ids:
            cl_claims = [c for c in claims if c.get("cluster_id") == cid]
            if len(cl_claims) > 1:
                # Link sequential mutations
                for i in range(len(cl_claims) - 1):
                    c1_id = cl_claims[i].get("claim_id")
                    c2_id = cl_claims[i+1].get("claim_id")
                    session.run("""
                        MATCH (c1:Claim {claim_id: $c1_id})
                        MATCH (c2:Claim {claim_id: $c2_id})
                        MERGE (c1)-[r:MUTATED_TO]->(c2)
                        SET r.semantic_drift = 15.5,
                            r.relationship_type = 'variant'
                    """, c1_id=c1_id, c2_id=c2_id)
                    mutations_count += 1

        print(f"      Created {mutations_count} cross-claim mutation lineage links.")

        print("[6/6] Generating Multi-Tier Influence Analysis Propagation Network...")
        # Populate Figure 9.6 Influence Analysis topology
        sync_influence_network_to_neo4j(
            claim_id="FR_FAKE_002",
            claim_text="Scientists confirm 5G towers emit radiation that alters human DNA",
            source="Unverified Wire",
            platform="Twitter / X",
            credibility=15.0
        )
        print("      Synchronized super-spreader accounts, publishers, and amplification graph.")

        # Summary statistics
        res = session.run("""
            MATCH (n)
            RETURN count(n) AS total_nodes
        """).single()
        total_nodes = res["total_nodes"] if res else 0

        res_edges = session.run("""
            MATCH ()-[r]->()
            RETURN count(r) AS total_edges
        """).single()
        total_edges = res_edges["total_edges"] if res_edges else 0

        print("\n" + "=" * 70)
        print("  NEO4J GRAPH SYNCHRONIZATION COMPLETE!")
        print(f"  Total Graph Nodes        : {total_nodes}")
        print(f"  Total Graph Relationships: {total_edges}")
        print("=" * 70)
        print("\nYou can now open Neo4j Browser at: http://localhost:7474")
        print("and explore your graph with: MATCH (n) RETURN n LIMIT 50\n")

    driver.close()
    return True


if __name__ == "__main__":
    sync_data()
