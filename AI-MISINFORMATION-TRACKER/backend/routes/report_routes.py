import io
import csv
import json
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from auth.dependencies import require_role
from database.mongodb import claims_collection, clusters_collection, sources_collection

router = APIRouter(
    prefix="/reports",
    tags=["Reports and Export Engine"],
    dependencies=[Depends(require_role(["user", "admin"]))]
)


@router.get("/summary")
async def get_report_summary():
    """
    Builds an executive fact-checker intelligence report.
    """
    total_claims = claims_collection.count_documents({})
    fake_claims = claims_collection.count_documents({"label": "fake"})
    real_claims = claims_collection.count_documents({"label": "real"})
    total_clusters = clusters_collection.count_documents({})
    
    top_high_risk = list(claims_collection.find(
        {"label": "fake"},
        {"_id": 0}
    ).sort("credibility_score", 1).limit(5))

    clusters = list(clusters_collection.find({}, {"_id": 0}))

    return {
        "report_id": f"REP_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "summary": {
            "total_claims_indexed": total_claims,
            "disinformation_claims": fake_claims,
            "verified_claims": real_claims,
            "active_narrative_clusters": total_clusters,
            "system_threat_level": "ELEVATED" if fake_claims > 5 else "MODERATE"
        },
        "top_high_risk_claims": top_high_risk,
        "clusters_overview": clusters
    }


@router.get("/export/csv")
async def export_claims_csv():
    """
    Exports all tracked claims as a downloadable CSV dossier.
    """
    claims = list(claims_collection.find({}, {"_id": 0}))
    output = io.StringIO()
    writer = csv.writer(output)

    # Header
    writer.writerow(["Claim ID", "Claim Text", "Category", "Platform", "Source", "Credibility Score", "Label", "Dataset Origin", "Timestamp"])

    for c in claims:
        writer.writerow([
            c.get("claim_id", ""),
            c.get("claim_text", ""),
            c.get("category", ""),
            c.get("platform", ""),
            c.get("source", ""),
            c.get("credibility_score", ""),
            c.get("label", ""),
            c.get("dataset_origin", ""),
            c.get("timestamp", "")
        ])

    output.seek(0)
    filename = f"misinformation_report_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


def escape_pdf_text(s: str) -> str:
    if not s:
        return ""
    clean = str(s).encode("latin-1", "replace").decode("latin-1")
    return clean.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def wrap_text(text: str, max_chars: int = 75):
    words = str(text).split()
    lines = []
    curr = []
    curr_len = 0
    for w in words:
        if curr_len + len(w) + 1 <= max_chars:
            curr.append(w)
            curr_len += len(w) + 1
        else:
            if curr:
                lines.append(" ".join(curr))
            curr = [w]
            curr_len = len(w)
    if curr:
        lines.append(" ".join(curr))
    return lines or [""]


def build_pdf_document(claims, summary=None) -> bytes:
    pages = []
    current_cmds = []
    y = 740
    page_num = 1

    def flush_page():
        nonlocal y, page_num, current_cmds
        current_cmds.append("0.75 0.75 0.80 RG\n40 42 532 0.75 re\nS\n")
        current_cmds.append(f"BT\n/F2 8 Tf\n0.45 0.45 0.50 rg\n1 0 0 1 40 30 Tm\n(AI Misinformation Tracker  |  Phase 15 Intelligence Dossier  |  Page {page_num}) Tj\nET\n")
        pages.append(current_cmds)
        current_cmds = []
        page_num += 1
        y = 740

    # Header on first page
    current_cmds.append("0.03 0.05 0.09 rg\n40 705 532 50 re\nf\n")
    current_cmds.append("0.06 0.71 0.83 RG\n40 705 532 50 re\nS\n")
    current_cmds.append(f'BT\n/F1 15 Tf\n0.06 0.71 0.83 rg\n1 0 0 1 52 735 Tm\n({escape_pdf_text("AI MISINFORMATION TRACKER - INVESTIGATION DOSSIER")}) Tj\nET\n')
    time_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    current_cmds.append(f'BT\n/F2 9 Tf\n0.75 0.75 0.80 rg\n1 0 0 1 52 717 Tm\n({escape_pdf_text(f"Confidential Threat Intelligence Briefing  |  Generated: {time_str}")}) Tj\nET\n')
    y = 685

    # Summary Stats Box
    if summary:
        current_cmds.append("0.07 0.10 0.16 rg\n40 625 532 52 re\nf\n")
        current_cmds.append("0.20 0.25 0.35 RG\n40 625 532 52 re\nS\n")
        current_cmds.append(f'BT\n/F1 10 Tf\n1.0 1.0 1.0 rg\n1 0 0 1 52 660 Tm\n({escape_pdf_text("DATABASE SUMMARY OVERVIEW")}) Tj\nET\n')
        stats_line = f"Total Claims: {summary.get('total_claims_indexed', 0)}   |   Disinformation: {summary.get('disinformation_claims', 0)}   |   Verified Real: {summary.get('verified_claims', 0)}   |   Clusters: {summary.get('active_narrative_clusters', 0)}"
        current_cmds.append(f'BT\n/F2 9 Tf\n0.80 0.85 0.90 rg\n1 0 0 1 52 642 Tm\n({escape_pdf_text(stats_line)}) Tj\nET\n')
        y = 605

    # Section title
    current_cmds.append(f'BT\n/F1 11 Tf\n0.95 0.60 0.10 rg\n1 0 0 1 40 {y} Tm\n({escape_pdf_text("INDEXED INVESTIGATION FINDINGS & CLAIMS")}) Tj\nET\n')
    y -= 18

    # Render claims
    for idx, c in enumerate(claims, 1):
        claim_text = c.get("claim_text", "N/A")
        text_lines = wrap_text(f'"{claim_text}"', 78)
        block_h = 36 + len(text_lines) * 12

        if y - block_h < 60:
            flush_page()

        is_fake = str(c.get("label", "")).lower() in ["fake", "false"] or c.get("credibility_score", 50) < 50
        lbl_text = "FAKE" if is_fake else "REAL"
        lbl_rgb = "0.90 0.20 0.25" if is_fake else "0.15 0.75 0.35"

        current_cmds.append(f"0.05 0.08 0.13 rg\n40 {y - block_h + 10} 532 {block_h - 4} re\nf\n")
        current_cmds.append(f"0.18 0.22 0.30 RG\n40 {y - block_h + 10} 532 {block_h - 4} re\nS\n")

        top_line_y = y - 6
        cid = c.get("claim_id", f"CLM_{idx:03d}")
        cred = c.get("credibility_score", 50)
        plat = c.get("platform", "Media")
        current_cmds.append(f'BT\n/F1 9 Tf\n0.30 0.75 0.95 rg\n1 0 0 1 50 {top_line_y} Tm\n({escape_pdf_text(cid)}) Tj\nET\n')
        current_cmds.append(f'BT\n/F1 9 Tf\n{lbl_rgb} rg\n1 0 0 1 140 {top_line_y} Tm\n([{lbl_text}]) Tj\nET\n')
        current_cmds.append(f'BT\n/F2 9 Tf\n0.80 0.80 0.85 rg\n1 0 0 1 190 {top_line_y} Tm\n({escape_pdf_text(f"Credibility: {cred}/100   •   Platform: {plat}")}) Tj\nET\n')

        line_y = top_line_y - 14
        for l in text_lines:
            current_cmds.append(f'BT\n/F2 9 Tf\n1.0 1.0 1.0 rg\n1 0 0 1 50 {line_y} Tm\n({escape_pdf_text(l)}) Tj\nET\n')
            line_y -= 12

        src = c.get("source", "Unknown")
        cat = c.get("category", "General")
        dt = c.get("timestamp", "2025-01-10")
        meta_str = f"Source: {src}   |   Category: {cat}   |   Date: {dt}"
        current_cmds.append(f'BT\n/F2 8 Tf\n0.55 0.60 0.65 rg\n1 0 0 1 50 {line_y} Tm\n({escape_pdf_text(meta_str)}) Tj\nET\n')

        y -= (block_h + 8)

    flush_page()

    total_pages = len(pages)
    objects = []
    catalog = b"<< /Type /Catalog /Pages 2 0 R >>"
    page_obj_ids = [3 + i for i in range(total_pages)]
    content_obj_ids = [3 + total_pages + i for i in range(total_pages)]

    kids_str = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    pages_obj = f"<< /Type /Pages /Kids [{kids_str}] /Count {total_pages} >>".encode("ascii")
    objects.append(catalog)
    objects.append(pages_obj)

    for i in range(total_pages):
        p_obj = f"""<<
  /Type /Page
  /Parent 2 0 R
  /Resources <<
    /Font <<
      /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>
      /F2 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
    >>
  >>
  /MediaBox [0 0 612 792]
  /Contents {content_obj_ids[i]} 0 R
>>""".encode("ascii")
        objects.append(p_obj)

    for p_cmds in pages:
        sdata = "".join(p_cmds).encode("latin-1")
        sobj = f"<< /Length {len(sdata)} >>\nstream\n".encode("ascii") + sdata + b"\nendstream"
        objects.append(sobj)

    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for i, obj in enumerate(objects):
        offsets.append(len(out))
        out.extend(f"{i+1} 0 obj\n".encode("ascii"))
        out.extend(obj)
        out.extend(b"\nendobj\n")

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects)+1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    trailer = f"""trailer
<<
  /Size {len(objects)+1}
  /Root 1 0 R
>>
startxref
{xref_pos}
%%EOF""".encode("ascii")
    out.extend(trailer)
    return bytes(out)


@router.get("/export/pdf")
async def export_claims_pdf():
    """
    Exports all tracked claims as a downloadable PDF dossier.
    """
    claims = list(claims_collection.find({}, {"_id": 0}))
    total_claims = len(claims)
    fake_claims = sum(1 for c in claims if str(c.get("label", "")).lower() in ["fake", "false"] or c.get("credibility_score", 50) < 50)
    real_claims = total_claims - fake_claims
    clusters_count = clusters_collection.count_documents({})

    summary = {
        "total_claims_indexed": total_claims,
        "disinformation_claims": fake_claims,
        "verified_claims": real_claims,
        "active_narrative_clusters": clusters_count
    }

    pdf_bytes = build_pdf_document(claims, summary)
    filename = f"misinformation_report_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.pdf"
    return StreamingResponse(
        iter([pdf_bytes]),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/export/json")
async def export_claims_json():
    """
    Exports full database investigation claims as a downloadable JSON file.
    """
    claims = list(claims_collection.find({}, {"_id": 0}))
    data_str = json.dumps(claims, indent=2)
    filename = f"misinformation_dossier_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.json"
    return StreamingResponse(
        iter([data_str]),
        media_type="application/json",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
