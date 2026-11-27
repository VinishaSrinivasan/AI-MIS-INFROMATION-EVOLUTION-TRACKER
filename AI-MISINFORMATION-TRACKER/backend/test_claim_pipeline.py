import sys
import os

# Add backend directory to sys.path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from ml.claim_pipeline import analyze_submitted_claim

def test():
    print("Testing 1: Historical topic claim...")
    res1 = analyze_submitted_claim(
        claim_text="Scientists confirm 5G towers emit radiation that alters human DNA",
        source="Telegram Channel X",
        platform="Telegram"
    )
    print("Test 1 status:", res1.get("status"))
    print("Investigated Claim:", res1.get("investigated_claim", {}).get("claim_id"))
    print("Verdict:", res1.get("modules", {}).get("misinformation_detection", {}).get("verdict"))
    print("Lineage stages:", len(res1.get("modules", {}).get("evolution_lineage", {}).get("evolution_timeline", [])))
    print("Is novel:", res1.get("modules", {}).get("evolution_lineage", {}).get("is_novel_claim"))
    print("Influence nodes:", res1.get("modules", {}).get("influence_analysis", {}).get("total_nodes"))
    print("Relationships:", res1.get("modules", {}).get("relationship_analysis", {}).get("total_related"))

    print("\nTesting 2: Brand new novel sentence...")
    res2 = analyze_submitted_claim(
        claim_text="Quantum nanobots are secretly hovering over the Pacific Ocean to manipulate weather in Iceland",
        source="Special Forum",
        platform="Reddit"
    )
    print("Test 2 status:", res2.get("status"))
    print("Investigated Claim:", res2.get("investigated_claim", {}).get("claim_id"))
    print("Verdict:", res2.get("modules", {}).get("misinformation_detection", {}).get("verdict"))
    print("Is novel:", res2.get("modules", {}).get("evolution_lineage", {}).get("is_novel_claim"))
    print("Lineage status msg:", res2.get("modules", {}).get("evolution_lineage", {}).get("status_message"))
    print("Lineage stages:", len(res2.get("modules", {}).get("evolution_lineage", {}).get("evolution_timeline", [])))

if __name__ == "__main__":
    test()
