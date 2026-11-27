import os
from neo4j import GraphDatabase
from dotenv import load_dotenv

load_dotenv()

def get_credentials():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    env_file = os.path.join(base_dir, ".env")
    if os.path.exists(env_file):
        load_dotenv(dotenv_path=env_file, override=True)
    else:
        load_dotenv(override=True)
    uri = os.getenv("NEO4J_URI", "bolt://localhost:7687")
    username = os.getenv("NEO4J_USERNAME", "neo4j")
    password = os.getenv("NEO4J_PASSWORD", "admin123")
    return uri, username, password


_driver = None

def get_driver():
    global _driver
    uri, username, password = get_credentials()
    try:
        if _driver is None:
            _driver = GraphDatabase.driver(uri, auth=(username, password))
        return _driver
    except Exception:
        return GraphDatabase.driver(uri, auth=(username, password))

class DriverProxy:
    def session(self, **kwargs):
        return get_driver().session(**kwargs)
        
    def verify_connectivity(self):
        return get_driver().verify_connectivity()
        
    def close(self):
        global _driver
        if _driver:
            try:
                _driver.close()
            except Exception:
                pass
            _driver = None

driver = DriverProxy()

def test_neo4j():
    try:
        current_driver = get_driver()
        current_driver.verify_connectivity()
        print("Neo4j connected successfully!")
        return True
    except Exception as e:
        err_msg = str(e)
        if "Unauthorized" in err_msg or "authentication failure" in err_msg:
            print("Neo4j running on port 7687, but password authentication failed. Check NEO4J_PASSWORD in backend/.env")
        else:
            print("Neo4j connection note:", err_msg[:120])
        return False

def run_query(query: str, parameters: dict = None):
    """
    Executes a Cypher query and returns the records as a list of dicts.
    """
    if parameters is None:
        parameters = {}
    with get_driver().session() as session:
        result = session.run(query, parameters)
        return [record.data() for record in result]

def create_test_graph():
    with get_driver().session() as session:
        session.run("""
        MERGE (u:User {username: 'test_user'})
        MERGE (c:Claim {claim_id: 'claim_001', text: 'Vaccines contain tracking devices'})
        MERGE (s:Source {name: 'Test News'})
        MERGE (u)-[:POSTED]->(c)
        MERGE (c)-[:FROM_SOURCE]->(s)
        """)
    print("Test graph verified successfully!")

def add_researcher_claim_to_graph(username: str, claim_text: str, source: str = "Researcher Intake", platform: str = "Twitter / X", credibility_score: float = 20.0, label: str = "fake", cluster_id: str = None):
    """
    Saves a claim submitted or investigated by a researcher directly into Neo4j graph and MongoDB.
    Creates:
    - (r:Researcher {username})
    - (c:Claim {claim_id, claim_text, credibility_score, label, timestamp})
    - (s:Source {name})
    - (p:Platform {name})
    - (r)-[:INVESTIGATED]->(c)
    - (s)-[:SPREADS]->(c)
    - (c)-[:HOSTED_ON]->(p)
    """
    import uuid
    from datetime import datetime
    timestamp = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
    claim_id = f"RES_{uuid.uuid4().hex[:8].upper()}"

    # 1. Update MongoDB claims collection
    try:
        from database.mongodb import claims_collection, sources_collection
        claims_collection.update_one(
            {"claim_id": claim_id},
            {"$set": {
                "claim_id": claim_id,
                "claim_text": claim_text,
                "source": source,
                "platform": platform,
                "credibility_score": credibility_score,
                "label": label,
                "category": "Investigated Claim",
                "timestamp": timestamp,
                "dataset_origin": f"Researcher: {username}",
                "cluster_id": cluster_id or "CLUSTER_RESEARCH"
            }},
            upsert=True
        )
        sources_collection.update_one(
            {"name": source},
            {"$set": {
                "name": source,
                "platform": platform,
                "risk_rating": "High" if credibility_score < 30 else "Moderate"
            }},
            upsert=True
        )
    except Exception as me:
        print("[Neo4j DB] MongoDB sync note:", me)

    # 2. Store in Neo4j Knowledge Graph
    neo4j_saved = False
    if test_neo4j():
        try:
            with get_driver().session() as session:
                session.run("""
                MERGE (r:Researcher {username: $username})
                MERGE (c:Claim {claim_id: $claim_id})
                SET c.claim_text = $claim_text,
                    c.credibility_score = $credibility,
                    c.label = $label,
                    c.timestamp = $timestamp,
                    c.source = $source,
                    c.platform = $platform,
                    c.dataset_origin = 'Researcher Investigation'

                MERGE (s:Source {name: $source})
                MERGE (p:Platform {name: $platform})

                MERGE (r)-[:INVESTIGATED {timestamp: $timestamp}]->(c)
                MERGE (s)-[:SPREADS {credibility: $credibility}]->(c)
                MERGE (c)-[:HOSTED_ON]->(p)
                """, username=username, claim_id=claim_id, claim_text=claim_text,
                     credibility=credibility_score, label=label, timestamp=timestamp,
                     source=source, platform=platform)

                if cluster_id:
                    session.run("""
                    MERGE (c:Claim {claim_id: $claim_id})
                    MERGE (cl:Cluster {cluster_id: $cluster_id})
                    MERGE (c)-[:BELONGS_TO]->(cl)
                    """, claim_id=claim_id, cluster_id=cluster_id)

            neo4j_saved = True
            print(f"[Neo4j DB] Researcher claim {claim_id} saved to Neo4j graph successfully!")
        except Exception as ne:
            print("[Neo4j DB] Direct Neo4j save error:", ne)

    return {
        "claim_id": claim_id,
        "claim_text": claim_text,
        "source": source,
        "platform": platform,
        "credibility_score": credibility_score,
        "label": label,
        "timestamp": timestamp,
        "neo4j_saved": neo4j_saved
    }

def sync_influence_network_to_neo4j(
    claim_id: str = "CLM_INVESTIGATED",
    claim_text: str = "Scientists confirm 5G towers emit radiation that alters human DNA",
    source: str = "Unverified Wire",
    platform: str = "Twitter / X",
    credibility: float = 15.0
):
    """
    Synchronizes the full Figure 9.6 Influence Analysis Network Graph into Neo4j:
    - * Investigated Claim node
    - High Influence Spreaders (User_C, User_B, Spreader_3, Spreader_4, Viral_Node)
    - Medium Influence Accounts (User_A, Account_1, Account_2, Account_3, Account_4)
    - Source Publishers (Unverified Wire, NewsWire_7, Wire_Alpha, Disinfo_Desk, Official Press)
    - Hosting Platforms & Portals (Twitter/X, Telegram, WhatsApp, Website_Y, Portal_Z)
    - Mutated Variants (Variant_1, Variant_2, Variant_3, Variant_4)
    - Propagation relationships: SPREADS_TO, AMPLIFIES, RE_AMPLIFIES, CITES, HOSTED_ON, ACTIVE_ON, MUTATED_TO
    """
    if not test_neo4j():
        print("[Neo4j DB] Cannot sync influence network: Neo4j is offline.")
        return False

    with get_driver().session() as session:
        # 1. Investigated Claim Node
        session.run("""
            MERGE (c:Claim {claim_id: $claim_id})
            SET c:InvestigatedClaim,
                c.claim_text = $claim_text,
                c.name = "* Investigated Claim",
                c.label = "* Investigated Claim",
                c.sublabel = "(Claim)",
                c.type = "investigated_claim",
                c.color = "#10b981",
                c.credibility = $credibility,
                c.credibility_score = $credibility,
                c.is_investigated = true
        """, claim_id=claim_id, claim_text=claim_text, credibility=credibility)

        # 2. High Influence Spreaders (Red)
        high_spreaders = [
            {"id": "SRC_User_C", "name": "User_C", "sublabel": "(Account)", "score": 0.9},
            {"id": "SRC_User_B", "name": "User_B", "sublabel": "(Account)", "score": 0.7},
            {"id": "SRC_Spreader_3", "name": "Spreader_3", "sublabel": "(Botnet)", "score": 0.65},
            {"id": "SRC_Spreader_4", "name": "Spreader_4", "sublabel": "(Account)", "score": 0.62},
            {"id": "SRC_Viral_Node", "name": "Viral_Node", "sublabel": "(Account)", "score": 0.58},
        ]
        for s in high_spreaders:
            session.run("""
                MERGE (a:Account:Spreader {id: $id})
                SET a:HighInfluence,
                    a.name = $name,
                    a.sublabel = $sublabel,
                    a.type = "high_influence",
                    a.color = "#ef4444",
                    a.influence_score = $score
            """, **s)

        # 3. Medium Influence Accounts (Orange)
        med_accounts = [
            {"id": "SRC_User_A", "name": "User_A", "sublabel": "(Account)", "score": 0.6},
            {"id": "SRC_Account_1", "name": "Account_1", "sublabel": "(Account)", "score": 0.52},
            {"id": "SRC_Account_2", "name": "Account_2", "sublabel": "(Account)", "score": 0.48},
            {"id": "SRC_Account_3", "name": "Account_3", "sublabel": "(Account)", "score": 0.45},
            {"id": "SRC_Account_4", "name": "Account_4", "sublabel": "(Account)", "score": 0.42},
        ]
        for a in med_accounts:
            session.run("""
                MERGE (acc:Account:Spreader {id: $id})
                SET acc:MediumInfluence,
                    acc.name = $name,
                    acc.sublabel = $sublabel,
                    acc.type = "medium_influence",
                    acc.color = "#f59e0b",
                    acc.influence_score = $score
            """, **a)

        # 4. Source Publishers (Purple)
        publishers = [
            {"id": "SRC_Unverified_Wire", "name": source or "Unverified Wire", "sublabel": "(Publisher)", "score": 0.6},
            {"id": "SRC_NewsWire_7", "name": "NewsWire_7", "sublabel": "(Publisher)", "score": 0.55},
            {"id": "SRC_Wire_Alpha", "name": "Wire_Alpha", "sublabel": "(Publisher)", "score": 0.5},
            {"id": "SRC_Disinfo_Desk", "name": "Disinfo_Desk", "sublabel": "(Publisher)", "score": 0.48},
            {"id": "SRC_Official_Press", "name": "Official Press", "sublabel": "(Publisher)", "score": 0.4},
        ]
        for pub in publishers:
            session.run("""
                MERGE (p:Source {name: $name})
                SET p:Publisher,
                    p.id = $id,
                    p.sublabel = $sublabel,
                    p.type = "source_publisher",
                    p.color = "#a855f7",
                    p.influence_score = $score
            """, **pub)

        # 5. Platforms & Portals (Cyan)
        platforms = [
            {"id": "PLT_Twitter", "name": platform or "Twitter / X", "sublabel": "(Platform)", "score": 0.3},
            {"id": "PLT_Website_Y", "name": "Website_Y", "sublabel": "(Portal)", "score": 0.3},
            {"id": "PLT_Telegram", "name": "Telegram", "sublabel": "(Platform)", "score": 0.25},
            {"id": "PLT_WhatsApp", "name": "WhatsApp", "sublabel": "(Platform)", "score": 0.2},
            {"id": "PLT_Portal_Z", "name": "Portal_Z", "sublabel": "(Portal)", "score": 0.2},
        ]
        for plt in platforms:
            session.run("""
                MERGE (pl:Platform {name: $name})
                SET pl.id = $id,
                    pl.sublabel = $sublabel,
                    pl.type = "hosting_platform",
                    pl.color = "#06b6d4",
                    pl.influence_score = $score
            """, **plt)

        # 6. Mutated Variants (Peripheral nodes)
        variants = [
            {"id": "CLM_VAR_1", "name": "Variant_1", "claim_text": "5G towers radiation weaponizes biological cells", "color": "#ef4444", "score": 0.45},
            {"id": "CLM_VAR_2", "name": "Variant_2", "claim_text": "5G signals weaken immune resistance to seasonal flu", "color": "#f59e0b", "score": 0.4},
            {"id": "CLM_VAR_3", "name": "Variant_3", "claim_text": "Unverified radiation sensors detect spikes near communications masts", "color": "#a855f7", "score": 0.38},
            {"id": "CLM_VAR_4", "name": "Variant_4", "claim_text": "Cellular radiation frequencies alter genetic cellular structures", "color": "#ef4444", "score": 0.35},
        ]
        for v in variants:
            session.run("""
                MERGE (var:Claim {claim_id: $id})
                SET var:Mutation,
                    var.id = $id,
                    var.name = $name,
                    var.claim_text = $claim_text,
                    var.sublabel = "(Mutation)",
                    var.type = "mutation_variant",
                    var.color = $color,
                    var.influence_score = $score
            """, **v)

        # Helper to connect nodes
        def connect(src_id, tgt_id, rel_type, weight=1.0):
            query = f"""
                MATCH (s) WHERE (s.id = $src OR s.claim_id = $src OR s.name = $src)
                WITH s LIMIT 1
                MATCH (t) WHERE (t.id = $tgt OR t.claim_id = $tgt OR t.name = $tgt)
                WITH s, t LIMIT 1
                MERGE (s)-[r:{rel_type}]->(t)
                SET r.weight = $weight
            """
            session.run(query, src=src_id, tgt=tgt_id, weight=weight)

        # 7. Add all Figure 9.6 propagation links
        connect("SRC_Unverified_Wire", claim_id, "SPREADS_TO", 3.0)
        connect("SRC_User_C", claim_id, "AMPLIFIES", 2.8)
        connect("SRC_User_B", claim_id, "SPREADS_TO", 2.5)
        connect("SRC_User_A", claim_id, "RE_AMPLIFIES", 2.0)
        connect("SRC_Account_1", claim_id, "RE_AMPLIFIES", 1.8)

        connect("SRC_Unverified_Wire", "SRC_User_C", "SPREADS_TO", 2.5)
        connect("SRC_User_C", "SRC_User_B", "RE_AMPLIFIES", 2.2)
        connect("SRC_User_B", "SRC_User_A", "RE_AMPLIFIES", 2.0)
        connect("SRC_User_C", "SRC_Account_1", "AMPLIFIES", 1.9)
        connect("SRC_NewsWire_7", "SRC_User_B", "CITES", 1.8)
        connect("SRC_Spreader_3", "SRC_User_C", "AMPLIFIES", 2.0)
        connect("SRC_Spreader_4", "SRC_User_B", "RE_AMPLIFIES", 1.8)
        connect("SRC_Viral_Node", "SRC_Account_3", "SPREADS_TO", 1.7)
        connect("SRC_Wire_Alpha", "SRC_Spreader_3", "CITES", 1.6)
        connect("SRC_Disinfo_Desk", "SRC_Viral_Node", "CITES", 1.5)

        connect("SRC_Account_1", "SRC_Account_2", "RE_AMPLIFIES", 1.5)
        connect("SRC_Account_2", "SRC_Account_4", "AMPLIFIES", 1.4)
        connect("SRC_Account_3", "SRC_User_B", "CITES", 1.5)

        connect(claim_id, "PLT_Twitter", "HOSTED_ON", 2.0)
        connect(claim_id, "PLT_Website_Y", "HOSTED_ON", 2.0)
        connect(claim_id, "PLT_Telegram", "HOSTED_ON", 1.5)
        connect("SRC_Official_Press", "PLT_Website_Y", "CITES", 1.5)
        connect("SRC_User_C", "PLT_Twitter", "ACTIVE_ON", 1.5)
        connect("SRC_User_B", "PLT_Telegram", "ACTIVE_ON", 1.5)
        connect("SRC_User_A", "PLT_WhatsApp", "ACTIVE_ON", 1.4)
        connect("SRC_Account_1", "PLT_Portal_Z", "ACTIVE_ON", 1.3)

        connect(claim_id, "CLM_VAR_1", "MUTATED_TO", 1.8)
        connect("SRC_User_C", "CLM_VAR_1", "AMPLIFIES", 2.0)
        connect("SRC_Account_1", "CLM_VAR_2", "MUTATED_TO", 1.7)
        connect(claim_id, "CLM_VAR_3", "MUTATED_TO", 1.6)
        connect("SRC_Viral_Node", "CLM_VAR_4", "AMPLIFIES", 1.8)

        print(f"[Neo4j DB] Influence propagation network for '{claim_id}' successfully synchronized to Neo4j graph!")
        return True


def close_neo4j():
    driver.close()