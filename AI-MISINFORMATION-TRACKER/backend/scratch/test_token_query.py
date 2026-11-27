import sys
import os

sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_query_token():
    print("Testing Query Parameter Token Authentication...")
    login = client.post("/auth/login", json={"username_or_email": "researcher", "password": "user123"})
    assert login.status_code == 200
    token = login.json()["access_token"]

    # Test CSV with ?token= query parameter (without Authorization header)
    resp_csv = client.get(f"/reports/export/csv?token={token}")
    assert resp_csv.status_code == 200, f"Failed: {resp_csv.status_code} {resp_csv.text}"
    assert "Claim ID" in resp_csv.text
    print("[OK] Direct query parameter CSV export succeeded!")

    # Test JSON with ?token= query parameter (without Authorization header)
    resp_json = client.get(f"/reports/export/json?token={token}")
    assert resp_json.status_code == 200, f"Failed: {resp_json.status_code} {resp_json.text}"
    print("[OK] Direct query parameter JSON export succeeded!")

    # Test Admin accessing user route /detection/claims
    admin_login = client.post("/auth/login", json={"username_or_email": "admin", "password": "admin123"})
    assert admin_login.status_code == 200
    admin_tok = admin_login.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_tok}"}

    resp_admin = client.get("/detection/claims", headers=admin_headers)
    assert resp_admin.status_code == 200
    print("[OK] Admin successfully accessed /detection/claims with 200 OK!")

    print("\nALL TOKEN QUERY & RBAC ACCESS TESTS PASSED (100%)!")

if __name__ == "__main__":
    test_query_token()
