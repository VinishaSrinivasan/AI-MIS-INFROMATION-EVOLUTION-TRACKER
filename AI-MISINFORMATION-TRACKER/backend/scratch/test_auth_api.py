"""
Automated verification script for Phase 5 Authentication & RBAC.
"""
import sys
import os

# Ensure UTF-8 output on Windows
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def run_tests():
    print("=== Starting Phase 5 Auth & RBAC Verification Tests ===")

    # Test 1: Seed endpoint
    print("\n[Test 1] Testing /auth/seed...")
    resp = client.post("/auth/seed")
    assert resp.status_code == 200, f"Expected 200, got {resp.status_code}: {resp.text}"
    print("[OK] Seeding succeeded:", resp.json())

    # Test 2: Login failure with wrong password
    print("\n[Test 2] Testing login with bad password...")
    resp = client.post("/auth/login", json={"username_or_email": "admin", "password": "wrongpassword"})
    assert resp.status_code == 401, f"Expected 401, got {resp.status_code}: {resp.text}"
    print("[OK] Correctly rejected invalid credentials with 401")

    # Test 3: Login as admin
    print("\n[Test 3] Testing admin login (admin / admin123)...")
    resp = client.post("/auth/login", json={"username_or_email": "admin", "password": "admin123"})
    assert resp.status_code == 200, f"Expected 200, got {resp.status_code}: {resp.text}"
    admin_data = resp.json()
    admin_token = admin_data["access_token"]
    assert admin_data["user"]["role"] == "admin"
    print("[OK] Admin login successful! Role:", admin_data["user"]["role"])

    # Test 4: /auth/me with admin token
    print("\n[Test 4] Testing /auth/me with Admin token...")
    headers_admin = {"Authorization": f"Bearer {admin_token}"}
    resp = client.get("/auth/me", headers=headers_admin)
    assert resp.status_code == 200, f"Expected 200, got {resp.status_code}: {resp.text}"
    assert resp.json()["username"] == "admin"
    print("[OK] /auth/me verified user profile:", resp.json())

    # Test 5: /admin/verify with admin token
    print("\n[Test 5] Testing /admin/verify with Admin token...")
    resp = client.get("/admin/verify", headers=headers_admin)
    assert resp.status_code == 200, f"Expected 200, got {resp.status_code}: {resp.text}"
    print("[OK] Admin route accessible by admin:", resp.json())

    # Test 6: Role Segregation - Admin trying to access /user/verify
    print("\n[Test 6] Testing Admin access to User-only route (/user/verify)...")
    resp = client.get("/user/verify", headers=headers_admin)
    assert resp.status_code == 403, f"Expected 403, got {resp.status_code}: {resp.text}"
    print("[OK] Role segregation verified: Admin blocked from User route with 403:", resp.json()["detail"])

    # Test 7: Login as researcher/user
    print("\n[Test 7] Testing researcher login (researcher / user123)...")
    resp = client.post("/auth/login", json={"username_or_email": "researcher", "password": "user123"})
    assert resp.status_code == 200, f"Expected 200, got {resp.status_code}: {resp.text}"
    researcher_data = resp.json()
    researcher_token = researcher_data["access_token"]
    assert researcher_data["user"]["role"] == "user"
    print("[OK] Researcher login successful! Role:", researcher_data["user"]["role"])

    # Test 8: /user/verify with researcher token
    print("\n[Test 8] Testing /user/verify with Researcher token...")
    headers_researcher = {"Authorization": f"Bearer {researcher_token}"}
    resp = client.get("/user/verify", headers=headers_researcher)
    assert resp.status_code == 200, f"Expected 200, got {resp.status_code}: {resp.text}"
    print("[OK] User route accessible by researcher:", resp.json())

    # Test 9: Role Segregation - Researcher trying to access /admin/verify
    print("\n[Test 9] Testing Researcher access to Admin-only route (/admin/verify)...")
    resp = client.get("/admin/verify", headers=headers_researcher)
    assert resp.status_code == 403, f"Expected 403, got {resp.status_code}: {resp.text}"
    print("[OK] Role segregation verified: Researcher blocked from Admin route with 403:", resp.json()["detail"])

    # Test 10: Dynamic user registration
    print("\n[Test 10] Testing user registration...")
    import random
    test_num = random.randint(1000, 9999)
    new_username = f"analyst_{test_num}"
    new_email = f"analyst_{test_num}@tracker.org"
    resp = client.post("/auth/register", json={
        "username": new_username,
        "email": new_email,
        "password": "Password123!",
        "role": "user"
    })
    assert resp.status_code == 201, f"Expected 201, got {resp.status_code}: {resp.text}"
    reg_data = resp.json()
    assert "access_token" in reg_data
    assert reg_data["user"]["username"] == new_username
    print("[OK] Registration succeeded for:", reg_data["user"]["username"])

    print("\n=== ALL AUTH & RBAC BACKEND TESTS PASSED SUCCESSFULLY! ===")

if __name__ == "__main__":
    run_tests()
