import React, { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import api from '../../services/api';
import { useClaim } from '../../context/ClaimContext';
import { 
  HiDocumentDownload, 
  HiDocumentText, 
  HiShieldExclamation, 
  HiShieldCheck,
  HiSearch, 
  HiFilter,
  HiClock,
  HiCheckCircle,
  HiExclamation,
  HiSparkles
} from 'react-icons/hi';

const ReportsExport = () => {
  const { activeClaim, analysisResult } = useClaim();

  const [report, setReport] = useState(null);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [exporting, setExporting] = useState(null);

  const fetchReport = async () => {
    try {
      const [repResp, claimsResp] = await Promise.all([
        api.get('/reports/summary'),
        api.get('/detection/claims?limit=100')
      ]);
      setReport(repResp.data);
      setClaims(claimsResp.data.claims || []);
    } catch (err) {
      console.error('Failed to load report dossier:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  // Helper functions for client-side PDF generation
  const escapePdf = (str) => {
    if (!str) return '';
    return String(str)
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/[^\x20-\x7E]/g, ' ');
  };

  const wrapPdfText = (str, maxChars = 75) => {
    const words = String(str).split(' ');
    const lines = [];
    let curr = [];
    let len = 0;
    for (const w of words) {
      if (len + w.length + 1 <= maxChars) {
        curr.push(w);
        len += w.length + 1;
      } else {
        if (curr.length) lines.push(curr.join(' '));
        curr = [w];
        len = w.length;
      }
    }
    if (curr.length) lines.push(curr.join(' '));
    return lines.length ? lines : [''];
  };

  const buildPdfBlob = (pagesCommands) => {
    const numPages = pagesCommands.length;
    const pageObjIds = Array.from({ length: numPages }, (_, i) => 3 + i);
    const contentObjIds = Array.from({ length: numPages }, (_, i) => 3 + numPages + i);

    const objects = [];
    objects.push('<< /Type /Catalog /Pages 2 0 R >>');
    objects.push('<< /Type /Pages /Kids [' + pageObjIds.map(id => id + ' 0 R').join(' ') + '] /Count ' + numPages + ' >>');

    for (let i = 0; i < numPages; i++) {
      objects.push(
        '<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> /F2 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> /MediaBox [0 0 612 792] /Contents ' +
          contentObjIds[i] +
          ' 0 R >>'
      );
    }

    for (let i = 0; i < numPages; i++) {
      const s = pagesCommands[i];
      objects.push('<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream');
    }

    let out = '%PDF-1.4\n';
    const offsets = [];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(out.length);
      out += (i + 1) + ' 0 obj\n' + objects[i] + '\nendobj\n';
    }

    const xrefPos = out.length;
    out += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
    for (let i = 0; i < offsets.length; i++) {
      out += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }

    out += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF';

    const buf = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) {
      buf[i] = out.charCodeAt(i) & 0xff;
    }
    return new Blob([buf], { type: 'application/pdf' });
  };

  const generateActiveClaimPDF = (claimData) => {
    const inv = claimData?.investigated_claim || {};
    const det = claimData?.modules?.misinformation_detection || {};
    const evo = claimData?.modules?.evolution_lineage || {};
    const inf = claimData?.modules?.influence_analysis || {};

    const cmds = [];
    // Header Box
    cmds.push('0.03 0.05 0.09 rg\n40 705 532 50 re\nf\n');
    cmds.push('0.06 0.71 0.83 RG\n40 705 532 50 re\nS\n');
    cmds.push(`BT\n/F1 14 Tf\n0.06 0.71 0.83 rg\n1 0 0 1 52 735 Tm\n(${escapePdf("INVESTIGATION DOSSIER: ACTIVE CLAIM REPORT")}) Tj\nET\n`);
    cmds.push(`BT\n/F2 9 Tf\n0.75 0.75 0.80 rg\n1 0 0 1 52 717 Tm\n(${escapePdf("AI-Anchored Semantic Analysis and Multi-Tier Propagation Intelligence")}) Tj\nET\n`);

    // Claim statement box
    cmds.push('0.07 0.10 0.16 rg\n40 595 532 95 re\nf\n');
    cmds.push('0.20 0.25 0.35 RG\n40 595 532 95 re\nS\n');
    const cid = inv.claim_id || 'N/A';
    const src = inv.source || 'Intake';
    const plat = inv.platform || 'Twitter / X';
    cmds.push(`BT\n/F1 9 Tf\n0.30 0.75 0.95 rg\n1 0 0 1 52 675 Tm\n(${escapePdf(`INVESTIGATED CLAIM ID: ${cid}   |   PLATFORM: ${plat}   |   SOURCE: ${src}`)}) Tj\nET\n`);

    const ctext = inv.claim_text || '';
    const clines = wrapPdfText(`"${ctext}"`, 75);
    let cy = 658;
    for (const l of clines.slice(0, 3)) {
      cmds.push(`BT\n/F1 10 Tf\n1.0 1.0 1.0 rg\n1 0 0 1 52 ${cy} Tm\n(${escapePdf(l)}) Tj\nET\n`);
      cy -= 13;
    }

    // Verification Verdict Box
    const verdict = det.verdict || 'UNVERIFIED';
    const isFake = verdict === 'CONTRADICTED';
    const vRgb = isFake ? '0.90 0.20 0.25' : (verdict === 'SUPPORTED' ? '0.15 0.75 0.35' : '0.95 0.60 0.10');
    cmds.push('0.05 0.08 0.13 rg\n40 450 532 130 re\nf\n');
    cmds.push('0.18 0.22 0.30 RG\n40 450 532 130 re\nS\n');
    cmds.push(`BT\n/F1 11 Tf\n${vRgb} rg\n1 0 0 1 52 562 Tm\n(VERIFICATION VERDICT: ${escapePdf(verdict)}) Tj\nET\n`);
    const cred = inv.credibility_score ?? 50;
    cmds.push(`BT\n/F1 10 Tf\n0.06 0.71 0.83 rg\n1 0 0 1 380 562 Tm\n(Credibility: ${cred}/100) Tj\nET\n`);

    cmds.push(`BT\n/F1 9 Tf\n0.80 0.85 0.90 rg\n1 0 0 1 52 542 Tm\n(Verification Rationale:) Tj\nET\n`);
    const rat = det.verification_rationale || 'Analysis completed.';
    const rlines = wrapPdfText(rat, 78);
    let ry = 527;
    for (const rl of rlines.slice(0, 4)) {
      cmds.push(`BT\n/F2 8.5 Tf\n0.75 0.75 0.80 rg\n1 0 0 1 52 ${ry} Tm\n(${escapePdf(rl)}) Tj\nET\n`);
      ry -= 11;
    }

    // Propagation & Lineage Box
    cmds.push('0.05 0.08 0.13 rg\n40 330 532 105 re\nf\n');
    cmds.push('0.18 0.22 0.30 RG\n40 330 532 105 re\nS\n');
    cmds.push(`BT\n/F1 10 Tf\n0.95 0.60 0.10 rg\n1 0 0 1 52 418 Tm\n(EVOLUTION LINEAGE AND INFLUENCE ANALYSIS) Tj\nET\n`);

    const mutStages = evo.total_mutations_tracked || 1;
    const drift = evo.overall_semantic_drift || '0.0%';
    const reach = inf.propagation_reach_estimate || 'N/A';
    const influencer = inf.top_influencers?.[0]?.name || 'N/A';

    cmds.push(`BT\n/F2 9 Tf\n0.90 0.90 0.95 rg\n1 0 0 1 52 398 Tm\n(${escapePdf(`Total Mutation Stages: ${mutStages}   |   Max Semantic Drift: ${drift}`)}) Tj\nET\n`);
    cmds.push(`BT\n/F2 9 Tf\n0.90 0.90 0.95 rg\n1 0 0 1 52 380 Tm\n(${escapePdf(`Estimated Network Reach: ${reach}   |   Top Influential Spreader: ${influencer}`)}) Tj\nET\n`);
    cmds.push(`BT\n/F2 8 Tf\n0.50 0.55 0.60 rg\n1 0 0 1 52 355 Tm\n(${escapePdf("Classification engine: paraphrase-MiniLM-L6-v2 (SBERT) + HDBSCAN Density Clustering")}) Tj\nET\n`);

    // Footer
    cmds.push('0.75 0.75 0.80 RG\n40 42 532 0.75 re\nS\n');
    cmds.push(`BT\n/F2 8 Tf\n0.45 0.45 0.50 rg\n1 0 0 1 40 30 Tm\n(AI Misinformation Tracker  |  Active Claim Intelligence Dossier  |  Page 1 of 1) Tj\nET\n`);

    return buildPdfBlob([cmds.join('')]);
  };

  const generateAllClaimsPDF = (claimsList, summary) => {
    const pages = [];
    let currentCmds = [];
    let y = 740;
    let pageNum = 1;

    const flushPage = () => {
      currentCmds.push('0.75 0.75 0.80 RG\n40 42 532 0.75 re\nS\n');
      currentCmds.push(`BT\n/F2 8 Tf\n0.45 0.45 0.50 rg\n1 0 0 1 40 30 Tm\n(AI Misinformation Tracker  |  Phase 15 Intelligence Dossier  |  Page ${pageNum}) Tj\nET\n`);
      pages.push(currentCmds.join(''));
      currentCmds = [];
      pageNum++;
      y = 740;
    };

    // Header on Page 1
    currentCmds.push('0.03 0.05 0.09 rg\n40 705 532 50 re\nf\n');
    currentCmds.push('0.06 0.71 0.83 RG\n40 705 532 50 re\nS\n');
    currentCmds.push(`BT\n/F1 15 Tf\n0.06 0.71 0.83 rg\n1 0 0 1 52 735 Tm\n(${escapePdf("AI MISINFORMATION TRACKER - INVESTIGATION DOSSIER")}) Tj\nET\n`);
    const timeStr = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    currentCmds.push(`BT\n/F2 9 Tf\n0.75 0.75 0.80 rg\n1 0 0 1 52 717 Tm\n(${escapePdf(`Confidential Threat Intelligence Briefing  |  Generated: ${timeStr}`)}) Tj\nET\n`);
    y = 685;

    if (summary) {
      currentCmds.push('0.07 0.10 0.16 rg\n40 625 532 52 re\nf\n');
      currentCmds.push('0.20 0.25 0.35 RG\n40 625 532 52 re\nS\n');
      currentCmds.push(`BT\n/F1 10 Tf\n1.0 1.0 1.0 rg\n1 0 0 1 52 660 Tm\n(${escapePdf("DATABASE SUMMARY OVERVIEW")}) Tj\nET\n`);
      const statsLine = `Total Claims: ${summary.total_claims_indexed || claimsList.length}   |   Disinformation: ${summary.disinformation_claims || 0}   |   Verified Real: ${summary.verified_claims || 0}   |   Clusters: ${summary.active_narrative_clusters || 0}`;
      currentCmds.push(`BT\n/F2 9 Tf\n0.80 0.85 0.90 rg\n1 0 0 1 52 642 Tm\n(${escapePdf(statsLine)}) Tj\nET\n`);
      y = 605;
    }

    currentCmds.push(`BT\n/F1 11 Tf\n0.95 0.60 0.10 rg\n1 0 0 1 40 ${y} Tm\n(${escapePdf("INDEXED INVESTIGATION FINDINGS & CLAIMS")}) Tj\nET\n`);
    y -= 18;

    for (let i = 0; i < claimsList.length; i++) {
      const c = claimsList[i];
      const claimText = c.claim_text || 'N/A';
      const textLines = wrapPdfText(`"${claimText}"`, 78);
      const blockH = 36 + textLines.length * 12;

      if (y - blockH < 60) {
        flushPage();
      }

      const isFake = String(c.label || '').toLowerCase() === 'fake' || (c.credibility_score !== undefined && c.credibility_score < 50);
      const lblText = isFake ? 'FAKE' : 'REAL';
      const lblRgb = isFake ? '0.90 0.20 0.25' : '0.15 0.75 0.35';

      currentCmds.push(`0.05 0.08 0.13 rg\n40 ${y - blockH + 10} 532 ${blockH - 4} re\nf\n`);
      currentCmds.push(`0.18 0.22 0.30 RG\n40 ${y - blockH + 10} 532 ${blockH - 4} re\nS\n`);

      const topLineY = y - 6;
      const cid = c.claim_id || `CLM_${i + 1}`;
      const cred = c.credibility_score ?? 50;
      const plat = c.platform || 'Media';
      currentCmds.push(`BT\n/F1 9 Tf\n0.30 0.75 0.95 rg\n1 0 0 1 50 ${topLineY} Tm\n(${escapePdf(cid)}) Tj\nET\n`);
      currentCmds.push(`BT\n/F1 9 Tf\n${lblRgb} rg\n1 0 0 1 140 ${topLineY} Tm\n([${lblText}]) Tj\nET\n`);
      currentCmds.push(`BT\n/F2 9 Tf\n0.80 0.80 0.85 rg\n1 0 0 1 190 ${topLineY} Tm\n(${escapePdf(`Credibility: ${cred}/100   •   Platform: ${plat}`)}) Tj\nET\n`);

      let lineY = topLineY - 14;
      for (const l of textLines) {
        currentCmds.push(`BT\n/F2 9 Tf\n1.0 1.0 1.0 rg\n1 0 0 1 50 ${lineY} Tm\n(${escapePdf(l)}) Tj\nET\n`);
        lineY -= 12;
      }

      const src = c.source || 'Unknown';
      const cat = c.category || 'General';
      const dt = c.timestamp || '2025-01-10';
      const metaStr = `Source: ${src}   |   Category: ${cat}   |   Date: ${dt}`;
      currentCmds.push(`BT\n/F2 8 Tf\n0.55 0.60 0.65 rg\n1 0 0 1 50 ${lineY} Tm\n(${escapePdf(metaStr)}) Tj\nET\n`);

      y -= blockH + 8;
    }

    flushPage();
    return buildPdfBlob(pages);
  };

  // Export Entire Database CSV
  const handleExportCSV = async () => {
    try {
      setExporting('csv');
      const resp = await api.get('/reports/export/csv', { responseType: 'blob' });
      const blob = new Blob([resp.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `misinformation_report_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('CSV direct download failed, trying fallback URL:', err);
      const token = localStorage.getItem('token');
      window.open(`http://127.0.0.1:8000/reports/export/csv?token=${token}`, '_blank');
    } finally {
      setExporting(null);
    }
  };

  // Export Entire Database PDF
  const handleExportPDF = async () => {
    try {
      setExporting('pdf');
      const resp = await api.get('/reports/export/pdf', { responseType: 'blob' });
      const blob = new Blob([resp.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `misinformation_report_${new Date().toISOString().slice(0, 10)}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF backend export failed, generating client PDF fallback:', err);
      const pdfBlob = generateAllClaimsPDF(claims, report?.summary);
      const url = window.URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `misinformation_report_${new Date().toISOString().slice(0, 10)}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setExporting(null);
    }
  };

  // Export Active Investigated Claim Dossier (PDF)
  const handleExportActiveClaimPDF = () => {
    if (!analysisResult) return;
    const inv = analysisResult.investigated_claim || {};
    const pdfBlob = generateActiveClaimPDF(analysisResult);
    const url = window.URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `investigated_claim_${inv.claim_id || 'dossier'}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  // Export Active Investigated Claim Summary (CSV)
  const handleExportActiveClaimCSV = () => {
    if (!analysisResult) return;
    const inv = analysisResult.investigated_claim || {};
    const det = analysisResult.modules?.misinformation_detection || {};
    const evo = analysisResult.modules?.evolution_lineage || {};
    const inf = analysisResult.modules?.influence_analysis || {};

    const csvContent = [
      "Field,Value",
      `"Claim ID","${inv.claim_id || ''}"`,
      `"Claim Text","${(inv.claim_text || '').replace(/"/g, '""')}"`,
      `"Source","${inv.source || ''}"`,
      `"Platform","${inv.platform || ''}"`,
      `"Credibility Score","${inv.credibility_score ?? 50}"`,
      `"Verification Verdict","${det.verdict || 'UNVERIFIED'}"`,
      `"Total Mutation Stages","${evo.total_mutations_tracked || 1}"`,
      `"Max Semantic Drift","${evo.overall_semantic_drift || '0.0%'}"`,
      `"Top Influential Spreader","${inf.top_influencers?.[0]?.name || 'N/A'}"`,
      `"Estimated Reach","${inf.propagation_reach_estimate || 'N/A'}"`,
      `"Verification Rationale","${(det.verification_rationale || '').replace(/"/g, '""')}"`
    ].join("\n");

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `investigated_claim_${inv.claim_id || 'summary'}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const filteredClaims = claims.filter(c => {
    const matchesSearch = c.claim_text?.toLowerCase().includes(search.toLowerCase()) ||
                          c.source?.toLowerCase().includes(search.toLowerCase());
    const matchesCat = filterCat === 'all' || c.category === filterCat;
    return matchesSearch && matchesCat;
  });

  const summary = report?.summary || {};
  const activeVerdict = analysisResult?.modules?.misinformation_detection?.verdict || 'UNVERIFIED';

  return (
    <div className="min-h-screen bg-[#070a10] text-gray-100 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header & Export Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center space-x-2 text-amber-400 text-xs font-mono font-semibold uppercase tracking-wider mb-2">
              <HiDocumentDownload className="w-4 h-4" />
              <span>Phase 15 Engine • Fact-Checking Dossier & Data Export</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight m-0">
              Investigation Reports & Data Export
            </h1>
            <p className="text-sm text-gray-400 mt-1 max-w-2xl">
              Download comprehensive intelligence packages and fact-checking dossiers formatted in CSV and PDF formats.
            </p>
          </div>

          <div className="flex items-center space-x-2.5 flex-wrap gap-y-2">
            <button
              onClick={handleExportCSV}
              disabled={exporting !== null}
              className="px-3.5 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center space-x-1.5 cursor-pointer transition shadow-sm disabled:opacity-50"
            >
              {exporting === 'csv' ? (
                <div className="w-3.5 h-3.5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <HiDocumentDownload className="w-4 h-4" />
              )}
              <span>Export All CSV</span>
            </button>

            <button
              onClick={handleExportPDF}
              disabled={exporting !== null}
              className="px-3.5 py-2 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center space-x-1.5 cursor-pointer transition shadow-sm disabled:opacity-50"
            >
              {exporting === 'pdf' ? (
                <div className="w-3.5 h-3.5 border-2 border-rose-400 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <HiDocumentText className="w-4 h-4" />
              )}
              <span>Export All PDF</span>
            </button>
          </div>
        </div>

        {/* ACTIVE INVESTIGATED CLAIM DOSSIER CARD */}
        {activeClaim && (
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-cyan-500/30 mb-8 bg-gradient-to-br from-cyan-950/30 via-[#0a1120] to-[#060a12] shadow-2xl relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10 mb-6">
              <div>
                <div className="flex items-center space-x-2 text-xs font-mono uppercase text-cyan-400 font-bold mb-1">
                  <HiSparkles className="w-4 h-4" />
                  <span>Synchronized Active Claim Dossier</span>
                </div>
                <h2 className="text-xl font-bold text-white m-0">
                  "{activeClaim.claim_text}"
                </h2>
                <div className="flex items-center space-x-3 text-xs text-gray-400 mt-1 font-mono">
                  <span>ID: <strong className="text-gray-200">{activeClaim.claim_id}</strong></span>
                  <span>•</span>
                  <span>Source: <strong className="text-gray-200">{activeClaim.source}</strong></span>
                  <span>•</span>
                  <span>Platform: <strong className="text-gray-200">{activeClaim.platform}</strong></span>
                </div>
              </div>

              {/* Status Pill & Score */}
              <div className="flex items-center space-x-3 shrink-0">
                <span className={`px-3 py-1 rounded-full font-mono font-bold text-xs uppercase flex items-center space-x-1 ${
                  activeVerdict === 'CONTRADICTED' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
                  activeVerdict === 'SUPPORTED' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
                  'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}>
                  <HiShieldCheck className="w-4 h-4" />
                  <span>{activeVerdict}</span>
                </span>
                <span className="text-lg font-bold font-mono text-cyan-300">
                  {activeClaim.credibility_score ?? 50} <span className="text-xs text-gray-500">/ 100</span>
                </span>
              </div>
            </div>

            {/* Quick Export Actions for Active Claim */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
              <span className="text-xs text-gray-400">
                Generate an intelligence package for this specific investigated claim:
              </span>
              <div className="flex items-center space-x-3 w-full sm:w-auto">
                <button
                  onClick={handleExportActiveClaimCSV}
                  className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center justify-center space-x-1.5 cursor-pointer transition shadow-sm"
                >
                  <HiDocumentDownload className="w-4 h-4" />
                  <span>Download Claim CSV</span>
                </button>
                <button
                  onClick={handleExportActiveClaimPDF}
                  className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center justify-center space-x-1.5 cursor-pointer transition shadow-sm"
                >
                  <HiDocumentText className="w-4 h-4" />
                  <span>Download Claim PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Database Overview Summary Card */}
        <div className="glass-panel p-6 sm:p-8 rounded-2xl border border-amber-500/30 mb-8 shadow-2xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10 mb-6">
            <div>
              <span className="text-xs font-mono text-gray-400 block">Overall Report Identifier</span>
              <span className="text-lg font-bold font-mono text-white">{report?.report_id || 'REP_ACTIVE'}</span>
            </div>

            <div className="flex items-center space-x-3">
              <span className="text-xs text-gray-400 font-mono">System Threat Level:</span>
              <span className="px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 font-mono font-bold text-xs uppercase flex items-center space-x-1">
                <HiShieldExclamation className="w-4 h-4" />
                <span>{summary.system_threat_level || 'ELEVATED'}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-black/40 p-4 rounded-xl border border-white/5">
              <span className="text-xs text-gray-400 block">Total Claims Indexed</span>
              <span className="text-2xl font-bold font-mono text-white mt-1 block">
                {summary.total_claims_indexed ?? '...'}
              </span>
            </div>
            <div className="bg-black/40 p-4 rounded-xl border border-white/5">
              <span className="text-xs text-gray-400 block">Disinformation Identified</span>
              <span className="text-2xl font-bold font-mono text-rose-400 mt-1 block">
                {summary.disinformation_claims ?? '...'}
              </span>
            </div>
            <div className="bg-black/40 p-4 rounded-xl border border-white/5">
              <span className="text-xs text-gray-400 block">Verified Real News</span>
              <span className="text-2xl font-bold font-mono text-emerald-400 mt-1 block">
                {summary.verified_claims ?? '...'}
              </span>
            </div>
            <div className="bg-black/40 p-4 rounded-xl border border-white/5">
              <span className="text-xs text-gray-400 block">Identified Clusters</span>
              <span className="text-2xl font-bold font-mono text-amber-400 mt-1 block">
                {summary.active_narrative_clusters ?? '...'}
              </span>
            </div>
          </div>
        </div>

        {/* Search & Filter Claims */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
          <div className="relative w-full sm:w-80">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
              <HiSearch className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dossier claims..."
              className="w-full pl-9 pr-3 py-2 bg-black/40 border border-white/10 rounded-xl text-white text-xs placeholder-gray-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex items-center space-x-2 text-xs text-gray-400 self-end sm:self-auto">
            <HiFilter className="w-4 h-4 text-amber-400" />
            <span>Category:</span>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="bg-black/40 border border-white/10 text-white rounded-lg px-2 py-1 focus:outline-none text-xs"
            >
              <option value="all">All Categories</option>
              <option value="Health">Health</option>
              <option value="Conspiracy">Conspiracy</option>
              <option value="Politics">Politics</option>
              <option value="Investigated Claim">Investigated Claim</option>
              <option value="General">General</option>
            </select>
          </div>
        </div>

        {/* Claims Table */}
        <div className="glass-panel rounded-2xl overflow-hidden border border-white/10">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 border-b border-white/10 text-gray-400 font-mono uppercase">
                <tr>
                  <th className="p-4">ID</th>
                  <th className="p-4">Claim Statement</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Origin Dataset</th>
                  <th className="p-4">Platform</th>
                  <th className="p-4">Credibility</th>
                  <th className="p-4">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredClaims.map((claim, idx) => (
                  <tr key={idx} className="hover:bg-white/5 transition">
                    <td className="p-4 font-mono text-cyan-400 font-bold">{claim.claim_id}</td>
                    <td className="p-4 font-medium text-white max-w-md truncate">{claim.claim_text}</td>
                    <td className="p-4 font-mono text-gray-300">{claim.category || 'General'}</td>
                    <td className="p-4 font-mono text-gray-400">{claim.dataset_origin || 'Indexed'}</td>
                    <td className="p-4 text-gray-300">{claim.platform}</td>
                    <td className="p-4 font-mono font-bold text-amber-400">{claim.credibility_score} / 100</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                        claim.label === 'fake' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}>
                        {claim.label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </main>
    </div>
  );
};

export default ReportsExport;
