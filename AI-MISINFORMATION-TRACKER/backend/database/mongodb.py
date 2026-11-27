import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI")
MONGO_DB = os.getenv("MONGO_DB")

client = MongoClient(MONGO_URI)

db = client[MONGO_DB]

users_collection = db["users"]
posts_collection = db["posts"]
claims_collection = db["claims"]
clusters_collection = db["clusters"]
sources_collection = db["sources"]
reports_collection = db["reports"]
audit_logs_collection = db["audit_logs"]
searches_collection = db["searches_monitored"]


def test_mongodb():
    try:
        client.admin.command("ping")
        print("MongoDB connected successfully!")
        return True
    except Exception as e:
        print("MongoDB connection failed:", e)
        return False