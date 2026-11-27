from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database.mongodb import test_mongodb, claims_collection
from database.neo4j_db import test_neo4j, create_test_graph

# Routers
from routes.auth_routes import router as auth_router, seed_default_users
from routes.admin_routes import router as admin_router
from routes.user_routes import router as user_router
from routes.pipeline_routes import router as pipeline_router
from routes.detection_routes import router as detection_router
from routes.evolution_routes import router as evolution_router
from routes.graph_routes import router as graph_router
from routes.report_routes import router as report_router

# ML Pipelines
from ml.dataset_loader import load_and_preprocess_all_datasets
from ml.sbert_detector import refresh_claim_embeddings
from ml.hdbscan_clustering import run_hdbscan_clustering


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 1. Initialize default demo accounts on startup
    try:
        seed_results = seed_default_users()
        print("[Auth Startup] Seeded/Verified default users:", seed_results)
    except Exception as e:
        print("[Auth Startup] Warning: could not seed default users on startup:", e)

    # 2. Initialize and verify Admin Audit & Monitoring Center telemetry
    try:
        from database.admin_seed import seed_admin_monitoring_data
        admin_data = seed_admin_monitoring_data()
        print("[Admin Startup] Seeded/Verified monitoring data:", admin_data)
    except Exception as e:
        print("[Admin Startup] Monitoring seed note:", e)

    # 3. Auto-ingest datasets and run clustering if claims are not populated
    try:
        if claims_collection.count_documents({}) < 5:
            print("[ML Startup] Ingesting multi-dataset collections...")
            load_and_preprocess_all_datasets()
            print("[ML Startup] Refreshing SBERT embeddings...")
            refresh_claim_embeddings()
            print("[ML Startup] Executing HDBSCAN clustering...")
            run_hdbscan_clustering(min_cluster_size=2)
            print("[ML Startup] All pipelines initialized and ready!")
    except Exception as e:
        print("[ML Startup] Pipeline init note:", e)

    yield


app = FastAPI(
    title="AI Misinformation Evolution Tracker",
    description="Intelligent web-based system designed to detect, analyze, track, and visualize the spread and evolution of misinformation across multiple online platforms.",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for React frontend (Vite port 5173 / localhost)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register All API Routers
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(user_router)
app.include_router(pipeline_router)
app.include_router(detection_router)
app.include_router(evolution_router)
app.include_router(graph_router)
app.include_router(report_router)


@app.get("/")
def root():
    return {
        "message": "AI Misinformation Evolution Tracker API is running",
        "version": "1.0.0",
        "docs_url": "/docs",
        "endpoints": {
            "auth": "/auth/login",
            "pipeline": "/pipeline/ingest",
            "detection": "/detection/search",
            "evolution": "/evolution/track",
            "graph": "/graph/network",
            "reports": "/reports/summary"
        }
    }


@app.get("/test/database")
def test_database():
    mongo_status = test_mongodb()
    neo4j_status = test_neo4j()

    return {
        "mongodb": mongo_status,
        "neo4j": neo4j_status
    }


@app.post("/test/neo4j")
def test_graph():
    create_test_graph()

    return {
        "message": "Test Neo4j graph created successfully"
    }