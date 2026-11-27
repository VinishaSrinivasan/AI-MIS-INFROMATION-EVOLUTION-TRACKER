import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from main import app
from auth.security import create_access_token

client = TestClient(app)

def test_api():
    token = create_access_token(data={"sub": "researcher", "role": "user", "email": "researcher@example.com"})
    headers = {"Authorization": f"Bearer {token}"}

    print("1. Testing POST /detection/analyze-claim (5G claim)...")
    res1 = client.post("/detection/analyze-claim", json={
        "claim_text": "Scientists confirm 5G towers emit radiation that alters human DNA",
        "source": "Unverified Wire",
        "platform": "Twitter / X"
    }, headers=headers)
    print("Res1 status:", res1.status_code)
    data1 = res1.json()
    assert res1.status_code == 200, res1.text
    print("Verdict:", data1.get("modules", {}).get("misinformation_detection", {}).get("verdict"))
    print("Evolution timeline count:", len(data1.get("modules", {}).get("evolution_lineage", {}).get("evolution_timeline", [])))
    print("Influence nodes:", data1.get("modules", {}).get("influence_analysis", {}).get("total_nodes"))
    print("Relationships count:", data1.get("modules", {}).get("relationship_analysis", {}).get("total_related"))

    print("\n2. Testing POST /detection/analyze-claim (novel claim)...")
    res2 = client.post("/detection/analyze-claim", json={
        "claim_text": "Quantum nanobots are secretly hovering over the Pacific Ocean to manipulate weather in Iceland",
        "source": "OSINT Intake",
        "platform": "Reddit"
    }, headers=headers)
    print("Res2 status:", res2.status_code)
    data2 = res2.json()
    assert res2.status_code == 200, res2.text
    print("Novel claim is_novel:", data2.get("modules", {}).get("evolution_lineage", {}).get("is_novel_claim"))
    print("Status message:", data2.get("modules", {}).get("evolution_lineage", {}).get("status_message"))

    print("\n3. Testing GET /evolution/track with novel claim...")
    res3 = client.get("/evolution/track?claim_id=CLM_INV_96662703", headers=headers)
    print("Res3 status:", res3.status_code)
    data3 = res3.json()
    print("Res3 is_novel:", data3.get("is_novel_claim"))

    print("\n4. Testing GET /graph/network with novel claim...")
    res4 = client.get("/graph/network?claim_id=CLM_INV_96662703", headers=headers)
    print("Res4 status:", res4.status_code)
    data4 = res4.json()
    print("Res4 investigated claim id:", data4.get("investigated_claim", {}).get("claim_id"))
    print("Res4 total nodes:", data4.get("network_statistics", {}).get("total_nodes"))

    print("\nAll API tests PASSED successfully!")

if __name__ == "__main__":
    test_api()
