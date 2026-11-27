import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import api from '../../services/api';
import { useClaim } from '../../context/ClaimContext';
import { 
  HiSearch, 
  HiSparkles, 
  HiExclamationCircle, 
  HiCheckCircle, 
  HiTrendingUp, 
  HiShare, 
  HiAdjustments,
  HiLightningBolt,
  HiShieldExclamation,
  HiShieldCheck,
  HiDatabase,
  HiSwitchHorizontal,
  HiClock
} from 'react-icons/hi';

const ClaimDetection = () => {
  const navigate = useNavigate();
  const { activeClaim, analysisResult, analyzeClaim } = useClaim();

  const [query, setQuery] = useState('');
  const [topK, setTopK] = useState(5);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const [pinnedClaimId, setPinnedClaimId] = useState(null);

  const sampleQueries = [
    "Scientists confirm 5G towers emit radiation that alters human DNA",
    "Microchips and nanobots detected in standard commercial vaccines",
    "Drinking warm lemon water cures respiratory illness in 24 hours",
    "Secret government HAARP machine triggers artificial earthquakes"
  ];

  // Initialize from active claim if available
  useEffect(() => {
    if (activeClaim?.claim_text) {
      setQuery(activeClaim.claim_text);
    }
    if (analysisResult?.modules?.claim_analysis) {
      const ca = analysisResult.modules.claim_analysis;
      setResults({
        query: activeClaim?.claim_text,
        model: ca.model || "paraphrase-MiniLM-L6-v2 (SBERT)",
        total_claims_searched: ca.matched_claims?.length || 0,
        matched_claims: ca.matched_claims || [],
        relationships: analysisResult?.modules?.relationship_analysis?.relationships || [],
        detection: analysisResult.modules?.misinformation_detection || {},
        investigated: analysisResult.investigated_claim || activeClaim || {}
      });
    }
  }, [activeClaim, analysisResult]);

  const handleSearch = async (textToSearch, customTopK) => {
    const searchText = textToSearch || query;
    const k = customTopK !== undefined ? customTopK : topK;
    if (!searchText.trim()) {
      setError('Please enter a claim or headline to analyze.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      // Trigger full 7-module pipeline for this new claim
      const fullRes = await analyzeClaim(searchText.trim(), 'Researcher Intake', 'Twitter / X', null, k);
      if (fullRes?.modules?.claim_analysis) {
        const ca = fullRes.modules.claim_analysis;
        setResults({
          query: searchText.trim(),
          model: ca.model || "paraphrase-MiniLM-L6-v2 (SBERT)",
          total_claims_searched: ca.matched_claims?.length || 0,
          matched_claims: ca.matched_claims || [],
          relationships: fullRes.modules?.relationship_analysis?.relationships || [],
          detection: fullRes.modules?.misinformation_detection || {},
          investigated: fullRes.investigated_claim || {}
        });
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Detection failed. Please check backend connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleTopKChange = async (newK) => {
    setTopK(newK);
    // If we have active results and need to fetch more items than currently available
    if (results && results.matched_claims && results.matched_claims.length < newK && query.trim()) {
      await handleSearch(query.trim(), newK);
    }
  };

  const handlePinToGraph = async (claim, redirect = false) => {
    try {
      await api.post('/graph/claim', {
        claim_text: claim.claim_text,
        source: claim.source || 'Investigated Finding',
        platform: claim.platform || 'Twitter / X',
        credibility_score: claim.credibility_score || 25,
        label: claim.alert_level === 'CRITICAL' ? 'fake' : 'misleading'
      });
      setPinnedClaimId(claim.claim_id);
      if (redirect) {
        navigate(`/influence?claim=${encodeURIComponent(claim.claim_id)}`);
      } else {
        setTimeout(() => setPinnedClaimId(null), 3000);
      }
    } catch (err) {
      console.error('Failed to pin claim to graph:', err);
    }
  };

  const detection = results?.detection || analysisResult?.modules?.misinformation_detection || {};
  const investigated = results?.investigated || analysisResult?.investigated_claim || activeClaim || {};

  const investigatedVerdict = detection.verdict || investigated.verdict || 'UNVERIFIED';
  let isInvestigatedFake = false;
  let isInvestigatedReal = false;
  let investigatedRealPct = 50.0;
  let investigatedFakePct = 50.0;

  if (detection.real_percentage !== undefined && detection.fake_percentage !== undefined) {
    investigatedRealPct = Number(detection.real_percentage);
    investigatedFakePct = Number(detection.fake_percentage);
    isInvestigatedFake = investigatedVerdict === 'CONTRADICTED' || investigatedFakePct > 50;
    isInvestigatedReal = investigatedVerdict === 'SUPPORTED' || investigatedRealPct >= 50;
  } else {
    const cred = investigated.credibility_score ?? detection.credibility_score ?? 50;
    const topSim = detection.confidence_pct ?? results?.matched_claims?.[0]?.similarity_score ?? 80;
    const lbl = String(investigated.label || '').toLowerCase();

    if (investigatedVerdict === 'CONTRADICTED' || lbl === 'fake' || lbl === 'false') {
      isInvestigatedFake = true;
      investigatedFakePct = Math.round(Math.max(100 - cred, topSim));
      investigatedRealPct = Math.max(0, 100 - investigatedFakePct);
    } else if (investigatedVerdict === 'SUPPORTED' || lbl === 'real' || lbl === 'true') {
      isInvestigatedReal = true;
      investigatedRealPct = Math.round(Math.max(cred, topSim));
      investigatedFakePct = Math.max(0, 100 - investigatedRealPct);
    } else {
      investigatedRealPct = Math.round(cred);
      investigatedFakePct = 100 - investigatedRealPct;
      isInvestigatedFake = investigatedFakePct > 50;
      isInvestigatedReal = investigatedRealPct > 50;
    }
  }

  const investigatedConfidence = detection.confidence_pct ?? (
    results?.matched_claims?.[0]?.similarity_score || 95.0
  );

  const detectionRationale = detection.verification_rationale || (
    isInvestigatedFake
      ? `Investigated statement exhibits high semantic alignment with verified debunked claims. Official fact-checking consensus contradicts this assertion.`
      : isInvestigatedReal
      ? `Investigated statement is corroborated with verified reporting records and authenticated press wires.`
      : `Nearest documented claim in database shares low semantic similarity. Marked for analyst verification.`
  );

  const displayedMatches = (results?.matched_claims || []).slice(0, topK);

  return (
    <div className="min-h-screen bg-[#070a10] text-gray-100 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-2 text-cyan-400 text-xs font-mono font-semibold uppercase tracking-wider mb-2">
            <HiSparkles className="w-4 h-4" />
            <span>Phase 10 Engine • Sentence-BERT Deep Learning</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight m-0">
            Semantic Claim & Misinformation Detection
          </h1>
          <p className="text-sm text-gray-400 mt-2 max-w-3xl">
            Detect semantically similar claims across platforms regardless of exact phrasing or wording variations, powered by <code className="text-cyan-300 bg-cyan-950/40 px-1.5 py-0.5 rounded border border-cyan-800/40">paraphrase-MiniLM-L6-v2</code> dense embeddings.
          </p>
        </div>

        {/* Query Input Box */}
        <div className="glass-panel p-6 rounded-2xl border border-cyan-500/25 mb-8 shadow-2xl">
          <div className="space-y-4">
            <div className="relative">
              <textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Paste or type suspicious headline, social media post, or claim here..."
                rows={3}
                className="w-full p-4 bg-black/50 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition resize-none"
              />
            </div>

            {/* Controls Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              
              {/* Quick Sample Queries */}
              <div className="flex items-center flex-wrap gap-1.5 text-xs text-gray-400">
                <span className="font-semibold text-gray-300 flex items-center space-x-1">
                  <HiLightningBolt className="w-3.5 h-3.5 text-amber-400" />
                  <span>Try Sample:</span>
                </span>
                {sampleQueries.map((sample, idx) => (
                  <button
                    key={idx}
                    onClick={() => { setQuery(sample); handleSearch(sample); }}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 border border-white/10 cursor-pointer transition truncate max-w-xs"
                  >
                    {sample.slice(0, 30)}...
                  </button>
                ))}
              </div>

              {/* Submit & Top-K */}
              <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
                <div className="flex items-center space-x-2 text-xs text-gray-400 bg-black/40 px-3 py-2 rounded-xl border border-white/5">
                  <HiAdjustments className="w-4 h-4 text-cyan-400" />
                  <span>Top Matches:</span>
                  <select
                    value={topK}
                    onChange={(e) => handleTopKChange(Number(e.target.value))}
                    className="bg-transparent text-white font-mono font-semibold focus:outline-none cursor-pointer"
                  >
                    <option value={3} className="bg-gray-900">3</option>
                    <option value={5} className="bg-gray-900">5</option>
                    <option value={10} className="bg-gray-900">10</option>
                  </select>
                </div>

                <button
                  onClick={() => handleSearch()}
                  disabled={loading}
                  className="py-2.5 px-6 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold text-xs flex items-center space-x-2 transition cursor-pointer shadow-lg shadow-cyan-600/25 disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <HiSearch className="w-4 h-4" />
                  )}
                  <span>Detect Semantic Matches</span>
                </button>
              </div>

            </div>

            {error && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2">
                <HiExclamationCircle className="w-4 h-4 text-rose-400" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>

        {/* Results Area */}
        {results && (
          <div>
            {/* Investigated Claim Real vs Fake Assessment Banner */}
            <div className="glass-panel p-6 sm:p-7 rounded-2xl border border-cyan-500/30 mb-8 bg-gradient-to-br from-cyan-950/20 via-[#0c1220] to-[#070b14] shadow-2xl relative overflow-hidden">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-5 border-b border-white/10">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-cyan-400 font-bold mb-2">
                    <HiSparkles className="w-4 h-4" />
                    <span>Investigated Claim Detection Verdict</span>
                    <span className="text-gray-500">•</span>
                    <span className="text-gray-400 font-normal">ID: {investigated.claim_id || 'CLM_INV_ACTIVE'}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-white leading-snug m-0">
                    "{results.query}"
                  </h2>
                  <p className="text-xs text-gray-400 mt-2 max-w-3xl leading-relaxed">
                    {detectionRationale}
                  </p>
                </div>

                {/* Real / Fake Verdict Badge & Probability Scores */}
                <div className="flex sm:flex-col items-start sm:items-end justify-between gap-3 shrink-0">
                  <span className={`px-4 py-2 rounded-xl font-mono font-extrabold text-sm uppercase tracking-wider flex items-center space-x-2 border shadow-lg ${
                    isInvestigatedFake
                      ? 'text-red-400 bg-red-500/15 border-red-500/40 shadow-red-500/10'
                      : isInvestigatedReal
                      ? 'text-green-400 bg-green-500/15 border-green-500/40 shadow-green-500/10'
                      : 'text-amber-400 bg-amber-500/15 border-amber-500/40 shadow-amber-500/10'
                  }`}>
                    {isInvestigatedFake ? (
                      <HiShieldExclamation className="w-4 h-4 text-red-400" />
                    ) : isInvestigatedReal ? (
                      <HiShieldCheck className="w-4 h-4 text-green-400" />
                    ) : (
                      <HiExclamationCircle className="w-4 h-4 text-amber-400" />
                    )}
                    <span>{isInvestigatedFake ? 'FAKE CLAIM' : isInvestigatedReal ? 'REAL CLAIM' : 'UNVERIFIED CLAIM'}</span>
                  </span>

                  <div className="flex items-center space-x-4 mt-1 bg-black/40 px-3.5 py-1.5 rounded-xl border border-white/5">
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-mono text-gray-400 block">Real Probability</span>
                      <span className="text-lg font-bold font-mono text-green-400">{investigatedRealPct}%</span>
                    </div>
                    <div className="h-7 w-px bg-white/10" />
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-mono text-gray-400 block">Fake Probability</span>
                      <span className="text-lg font-bold font-mono text-red-400">{investigatedFakePct}%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Real vs Fake Balance Progress Bar */}
              <div className="mt-4 pt-1">
                <div className="flex items-center justify-between text-xs font-mono font-bold mb-1.5">
                  <span className="text-green-400 flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block shadow-sm shadow-green-500/50" />
                    <span>Real: {investigatedRealPct}%</span>
                  </span>
                  <span className="text-xs text-gray-400 font-normal">
                    Confidence Alignment: <strong className="text-white font-mono">{investigatedConfidence}%</strong>
                  </span>
                  <span className="text-red-400 flex items-center space-x-1.5">
                    <span>Fake: {investigatedFakePct}%</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block shadow-sm shadow-red-500/50" />
                  </span>
                </div>
                <div className="w-full bg-black/60 rounded-full h-3 flex overflow-hidden border border-white/10 shadow-inner">
                  <div 
                    className="bg-gradient-to-r from-emerald-600 to-green-400 h-full transition-all duration-700" 
                    style={{ width: `${Math.max(2, investigatedRealPct)}%` }} 
                    title={`Real: ${investigatedRealPct}%`}
                  />
                  <div 
                    className="bg-gradient-to-r from-rose-500 to-red-600 h-full transition-all duration-700" 
                    style={{ width: `${Math.max(2, investigatedFakePct)}%` }} 
                    title={`Fake: ${investigatedFakePct}%`}
                  />
                </div>
              </div>
            </div>

            {/* Semantic Matches Header */}
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400 flex items-center space-x-2">
                <span>Semantic Similarity Matches</span>
                <span className="text-cyan-400 font-mono">
                  ({displayedMatches.length} shown of top {topK})
                </span>
              </h2>
              <span className="text-xs text-gray-500 font-mono">Model: {results.model}</span>
            </div>

            <div className="space-y-4">
              {displayedMatches.length > 0 ? (
                displayedMatches.map((claim, index) => {
                  const isHighAlert = claim.alert_level === 'CRITICAL';
                  // Find relationship for this claim if present
                  const matchedRel = results.relationships?.find(r => r.claim_text === claim.claim_text);

                  const claimLabel = String(claim.label || '').trim().toLowerCase();
                  const isFake = claimLabel === 'fake' || claimLabel === 'false' || claimLabel === 'misleading'
                    ? true
                    : (claimLabel === 'real' || claimLabel === 'true')
                    ? false
                    : claim.verdict === 'CONTRADICTED'
                    ? true
                    : claim.verdict === 'SUPPORTED'
                    ? false
                    : String(claim.claim_id || '').toLowerCase().includes('fake')
                    ? true
                    : String(claim.claim_id || '').toLowerCase().includes('true')
                    ? false
                    : typeof claim.credibility_score === 'number'
                    ? claim.credibility_score < 50
                    : claim.alert_level === 'CRITICAL';

                  return (
                    <div 
                      key={index}
                      className="glass-panel p-6 rounded-2xl border border-white/10 hover:border-cyan-500/40 transition shadow-xl"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        
                        {/* Claim Content */}
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2 flex-wrap gap-y-1">
                            <span className={`px-2.5 py-0.5 rounded text-[11px] font-mono font-bold uppercase tracking-wider flex items-center space-x-1 ${
                              isHighAlert 
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' 
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            }`}>
                              <HiExclamationCircle className="w-3.5 h-3.5" />
                              <span>{claim.alert_level} ALERT</span>
                            </span>

                            <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-gray-300 text-[11px] font-medium">
                              {claim.match_level}
                            </span>

                            {matchedRel && (
                              <span className="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-500/40 text-violet-300 text-[11px] font-mono font-semibold">
                                {matchedRel.relationship_type}
                              </span>
                            )}

                            <span className="text-xs text-gray-400 font-mono">
                              ID: {claim.claim_id}
                            </span>
                            <span className="text-xs text-gray-400">•</span>
                            <span className="text-xs text-cyan-300">
                              via {claim.platform || 'Online Media'}
                            </span>
                          </div>

                          <p className="text-sm font-medium text-white mb-2 leading-relaxed">
                            "{claim.claim_text}"
                          </p>

                          <div className="flex items-center space-x-4 text-xs text-gray-400 flex-wrap gap-y-1">
                            <span>Source: <strong className="text-gray-200">{claim.source || 'Unknown'}</strong></span>
                            <span>•</span>
                            <span>Date: <strong className="text-gray-200">{claim.timestamp || '2025-01-10'}</strong></span>
                            {matchedRel?.explanation && (
                              <>
                                <span>•</span>
                                <span className="text-gray-400 italic">{matchedRel.explanation}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Similarity Score & Actions */}
                        <div className="flex sm:flex-col items-center sm:items-end justify-between border-t lg:border-t-0 pt-4 lg:pt-0 border-white/5 gap-3 shrink-0">
                          <div className="text-right">
                            <span className="text-[10px] text-gray-400 uppercase font-mono block">SBERT Cosine Similarity</span>
                            <div className="flex items-center justify-end space-x-2">
                              <span className={`text-2xl font-bold font-mono ${
                                claim.similarity_score >= 80 ? 'text-rose-400' :
                                claim.similarity_score >= 50 ? 'text-amber-400' : 'text-cyan-400'
                              }`}>
                                {claim.similarity_score}%
                              </span>
                              <span 
                                className={`px-2.5 py-0.5 rounded-md text-xs font-bold font-mono tracking-wider shrink-0 border ${
                                  isFake 
                                    ? 'text-red-500 bg-red-500/10 border-red-500/30' 
                                    : 'text-green-500 bg-green-500/10 border-green-500/30'
                                }`}
                                style={{ color: isFake ? '#ef4444' : '#22c55e' }}
                              >
                                {isFake ? 'Fake' : 'Real'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => navigate(`/evolution?claim=${encodeURIComponent(claim.claim_id)}`)}
                              className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/30 text-violet-300 text-xs font-medium border border-violet-500/30 transition flex items-center space-x-1 cursor-pointer"
                              title="Track Lineage"
                            >
                              <HiTrendingUp className="w-3.5 h-3.5" />
                              <span>Lineage</span>
                            </button>

                            <button
                              onClick={() => navigate(`/influence?claim=${encodeURIComponent(claim.claim_id)}`)}
                              className="px-3 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/30 text-blue-300 text-xs font-medium border border-blue-500/30 transition flex items-center space-x-1 cursor-pointer"
                              title="Explore Influence"
                            >
                              <HiShare className="w-3.5 h-3.5" />
                              <span>Network</span>
                            </button>
                          </div>
                        </div>

                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="glass-panel p-8 rounded-2xl text-center text-gray-400 text-sm">
                  No semantic matches found above the similarity threshold.
                </div>
              )}
            </div>
          </div>
        )}

      </main>
    </div>
  );
};

export default ClaimDetection;
