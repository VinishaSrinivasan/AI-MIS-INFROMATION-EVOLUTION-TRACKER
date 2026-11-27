import os
import csv
import glob
from datetime import datetime, timezone
from typing import Dict, Any, List
from ml.preprocessor import preprocess_text
from database.mongodb import claims_collection, posts_collection, sources_collection

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATASETS_DIR = os.path.join(BASE_DIR, "datasets")


def parse_fake_real():
    records = []
    fake_file = os.path.join(DATASETS_DIR, "fake_real", "Fake.csv")
    true_file = os.path.join(DATASETS_DIR, "fake_real", "True.csv")

    if os.path.exists(fake_file):
        with open(fake_file, "r", encoding="utf-8", errors="ignore") as f:
            reader = csv.DictReader(f)
            for i, row in enumerate(reader):
                text = row.get("text", "") or row.get("title", "")
                records.append({
                    "claim_id": f"FR_FAKE_{i+1:03d}",
                    "claim_text": row.get("title", ""),
                    "full_text": text,
                    "source": "Unverified Wire",
                    "platform": "Twitter / X",
                    "timestamp": "2021-03-15",
                    "credibility_score": 15,
                    "label": "fake",
                    "category": row.get("subject", "General"),
                    "dataset_origin": "Fake_Real_News"
                })

    if os.path.exists(true_file):
        with open(true_file, "r", encoding="utf-8", errors="ignore") as f:
            reader = csv.DictReader(f)
            for i, row in enumerate(reader):
                text = row.get("text", "") or row.get("title", "")
                records.append({
                    "claim_id": f"FR_TRUE_{i+1:03d}",
                    "claim_text": row.get("title", ""),
                    "full_text": text,
                    "source": "Official Press Bureau",
                    "platform": "News Wire",
                    "timestamp": "2023-08-10",
                    "credibility_score": 92,
                    "label": "real",
                    "category": row.get("subject", "General"),
                    "dataset_origin": "Fake_Real_News"
                })

    return records


def parse_liar():
    records = []
    liar_file = os.path.join(DATASETS_DIR, "liar", "train.tsv")
    if os.path.exists(liar_file):
        with open(liar_file, "r", encoding="utf-8", errors="ignore") as f:
            reader = csv.reader(f, delimiter="\t")
            for i, row in enumerate(reader):
                if len(row) < 3:
                    continue
                label_val = row[1].lower()
                is_fake = label_val in ["false", "pants-fire", "barely-true"]
                speaker = row[4] if len(row) > 4 else "Public Official"
                context = row[13] if len(row) > 13 else "Online Forum"
                records.append({
                    "claim_id": f"LIAR_{i+1:03d}",
                    "claim_text": row[2],
                    "full_text": row[2],
                    "source": speaker or "Unknown Speaker",
                    "platform": context or "Press Release",
                    "timestamp": "2022-06-20",
                    "credibility_score": 25 if is_fake else 85,
                    "label": "fake" if is_fake else "real",
                    "category": row[3] if len(row) > 3 else "Politics",
                    "dataset_origin": "LIAR"
                })
    return records


def parse_covid():
    records = []
    covid_file = os.path.join(DATASETS_DIR, "covid", "covid_fake_news.csv")
    if os.path.exists(covid_file):
        with open(covid_file, "r", encoding="utf-8", errors="ignore") as f:
            reader = csv.DictReader(f)
            for i, row in enumerate(reader):
                is_fake = row.get("label", "fake").lower() == "fake"
                records.append({
                    "claim_id": f"COV_{i+1:03d}",
                    "claim_text": row.get("headline", ""),
                    "full_text": row.get("text", ""),
                    "source": row.get("source", "Social Network"),
                    "platform": row.get("platform", "WhatsApp"),
                    "timestamp": row.get("date", "2020-05-01"),
                    "credibility_score": 18 if is_fake else 90,
                    "label": "fake" if is_fake else "real",
                    "category": "Health",
                    "dataset_origin": "COVID_Fake_News"
                })
    return records


def parse_isot():
    records = []
    fake_file = os.path.join(DATASETS_DIR, "isot", "Fake.csv")
    true_file = os.path.join(DATASETS_DIR, "isot", "True.csv")

    if os.path.exists(fake_file):
        with open(fake_file, "r", encoding="utf-8", errors="ignore") as f:
            reader = csv.DictReader(f)
            for i, row in enumerate(reader):
                records.append({
                    "claim_id": f"ISOT_FAKE_{i+1:03d}",
                    "claim_text": row.get("title", ""),
                    "full_text": row.get("text", ""),
                    "source": "Fringe Portal",
                    "platform": "Telegram",
                    "timestamp": row.get("date", "2021-09-12"),
                    "credibility_score": 20,
                    "label": "fake",
                    "category": row.get("subject", "Conspiracy"),
                    "dataset_origin": "ISOT"
                })

    if os.path.exists(true_file):
        with open(true_file, "r", encoding="utf-8", errors="ignore") as f:
            reader = csv.DictReader(f)
            for i, row in enumerate(reader):
                records.append({
                    "claim_id": f"ISOT_TRUE_{i+1:03d}",
                    "claim_text": row.get("title", ""),
                    "full_text": row.get("text", ""),
                    "source": "ISOT Verified Bureau",
                    "platform": "News Wire",
                    "timestamp": row.get("date", "2021-10-10"),
                    "credibility_score": 94,
                    "label": "real",
                    "category": row.get("subject", "World News"),
                    "dataset_origin": "ISOT"
                })

    return records


def parse_welfake():
    records = []
    welfake_file = os.path.join(DATASETS_DIR, "welfake", "WELFake_Dataset.csv")
    if os.path.exists(welfake_file):
        with open(welfake_file, "r", encoding="utf-8", errors="ignore") as f:
            reader = csv.DictReader(f)
            for i, row in enumerate(reader):
                is_fake = str(row.get("label", "1")) == "1"
                records.append({
                    "claim_id": f"WEL_{i+1:03d}",
                    "claim_text": row.get("title", ""),
                    "full_text": row.get("text", ""),
                    "source": "Synthetic Media Channel",
                    "platform": "TikTok / Video Stream",
                    "timestamp": "2024-01-18",
                    "credibility_score": 22 if is_fake else 88,
                    "label": "fake" if is_fake else "real",
                    "category": "Technology & Science",
                    "dataset_origin": "WELFake"
                })
    return records


def load_and_preprocess_all_datasets():
    """
    Loads raw datasets from datasets/ directory, applies Phase 9 NLP preprocessing,
    and upserts unified documents into MongoDB.
    """
    raw_records = []
    raw_records.extend(parse_fake_real())
    raw_records.extend(parse_liar())
    raw_records.extend(parse_covid())
    raw_records.extend(parse_isot())
    raw_records.extend(parse_welfake())

    processed_claims = []
    unique_sources = set()

    for item in raw_records:
        preprocessed = preprocess_text(item["claim_text"] + " " + item.get("full_text", ""))
        item["clean_text"] = preprocessed["clean_text"]
        item["tokens"] = preprocessed["tokens"]
        item["entities"] = preprocessed["entities"]
        item["created_at"] = datetime.now(timezone.utc).isoformat()
        
        # Save to claims
        claims_collection.update_one(
            {"claim_id": item["claim_id"]},
            {"$set": item},
            upsert=True
        )

        # Save to posts
        posts_collection.update_one(
            {"post_id": f"POST_{item['claim_id']}"},
            {"$set": {
                "post_id": f"POST_{item['claim_id']}",
                "content": item["full_text"],
                "author": item["source"],
                "platform": item["platform"],
                "timestamp": item["timestamp"],
                "claim_ref": item["claim_id"]
            }},
            upsert=True
        )

        unique_sources.add((item["source"], item["platform"]))
        processed_claims.append(item["claim_id"])

    # Upsert unique sources
    for src_name, platform in unique_sources:
        sources_collection.update_one(
            {"name": src_name},
            {"$set": {
                "name": src_name,
                "platform": platform,
                "risk_rating": "High" if "Fringe" in src_name or "Viral" in src_name else "Moderate",
                "verified": False if "Fringe" in src_name or "Viral" in src_name else True
            }},
            upsert=True
        )

    return {
        "status": "success",
        "total_claims_ingested": len(processed_claims),
        "total_posts_ingested": len(processed_claims),
        "total_sources_tracked": len(unique_sources),
        "dataset_breakdown": {
            "fake_real_news": len(parse_fake_real()),
            "liar": len(parse_liar()),
            "covid_fake_news": len(parse_covid()),
            "isot": len(parse_isot()),
            "welfake": len(parse_welfake())
        }
    }
