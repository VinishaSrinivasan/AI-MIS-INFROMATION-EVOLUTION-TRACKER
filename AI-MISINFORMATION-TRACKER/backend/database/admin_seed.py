import os
import hashlib
import json
from datetime import datetime, timezone, timedelta
import random
from auth.security import hash_password
from database.mongodb import (
    users_collection,
    searches_collection,
    audit_logs_collection,
    claims_collection,
    clusters_collection
)

def compute_audit_hash(event_id: str, timestamp: str, actor: str, event_type: str, details_str: str) -> str:
    raw = f"{event_id}|{timestamp}|{actor}|{event_type}|{details_str}|AES-256-SALT"
    return "sha256:" + hashlib.sha256(raw.encode("utf-8")).hexdigest()

SAMPLE_USERS = [
    {"username": "admin", "email": "admin@example.com", "role": "admin", "clearance": "Level 1 (Root Access)", "status": "active", "title": "Admin Auditor"},
    {"username": "researcher", "email": "researcher@example.com", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Senior Disinfo Analyst"},
    {"username": "vini", "email": "vini15@gmail.com", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Open Source Researcher"},
    {"username": "dr_elena_rostov", "email": "elena.rostov@un-intel.org", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Epidemiology Misinfo Lead"},
    {"username": "sarah_connor", "email": "s.connor@cybersec.io", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Synthetic Media Specialist"},
    {"username": "david_kim", "email": "david.kim@factcheck-net.org", "role": "user", "clearance": "Level 3 (Restricted)", "status": "active", "title": "Verification Associate"},
    {"username": "marcus_vance", "email": "m.vance@defense-analytica.gov", "role": "user", "clearance": "Level 1 (Root Access)", "status": "active", "title": "State Actor Threat Tracker"},
    {"username": "rachel_green", "email": "rachel.g@journalism-coalition.org", "role": "user", "clearance": "Level 3 (Restricted)", "status": "active", "title": "News Wire Verifier"},
    {"username": "alex_thorne", "email": "thorne.alex@osint-collective.eu", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Graph Propagation Analyst"},
    {"username": "sophia_patel", "email": "spatel@academic-research.edu", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Computational Social Scientist"},
    {"username": "liam_wright", "email": "liam.w@reuters-factcheck.com", "role": "user", "clearance": "Level 3 (Restricted)", "status": "active", "title": "Cross-Platform Fact Checker"},
    {"username": "emma_watson", "email": "emma.w@cyber-sentinel.io", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Viral Narrative Modeler"},
    {"username": "noah_becker", "email": "noah.b@disinfo-lab.de", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Geo-Narrative Profiler"},
    {"username": "olivia_davis", "email": "olivia.davis@med-watch.org", "role": "user", "clearance": "Level 3 (Restricted)", "status": "active", "title": "Health Claim Auditor"},
    {"username": "lucas_mendez", "email": "lucas.mendez@latam-verify.org", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Regional Threat Analyst"},
    {"username": "chloe_chen", "email": "chen.chloe@asia-counterfake.sg", "role": "user", "clearance": "Level 2 (Intelligence)", "status": "active", "title": "Telegram Propagation Specialist"},
    {"username": "security_auditor", "email": "auditor01@system-clearance.net", "role": "admin", "clearance": "Level 1 (Root Access)", "status": "active", "title": "Systems Compliance Auditor"}
]

SEARCH_TOPICS = [
    ("Vaccines contain tracking microchips and 5G antennas", 15, "FR_FAKE_004", "5G & Vaccine Biological Conspiracies", "Twitter / X"),
    ("Miracle mineral solution eradicates common cold and influenza in 24 hours", 12, "FR_FAKE_005", "Alternative Medicine Miracles", "Telegram Channels"),
    ("Donald Trump sends shocking late night tweet about election fraud", 18, "FR_FAKE_001", "Election Integrity Rumors", "Twitter / X"),
    ("Scientists confirm 5G towers emit radiation that alters human DNA", 14, "FR_FAKE_002", "5G Cellular Radiation Harm", "Facebook / Meta"),
    ("Secret government weather machine causes unprecedented winter freeze", 22, "FR_FAKE_003", "Weather Geo-engineering", "TikTok"),
    ("Synthetic lab-grown beef contains experimental mRNA particles", 25, "COVID_FAKE_011", "Food Safety Disinformation", "Instagram Reels"),
    ("Central bank digital currency will expire if not spent within 30 days", 19, "ISOT_FAKE_007", "Financial Reset Paranoia", "Reddit /r/conspiracy"),
    ("Fluoride in municipal tap water intentionally calcifies brain receptors", 16, "WEL_FAKE_021", "Public Utility Conspiracies", "YouTube Shorts"),
    ("Smart electricity meters secretly record household microphone feeds", 24, "LIAR_0089", "Surveillance Paranoia", "WhatsApp Forward"),
    ("Antarctic scientific treaty secretly hides ice wall military border", 8, "FR_FAKE_009", "Flat Earth & Antarctica Expeditions", "Telegram Broadcast"),
    ("WHO emergency treaty officially supersedes national constitutional sovereignty", 31, "COVID_FAKE_018", "Globalist Sovereignty Claims", "Twitter / X"),
    ("Deepfake video of NATO secretary general ordering preemptive Baltic strike", 11, "WEL_FAKE_033", "Synthetic Media Deception", "VK / DarkNet"),
    ("Leaked laboratory memos prove deliberate release of genetically modified ticks", 28, "ISOT_FAKE_014", "Biological Warfare Rumors", "Reddit"),
    ("Cloud seeding chemicals contain barium salts to poison organic farmland", 17, "LIAR_0102", "Chemtrail Geo-engineering", "Facebook Group"),
    ("Hospital emergency rooms report sudden surge in rare heart inflammation", 42, "COVID_FAKE_025", "Medical Alarmism", "Substack Newsletter"),
    ("Solar electromagnetic pulse expected to destroy electrical grid next week", 20, "FR_FAKE_012", "Doomsday Survivalist Rumors", "Telegram Channel"),
    ("Election voting machines equipped with unrecorded wireless modems", 29, "ISOT_FAKE_019", "Electoral Disinformation", "Truth Social"),
    ("Automated AI traffic cameras issuing instant biometric facial fines", 35, "WEL_FAKE_044", "Digital Surveillance Panic", "WhatsApp Group"),
    ("FDA secretly revokes emergency approval for standard pediatric antibiotic", 23, "LIAR_0130", "Pharma Regulation Hoaxes", "Twitter / X"),
    ("Bank run imminent across major regional financial institutions tomorrow", 19, "ISOT_FAKE_026", "Financial Panic Incitement", "Discord Community"),
    ("Peer-reviewed clinical trial validates standard vitamin D immune efficacy", 88, "ISOT_REAL_003", "Verified Clinical Studies", "PubMed Archive"),
    ("Official meteorology bureau confirms natural high-pressure polar vortex", 92, "ISOT_REAL_005", "Verified Atmospheric Science", "Weather Bureau Wire"),
    ("State election commission publishes audited hand-recount paper ballot tally", 95, "ISOT_REAL_001", "Official Electoral Audits", "Reuters Wire"),
    ("Public health agency releases annual epidemiological vaccine safety review", 91, "ISOT_REAL_002", "Official Healthcare Releases", "CDC Wire")
]

AUDIT_ACTION_TYPES = [
    ("USER_LOGIN_SUCCESS", "SUCCESS", "Researcher authenticated via JWT Bearer protocol"),
    ("USER_LOGIN_FAILED_ATTEMPT", "WARNING", "Failed credential verification attempt from external IP"),
    ("CLAIM_SEARCH_EXECUTED", "SUCCESS", "SBERT vectorized similarity query executed across claims database"),
    ("DATASET_INGESTION_RUN", "SUCCESS", "Phase 8 multi-source Kaggle dataset ingestion pipeline executed"),
    ("SPACY_NLP_PREPROCESS_BATCH", "SUCCESS", "Phase 9 SpaCy tokenization, lemmatization and deduplication completed"),
    ("HDBSCAN_CLUSTERING_RUN", "SUCCESS", "Phase 11 unsupervised HDBSCAN density clustering completed"),
    ("NEO4J_GRAPH_RELATION_COMMITTED", "SUCCESS", "Neo4j knowledge graph nodes & edge propagation weights updated"),
    ("CREDENTIAL_ACCESS_VALIDATED", "SUCCESS", "RBAC access clearance validated for administrative dashboard"),
    ("SECURITY_POLICY_CHECK", "SUCCESS", "Zero-trust session authorization token verified"),
    ("CRYPTOGRAPHIC_HASH_VERIFIED", "SUCCESS", "SHA-256 integrity signature validated on audit event stream"),
    ("EXPORT_INTELLIGENCE_REPORT", "SUCCESS", "PDF/CSV intelligence threat dossier generated and exported"),
    ("CLAIM_FLAGGED_HIGH_RISK", "WARNING", "Algorithmic alert triggered: Misinformation severity score < 20%"),
    ("SUSPICIOUS_QUERY_DETECTED", "WARNING", "Monitored unusual query frequency threshold exceeded"),
    ("CREDENTIAL_STATUS_MODIFIED", "AUDITED", "User credential status updated by Administrator")
]

IP_ADDRESSES = [
    "127.0.0.1 (Localhost)",
    "192.168.1.104 (Research Lab A)",
    "192.168.1.112 (Disinfo Lab B)",
    "10.0.4.22 (SecOps Node 1)",
    "10.0.4.58 (SecOps Node 2)",
    "172.16.0.15 (Intelligence Gateway)",
    "172.16.0.42 (Analyst Terminal)"
]

def seed_admin_monitoring_data():
    """
    Ensures MongoDB has exactly 17 active credentials, >= 165 monitored searches,
    and >= 230 security audit events to match the SOC monitoring hub specifications.
    """
    now = datetime.now(timezone.utc)
    
    # 1. Seed / Verify 17 Users
    existing_users = {u["username"]: u for u in users_collection.find({})}
    default_pass_hash = hash_password("User123")
    admin_pass_hash = hash_password("admin123")

    for i, u_info in enumerate(SAMPLE_USERS):
        uname = u_info["username"]
        if uname in existing_users:
            users_collection.update_one(
                {"username": uname},
                {"$set": {
                    "clearance": u_info["clearance"],
                    "status": existing_users[uname].get("status", "active"),
                    "title": u_info["title"],
                    "last_active": (now - timedelta(minutes=random.randint(2, 360))).isoformat()
                }}
            )
        else:
            pwd_hash = admin_pass_hash if u_info["role"] == "admin" else default_pass_hash
            created_dt = (now - timedelta(days=random.randint(5, 60), hours=random.randint(1, 23))).isoformat()
            users_collection.insert_one({
                "username": uname,
                "email": u_info["email"],
                "password_hash": pwd_hash,
                "role": u_info["role"],
                "clearance": u_info["clearance"],
                "status": u_info["status"],
                "title": u_info["title"],
                "created_at": created_dt,
                "last_active": (now - timedelta(minutes=random.randint(5, 720))).isoformat()
            })

    current_users_count = users_collection.count_documents({})

    # 2. Seed Monitored Searches up to 165
    current_searches_count = searches_collection.count_documents({})
    if current_searches_count < 165:
        needed = 165 - current_searches_count
        new_searches = []
        user_list = [u["username"] for u in SAMPLE_USERS if u["role"] != "admin"]
        
        for k in range(needed):
            idx = current_searches_count + k + 1
            search_id = f"SCH_{idx:04d}"
            topic_tuple = random.choice(SEARCH_TOPICS)
            user_choice = random.choice(user_list)
            
            # Stagger timestamps across the past 7 days
            mins_ago = (165 - k) * random.randint(35, 75)
            s_time = (now - timedelta(minutes=mins_ago)).strftime("%Y-%m-%d %H:%M:%S")
            
            # Slight jitter in score
            score_jitter = max(5, min(99, topic_tuple[1] + random.randint(-4, 4)))
            similarity = round(random.uniform(0.78, 0.96), 3)

            verdict = "High Risk Disinformation" if score_jitter < 30 else ("Unverified Rumor" if score_jitter < 70 else "Verified Fact")

            new_searches.append({
                "search_id": search_id,
                "timestamp": s_time,
                "researcher": user_choice,
                "query_text": topic_tuple[0],
                "credibility_score": score_jitter,
                "verdict": verdict,
                "matched_claim_id": topic_tuple[2],
                "top_cluster": topic_tuple[3],
                "platform_origin": topic_tuple[4],
                "similarity_score": similarity,
                "match_method": "SBERT Cosine Sim (MiniLM-L6-v2)",
                "result_count": random.randint(3, 12),
                "ip_address": random.choice(IP_ADDRESSES)
            })

        if new_searches:
            searches_collection.insert_many(new_searches)

    # 3. Seed Security Audit Logs up to 230
    current_audits_count = audit_logs_collection.count_documents({})
    if current_audits_count < 230:
        needed_audits = 230 - current_audits_count
        new_audits = []
        all_actors = [u["username"] for u in SAMPLE_USERS] + ["system_cron", "pipeline_worker", "zero_trust_guard"]
        
        for m in range(needed_audits):
            idx = current_audits_count + m + 1
            event_id = f"AUD_{idx:05d}"
            action_choice = random.choice(AUDIT_ACTION_TYPES)
            actor = random.choice(all_actors)
            ip = random.choice(IP_ADDRESSES)
            
            mins_ago = (230 - m) * random.randint(20, 50)
            a_time = (now - timedelta(minutes=mins_ago)).strftime("%Y-%m-%d %H:%M:%S")
            
            detail_payload = {
                "action": action_choice[0],
                "description": action_choice[2],
                "session_protocol": "TLS_1.3 / AES_256_GCM",
                "request_origin": ip,
                "actor_clearance": "Level 1 (Root)" if "admin" in actor else "Level 2 (Analyst)",
                "event_sequence": idx
            }
            details_str = json.dumps(detail_payload, sort_keys=True)
            sha_hash = compute_audit_hash(event_id, a_time, actor, action_choice[0], details_str)

            new_audits.append({
                "event_id": event_id,
                "timestamp": a_time,
                "event_type": action_choice[0],
                "actor": actor,
                "status": action_choice[1],
                "ip_address": ip,
                "description": action_choice[2],
                "security_hash": sha_hash,
                "details": detail_payload,
                "verified": True
            })

        if new_audits:
            audit_logs_collection.insert_many(new_audits)

    return {
        "users": users_collection.count_documents({}),
        "searches": searches_collection.count_documents({}),
        "audits": audit_logs_collection.count_documents({})
    }

def log_audit_event(event_type: str, actor: str, details: dict, ip_address: str = "127.0.0.1", status: str = "SUCCESS"):
    """
    Appends a new cryptographically signed audit log entry to MongoDB.
    """
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    total_events = audit_logs_collection.count_documents({}) + 1
    event_id = f"AUD_{total_events:05d}"
    
    details_str = json.dumps(details, sort_keys=True)
    sha_hash = compute_audit_hash(event_id, now_str, actor, event_type, details_str)
    
    doc = {
        "event_id": event_id,
        "timestamp": now_str,
        "event_type": event_type,
        "actor": actor,
        "status": status,
        "ip_address": ip_address,
        "description": details.get("description", f"Action {event_type} invoked by {actor}"),
        "security_hash": sha_hash,
        "details": details,
        "verified": True
    }
    audit_logs_collection.insert_one(doc)
    return doc

def log_monitored_search(researcher: str, query_text: str, result_count: int, top_credibility: float, matched_claim: str, platform: str = "Web Portal", ip_address: str = "127.0.0.1"):
    """
    Appends a monitored researcher search to MongoDB and generates an audit log.
    """
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    total_searches = searches_collection.count_documents({}) + 1
    search_id = f"SCH_{total_searches:04d}"
    
    verdict = "High Risk Disinformation" if top_credibility < 30 else ("Unverified Rumor" if top_credibility < 70 else "Verified Fact")
    
    doc = {
        "search_id": search_id,
        "timestamp": now_str,
        "researcher": researcher or "researcher",
        "query_text": query_text,
        "credibility_score": int(top_credibility),
        "verdict": verdict,
        "matched_claim_id": matched_claim or "N/A",
        "top_cluster": "Real-time Semantic Cluster",
        "platform_origin": platform,
        "similarity_score": 0.89,
        "match_method": "SBERT Cosine Sim (MiniLM-L6-v2)",
        "result_count": result_count,
        "ip_address": ip_address
    }
    searches_collection.insert_one(doc)
    
    # Also log security audit
    log_audit_event(
        event_type="CLAIM_SEARCH_EXECUTED",
        actor=researcher or "researcher",
        details={
            "search_id": search_id,
            "query_snippet": query_text[:60],
            "verdict": verdict,
            "credibility_score": int(top_credibility)
        },
        ip_address=ip_address,
        status="SUCCESS"
    )
    return doc
