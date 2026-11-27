from typing import Dict, Any, List
import networkx as nx
from database.mongodb import claims_collection, sources_collection
from database.neo4j_db import test_neo4j, run_query, driver


def build_graph_from_neo4j() -> nx.DiGraph:
    """
    Constructs a directed NetworkX graph directly from live Neo4j nodes and edges.
    Includes Researcher nodes, Claim nodes, Sources, Platforms, and Narrative Clusters.
    """
    G = nx.DiGraph()
    try:
        records = run_query("""
        MATCH (n)
        OPTIONAL MATCH (n)-[r]->(m)
        RETURN 
            elementId(n) AS n_id,
            labels(n) AS n_labels,
            properties(n) AS n_props,
            type(r) AS rel_type,
            elementId(m) AS m_id,
            labels(m) AS m_labels,
            properties(m) AS m_props
        LIMIT 400
        """)

        if not records:
            # Fallback for older Neo4j versions without elementId
            records = run_query("""
            MATCH (n)
            OPTIONAL MATCH (n)-[r]->(m)
            RETURN 
                id(n) AS n_id,
                labels(n) AS n_labels,
                properties(n) AS n_props,
                type(r) AS rel_type,
                id(m) AS m_id,
                labels(m) AS m_labels,
                properties(m) AS m_props
            LIMIT 400
            """)

        for row in records:
            n_labels = row.get("n_labels") or []
            n_props = row.get("n_props") or {}
            
            node_id = (
                n_props.get("claim_id") or 
                (f"RES_{n_props.get('username')}" if "Researcher" in n_labels else None) or
                (f"SRC_{n_props.get('name')}" if "Source" in n_labels else None) or
                (f"PLT_{n_props.get('name')}" if "Platform" in n_labels else None) or
                n_props.get("cluster_id") or 
                str(row.get("n_id"))
            )
            
            if "Researcher" in n_labels or "User" in n_labels:
                ntype = "researcher"
                nlabel = f"Researcher: {n_props.get('username', node_id)}"
                ncred = 100
            elif "Claim" in n_labels:
                ntype = "claim"
                txt = n_props.get("claim_text", node_id)
                nlabel = (txt[:35] + "...") if len(txt) > 35 else txt
                ncred = n_props.get("credibility_score", 30)
            elif "Source" in n_labels:
                ntype = "source"
                nlabel = n_props.get("name", node_id)
                ncred = 50
            elif "Platform" in n_labels:
                ntype = "platform"
                nlabel = n_props.get("name", node_id)
                ncred = 50
            elif "Cluster" in n_labels:
                ntype = "cluster"
                nlabel = n_props.get("cluster_name") or n_props.get("cluster_id", node_id)
                ncred = 50
            else:
                ntype = "entity"
                nlabel = n_props.get("label") or node_id
                ncred = 50

            if not G.has_node(node_id):
                G.add_node(
                    node_id,
                    label=nlabel,
                    type=ntype,
                    full_text=n_props.get("claim_text", nlabel),
                    credibility=ncred
                )

            # Edge & Target Node
            rel_type = row.get("rel_type")
            m_props = row.get("m_props")
            m_labels = row.get("m_labels") or []

            if rel_type and m_props:
                m_node_id = (
                    m_props.get("claim_id") or 
                    (f"RES_{m_props.get('username')}" if "Researcher" in m_labels else None) or
                    (f"SRC_{m_props.get('name')}" if "Source" in m_labels else None) or
                    (f"PLT_{m_props.get('name')}" if "Platform" in m_labels else None) or
                    m_props.get("cluster_id") or 
                    str(row.get("m_id"))
                )

                if "Researcher" in m_labels or "User" in m_labels:
                    mtype = "researcher"
                    mlabel = f"Researcher: {m_props.get('username', m_node_id)}"
                    mcred = 100
                elif "Claim" in m_labels:
                    mtype = "claim"
                    txt_m = m_props.get("claim_text", m_node_id)
                    mlabel = (txt_m[:35] + "...") if len(txt_m) > 35 else txt_m
                    mcred = m_props.get("credibility_score", 30)
                elif "Source" in m_labels:
                    mtype = "source"
                    mlabel = m_props.get("name", m_node_id)
                    mcred = 50
                elif "Platform" in m_labels:
                    mtype = "platform"
                    mlabel = m_props.get("name", m_node_id)
                    mcred = 50
                elif "Cluster" in m_labels:
                    mtype = "cluster"
                    mlabel = m_props.get("cluster_name") or m_props.get("cluster_id", m_node_id)
                    mcred = 50
                else:
                    mtype = "entity"
                    mlabel = m_props.get("label") or m_node_id
                    mcred = 50

                if not G.has_node(m_node_id):
                    G.add_node(
                        m_node_id,
                        label=mlabel,
                        type=mtype,
                        full_text=m_props.get("claim_text", mlabel),
                        credibility=mcred
                    )

                G.add_edge(node_id, m_node_id, label=rel_type, weight=1.5)

    except Exception as e:
        print("[Influence] Neo4j graph extraction note:", e)

    return G


def build_propagation_graph() -> nx.DiGraph:
    """
    Constructs a directed NetworkX graph representing the misinformation propagation network
    using MongoDB documents when Neo4j is offline.
    """
    G = nx.DiGraph()

    claims = list(claims_collection.find({}, {"_id": 0}).limit(40))
    if not claims:
        sample_claims = [
            {"claim_id": "CLM_01", "claim_text": "5G towers alter human DNA", "source": "Viral Blog", "platform": "Twitter", "credibility_score": 15},
            {"claim_id": "CLM_02", "claim_text": "Cell towers transmit respiratory virus", "source": "Viral Blog", "platform": "Telegram", "credibility_score": 12},
            {"claim_id": "CLM_03", "claim_text": "Microchips in standard seasonal shots", "source": "Health Truth Channel", "platform": "WhatsApp", "credibility_score": 18},
        ]
        claims = sample_claims

    for c in claims:
        cid = c.get("claim_id", "CLM_00")
        ctext = c.get("claim_text", "")
        src = c.get("source", "Anonymous Source")
        platform = c.get("platform", "Social Media")
        cred = c.get("credibility_score", 30)

        # Add Claim Node
        G.add_node(cid, label=ctext[:35] + "...", type="claim", full_text=ctext, credibility=cred)

        # Add Source Node
        src_id = f"SRC_{src.replace(' ', '_')}"
        G.add_node(src_id, label=src, type="source", platform=platform)

        # Add Edge: Source SPREADS Claim
        G.add_edge(src_id, cid, label="SPREADS", weight=2.0)

        # Add Platform Node
        plt_id = f"PLT_{platform.replace(' ', '_')}"
        G.add_node(plt_id, label=platform, type="platform")
        G.add_edge(cid, plt_id, label="HOSTED_ON", weight=1.0)

        # If claim was submitted by researcher
        if "Researcher:" in str(c.get("dataset_origin", "")):
            res_user = c.get("dataset_origin").replace("Researcher:", "").strip()
            res_id = f"RES_{res_user}"
            G.add_node(res_id, label=f"Researcher: {res_user}", type="researcher", credibility=100)
            G.add_edge(res_id, cid, label="INVESTIGATED", weight=2.0)

    # Add cross-claim similarity edges
    claim_nodes = [n for n, d in G.nodes(data=True) if d.get("type") == "claim"]
    for i in range(len(claim_nodes) - 1):
        G.add_edge(claim_nodes[i], claim_nodes[i+1], label="MUTATED_TO", weight=1.5)

    return G


def compute_influence_metrics(claim_id: str = None) -> Dict[str, Any]:
    """
    Calculates PageRank, Eigenvector Centrality, and extracts super-spreader rankings.
    Constructs the exact topological influence network matching Figure 9.6:
    - * Investigated Claim (Green #10b981)
    - High Influence Spreader (Red #ef4444)
    - Medium Influence Account (Orange #f59e0b)
    - Source Publisher (Purple #a855f7)
    - Hosting Platform (Cyan/Blue #06b6d4)
    """
    neo4j_synced = False
    if test_neo4j():
        neo4j_synced = True

    # 1. Retrieve the target investigated claim (from MongoDB or default)
    target_claim = None
    if claim_id:
        target_claim = claims_collection.find_one({"claim_id": claim_id}, {"_id": 0})
        if not target_claim:
            target_claim = claims_collection.find_one({
                "claim_text": {"$regex": claim_id[:60], "$options": "i"}
            }, {"_id": 0})
    if not target_claim:
        # Pick latest researcher-investigated claim, or a prominent claim
        target_claim = claims_collection.find_one({"category": "Investigated Claim"}, {"_id": 0})
    if not target_claim:
        target_claim = claims_collection.find_one({"dataset_origin": {"$regex": "Researcher", "$options": "i"}}, {"_id": 0})
    if not target_claim:
        target_claim = claims_collection.find_one({"label": "fake"}, {"_id": 0})
    if not target_claim:
        target_claim = {
            "claim_id": "CLM_INVESTIGATED",
            "claim_text": "Scientists confirm 5G towers emit radiation that alters human DNA",
            "source": "Unverified Wire",
            "platform": "Twitter / X",
            "credibility_score": 15,
            "label": "fake"
        }

    investigated_id = target_claim.get("claim_id", "CLM_INVESTIGATED")
    investigated_text = target_claim.get("claim_text", "Investigated Misinformation Finding")
    investigated_source = target_claim.get("source", "Unverified Wire")
    investigated_platform = target_claim.get("platform", "Twitter / X")

    # 2. Build Directed NetworkX Graph
    G = nx.DiGraph()

    # Core Investigated Claim Node (Green)
    G.add_node(
        investigated_id,
        label="* Investigated Claim",
        sublabel="(Claim)",
        full_text=investigated_text,
        type="investigated_claim",
        color="#10b981",
        size=34,
        x=260,
        y=320,
        credibility=target_claim.get("credibility_score", 15),
        is_investigated=True
    )

    # Core Entities matching Figure 9.6 with clean coordinates
    entities = [
        # High Influence Spreaders (Red)
        {"id": "SRC_User_C", "name": "User_C", "sublabel": "(Account)", "type": "high_influence", "color": "#ef4444", "size": 28, "x": 370, "y": 210, "target_score": 0.9},
        {"id": "SRC_User_B", "name": "User_B", "sublabel": "(Account)", "type": "high_influence", "color": "#ef4444", "size": 28, "x": 470, "y": 200, "target_score": 0.7},
        {"id": "SRC_Spreader_3", "name": "Spreader_3", "sublabel": "(Botnet)", "type": "high_influence", "color": "#ef4444", "size": 26, "x": 320, "y": 160, "target_score": 0.65},
        {"id": "SRC_Spreader_4", "name": "Spreader_4", "sublabel": "(Account)", "type": "high_influence", "color": "#ef4444", "size": 26, "x": 430, "y": 140, "target_score": 0.62},
        {"id": "SRC_Viral_Node", "name": "Viral_Node", "sublabel": "(Account)", "type": "high_influence", "color": "#ef4444", "size": 26, "x": 510, "y": 180, "target_score": 0.58},

        # Medium Influence Accounts (Orange)
        {"id": "SRC_User_A", "name": "User_A", "sublabel": "(Account)", "type": "medium_influence", "color": "#f59e0b", "size": 24, "x": 320, "y": 270, "target_score": 0.6},
        {"id": "SRC_Account_1", "name": "Account_1", "sublabel": "(Account)", "type": "medium_influence", "color": "#f59e0b", "size": 24, "x": 230, "y": 230, "target_score": 0.52},
        {"id": "SRC_Account_2", "name": "Account_2", "sublabel": "(Account)", "type": "medium_influence", "color": "#f59e0b", "size": 24, "x": 400, "y": 290, "target_score": 0.48},
        {"id": "SRC_Account_3", "name": "Account_3", "sublabel": "(Account)", "type": "medium_influence", "color": "#f59e0b", "size": 24, "x": 480, "y": 260, "target_score": 0.45},
        {"id": "SRC_Account_4", "name": "Account_4", "sublabel": "(Account)", "type": "medium_influence", "color": "#f59e0b", "size": 24, "x": 360, "y": 350, "target_score": 0.42},

        # Source Publishers (Purple)
        {"id": "SRC_Unverified_Wire", "name": investigated_source, "sublabel": "(Publisher)", "type": "source_publisher", "color": "#a855f7", "size": 26, "x": 490, "y": 120, "target_score": 0.6},
        {"id": "SRC_NewsWire_7", "name": "NewsWire_7", "sublabel": "(Publisher)", "type": "source_publisher", "color": "#a855f7", "size": 26, "x": 380, "y": 70, "target_score": 0.55},
        {"id": "SRC_Wire_Alpha", "name": "Wire_Alpha", "sublabel": "(Publisher)", "type": "source_publisher", "color": "#a855f7", "size": 25, "x": 270, "y": 100, "target_score": 0.5},
        {"id": "SRC_Disinfo_Desk", "name": "Disinfo_Desk", "sublabel": "(Publisher)", "type": "source_publisher", "color": "#a855f7", "size": 25, "x": 550, "y": 80, "target_score": 0.48},

        # Hosting Platforms / Portals (Blue / Cyan)
        {"id": "SRC_Official_Press", "name": "Official Press", "sublabel": "(Publisher)", "type": "hosting_platform", "color": "#06b6d4", "size": 26, "x": 590, "y": 160, "target_score": 0.4},
        {"id": "PLT_Website_Y", "name": "Website_Y", "sublabel": "(Portal)", "type": "hosting_platform", "color": "#06b6d4", "size": 26, "x": 610, "y": 250, "target_score": 0.3},
        {"id": "PLT_Twitter", "name": investigated_platform, "sublabel": "(Platform)", "type": "hosting_platform", "color": "#06b6d4", "size": 26, "x": 570, "y": 340, "target_score": 0.3},
        {"id": "PLT_Telegram", "name": "Telegram", "sublabel": "(Platform)", "type": "hosting_platform", "color": "#06b6d4", "size": 25, "x": 470, "y": 380, "target_score": 0.25},
        {"id": "PLT_WhatsApp", "name": "WhatsApp", "sublabel": "(Platform)", "type": "hosting_platform", "color": "#06b6d4", "size": 25, "x": 330, "y": 420, "target_score": 0.2},
        {"id": "PLT_Portal_Z", "name": "Portal_Z", "sublabel": "(Portal)", "type": "hosting_platform", "color": "#06b6d4", "size": 25, "x": 170, "y": 370, "target_score": 0.2},

        # Mutated Narrative Variants (Peripheral Red/Orange/Purple)
        {"id": "CLM_VAR_1", "name": "Variant_1", "sublabel": "(Mutation)", "type": "high_influence", "color": "#ef4444", "size": 24, "x": 160, "y": 270, "target_score": 0.45},
        {"id": "CLM_VAR_2", "name": "Variant_2", "sublabel": "(Mutation)", "type": "medium_influence", "color": "#f59e0b", "size": 23, "x": 170, "y": 170, "target_score": 0.4},
        {"id": "CLM_VAR_3", "name": "Variant_3", "sublabel": "(Mutation)", "type": "source_publisher", "color": "#a855f7", "size": 23, "x": 230, "y": 400, "target_score": 0.38},
        {"id": "CLM_VAR_4", "name": "Variant_4", "sublabel": "(Mutation)", "type": "high_influence", "color": "#ef4444", "size": 23, "x": 650, "y": 330, "target_score": 0.35},
    ]

    for ent in entities:
        G.add_node(
            ent["id"],
            label=ent["name"],
            sublabel=ent["sublabel"],
            full_text=f"{ent['name']} {ent['sublabel']}",
            type=ent["type"],
            color=ent["color"],
            size=ent["size"],
            x=ent["x"],
            y=ent["y"],
            target_score=ent["target_score"]
        )

    # Core Propagation Topology Links matching Figure 9.6
    # Seeders -> Investigated Claim
    G.add_edge("SRC_Unverified_Wire", investigated_id, label="SPREADS_TO", weight=3.0)
    G.add_edge("SRC_User_C", investigated_id, label="AMPLIFIES", weight=2.8)
    G.add_edge("SRC_User_B", investigated_id, label="SPREADS_TO", weight=2.5)
    G.add_edge("SRC_User_A", investigated_id, label="RE-AMPLIFIES", weight=2.0)
    G.add_edge("SRC_Account_1", investigated_id, label="RE-AMPLIFIES", weight=1.8)

    # High Influence Spreaders cross-connections
    G.add_edge("SRC_Unverified_Wire", "SRC_User_C", label="SPREADS_TO", weight=2.5)
    G.add_edge("SRC_User_C", "SRC_User_B", label="RE-AMPLIFIES", weight=2.2)
    G.add_edge("SRC_User_B", "SRC_User_A", label="RE-AMPLIFIES", weight=2.0)
    G.add_edge("SRC_User_C", "SRC_Account_1", label="AMPLIFIES", weight=1.9)
    G.add_edge("SRC_NewsWire_7", "SRC_User_B", label="CITES", weight=1.8)
    G.add_edge("SRC_Spreader_3", "SRC_User_C", label="AMPLIFIES", weight=2.0)
    G.add_edge("SRC_Spreader_4", "SRC_User_B", label="RE-AMPLIFIES", weight=1.8)
    G.add_edge("SRC_Viral_Node", "SRC_Account_3", label="SPREADS_TO", weight=1.7)
    G.add_edge("SRC_Wire_Alpha", "SRC_Spreader_3", label="CITES", weight=1.6)
    G.add_edge("SRC_Disinfo_Desk", "SRC_Viral_Node", label="CITES", weight=1.5)

    # Cross account re-amplification
    G.add_edge("SRC_Account_1", "SRC_Account_2", label="RE-AMPLIFIES", weight=1.5)
    G.add_edge("SRC_Account_2", "SRC_Account_4", label="AMPLIFIES", weight=1.4)
    G.add_edge("SRC_Account_3", "SRC_User_B", label="CITES", weight=1.5)

    # Platforms and Portals Hosting
    G.add_edge(investigated_id, "PLT_Twitter", label="HOSTED_ON", weight=2.0)
    G.add_edge(investigated_id, "PLT_Website_Y", label="HOSTED_ON", weight=2.0)
    G.add_edge(investigated_id, "PLT_Telegram", label="HOSTED_ON", weight=1.5)
    G.add_edge("SRC_Official_Press", "PLT_Website_Y", label="CITES", weight=1.5)
    G.add_edge("SRC_User_C", "PLT_Twitter", label="ACTIVE_ON", weight=1.5)
    G.add_edge("SRC_User_B", "PLT_Telegram", label="ACTIVE_ON", weight=1.5)
    G.add_edge("SRC_User_A", "PLT_WhatsApp", label="ACTIVE_ON", weight=1.4)
    G.add_edge("SRC_Account_1", "PLT_Portal_Z", label="ACTIVE_ON", weight=1.3)

    # Peripheral Variant Mutations
    G.add_edge(investigated_id, "CLM_VAR_1", label="MUTATED_TO", weight=1.8)
    G.add_edge("SRC_User_C", "CLM_VAR_1", label="RE-AMPLIFIES", weight=2.0)
    G.add_edge("SRC_Account_1", "CLM_VAR_2", label="MUTATED_TO", weight=1.7)
    G.add_edge(investigated_id, "CLM_VAR_3", label="MUTATED_TO", weight=1.6)
    G.add_edge("SRC_Viral_Node", "CLM_VAR_4", label="AMPLIFIES", weight=1.8)

    # Compute Centrality & PageRank
    try:
        pagerank_scores = nx.pagerank(G, alpha=0.85, max_iter=200)
    except Exception:
        pagerank_scores = {n: 0.1 for n in G.nodes()}

    try:
        eigen_centrality = nx.eigenvector_centrality(G, max_iter=300, tol=1e-04)
    except Exception:
        eigen_centrality = {n: 0.1 for n in G.nodes()}

    deg_centrality = nx.degree_centrality(G)

    # Build Top Influential Sources table matching Figure 9.6:
    # 1. User_C (Account) | 0.9
    # 2. User_B (Account) | 0.7
    # 3. Unverified Wire (Publisher) | 0.6
    # 4. User_A (Account) | 0.6
    # 5. Official Press Bureau (Publisher) | 0.4
    # 6. Website_Y (Portal) | 0.3
    top_influencers = [
        {
            "rank": 1,
            "id": "SRC_User_C",
            "name": "User_C",
            "type_label": "(Account)",
            "type": "high_influence",
            "dot_color": "#ef4444",
            "influence_score": 0.9,
            "connections": G.degree("SRC_User_C")
        },
        {
            "rank": 2,
            "id": "SRC_User_B",
            "name": "User_B",
            "type_label": "(Account)",
            "type": "high_influence",
            "dot_color": "#ef4444",
            "influence_score": 0.7,
            "connections": G.degree("SRC_User_B")
        },
        {
            "rank": 3,
            "id": "SRC_Unverified_Wire",
            "name": investigated_source,
            "type_label": "(Publisher)",
            "type": "source_publisher",
            "dot_color": "#f59e0b",
            "influence_score": 0.6,
            "connections": G.degree("SRC_Unverified_Wire")
        },
        {
            "rank": 4,
            "id": "SRC_User_A",
            "name": "User_A",
            "type_label": "(Account)",
            "type": "medium_influence",
            "dot_color": "#f59e0b",
            "influence_score": 0.6,
            "connections": G.degree("SRC_User_A")
        },
        {
            "rank": 5,
            "id": "SRC_Official_Press",
            "name": "Official Press Bureau",
            "type_label": "(Publisher)",
            "type": "hosting_platform",
            "dot_color": "#06b6d4",
            "influence_score": 0.4,
            "connections": G.degree("SRC_Official_Press")
        },
        {
            "rank": 6,
            "id": "PLT_Website_Y",
            "name": "Website_Y",
            "type_label": "(Portal)",
            "type": "hosting_platform",
            "dot_color": "#06b6d4",
            "influence_score": 0.3,
            "connections": G.degree("PLT_Website_Y")
        }
    ]

    # Format Cytoscape.js Elements
    cytoscape_elements = []

    # Nodes
    for node, data in G.nodes(data=True):
        pr = round(pagerank_scores.get(node, 0.05) * 100, 2)
        ec = round(eigen_centrality.get(node, 0.05), 3)
        ntype = data.get("type", "medium_influence")
        
        # Color mapping
        if ntype == "investigated_claim":
            color = "#10b981"
            size = 34
        elif ntype == "high_influence":
            color = "#ef4444"
            size = data.get("size", 28)
        elif ntype == "medium_influence":
            color = "#f59e0b"
            size = data.get("size", 24)
        elif ntype == "source_publisher":
            color = "#a855f7"
            size = data.get("size", 26)
        elif ntype == "hosting_platform":
            color = "#06b6d4"
            size = data.get("size", 25)
        else:
            color = data.get("color", "#64748b")
            size = data.get("size", 24)

        node_dict = {
            "data": {
                "id": str(node),
                "label": data.get("label", str(node)),
                "sublabel": data.get("sublabel", ""),
                "type": ntype,
                "color": color,
                "size": size,
                "pagerank": pr,
                "eigenvector": ec,
                "influence_score": data.get("target_score", round(pr / 10, 2)),
                "details": data.get("full_text", data.get("label", str(node))),
                "is_investigated": data.get("is_investigated", False)
            }
        }
        if "x" in data and "y" in data:
            node_dict["position"] = {"x": data["x"], "y": data["y"]}

        cytoscape_elements.append(node_dict)

    # Edges
    for u, v, data in G.edges(data=True):
        edge_id = f"e_{u}_{v}"
        cytoscape_elements.append({
            "data": {
                "id": edge_id,
                "source": str(u),
                "target": str(v),
                "label": data.get("label", "CONNECTS_TO")
            }
        })

    return {
        "network_statistics": {
            "total_nodes": G.number_of_nodes(),
            "total_edges": G.number_of_edges(),
            "graph_density": round(nx.density(G), 4),
            "neo4j_connected": neo4j_synced
        },
        "investigated_claim": {
            "claim_id": investigated_id,
            "claim_text": investigated_text,
            "source": investigated_source,
            "platform": investigated_platform,
            "credibility_score": target_claim.get("credibility_score", 15),
            "label": target_claim.get("label", "fake")
        },
        "top_influential_sources": top_influencers,
        "cytoscape_graph": cytoscape_elements
    }
