import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import authService from '../../services/authService';
import { useClaim } from '../../context/ClaimContext';
import { 
  HiAcademicCap, 
  HiSearch, 
  HiSparkles, 
  HiTrendingUp, 
  HiShare, 
  HiDocumentDownload, 
  HiCheckCircle,
  HiExclamation,
  HiClock,
  HiRefresh,
  HiArrowSmRight,
  HiShieldCheck,
  HiDatabase,
  HiChevronRight,
  HiX
} from 'react-icons/hi';

const UserDashboard = () => {
  const navigate = useNavigate();
  const { activeClaim, analysisResult, loading: analyzing, selectClaim, clearActiveClaim } = useClaim();
  
  const [overview, setOverview] = useState(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activatedMsg, setActivatedMsg] = useState('');

  const fetchOverview = async () => {
    try {
      const data = await authService.getUserOverview();
      setOverview(data);
    } catch (err) {
      console.error('Failed to fetch researcher overview:', err);
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleClaimSelect = async (claim) => {
    await selectClaim(claim);
    setActivatedMsg(`Claim "${claim.claim_text.slice(0, 45)}..." activated across all research modules.`);
    setTimeout(() => setActivatedMsg(''), 5000);
  };

  const claims = overview?.recent_claims || [];
  const filteredClaims = claims.filter(c => 
    c.claim_text?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.platform?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.source?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const credScore = activeClaim?.credibility_score ?? 20;

  return (
    <div className="min-h-screen bg-[#070a10] text-gray-100 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* ========================================================================= */}
        {/* SIMPLE & CLEAN RESEARCHER WELCOME HEADER */}
        {/* ========================================================================= */}
        <div className="relative rounded-3xl p-6 sm:p-8 overflow-hidden mb-8 border border-cyan-500/30 bg-gradient-to-r from-cyan-950/30 via-[#0a1120] to-[#070d18] shadow-2xl">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center space-x-2 text-cyan-400 text-xs font-mono font-semibold uppercase tracking-wider mb-2">
                <HiAcademicCap className="w-5 h-5" />
                <span>Researcher Clearance • Intelligence Hub</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight m-0">
                Misinformation Monitor & Research Hub
              </h1>
              <p className="text-xs sm:text-sm text-gray-300 mt-1.5 max-w-2xl leading-relaxed">
                Monitor tracked narratives, evaluate semantic similarity, trace mutation lineages, and analyze multi-platform propagation.
              </p>
            </div>

            {/* Quick Topic Search */}
            <div className="w-full md:w-80 shrink-0">
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-cyan-400 pointer-events-none">
                  <HiSearch className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter claims or topics..."
                  className="w-full pl-10 pr-4 py-2.5 bg-black/60 border border-cyan-500/30 rounded-xl text-white text-xs placeholder-gray-400 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ACTIVATION NOTIFICATION TOAST */}
        {activatedMsg && (
          <div className="mb-6 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between animate-fadeIn shadow-lg">
            <div className="flex items-center space-x-2">
              <HiCheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{activatedMsg}</span>
            </div>
            <button 
              onClick={() => setActivatedMsg('')}
              className="text-gray-400 hover:text-white cursor-pointer"
            >
              <HiX className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* COMPACT ACTIVE INVESTIGATED CLAIM BAR (IF ACTIVE) */}
        {/* ========================================================================= */}
        {activeClaim && (
          <div className="rounded-2xl p-4 sm:p-5 mb-8 border border-white/10 bg-[#0c1220] shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start space-x-3 flex-1 min-w-0">
              <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0 mt-0.5">
                <HiShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-2 mb-1 flex-wrap gap-y-1">
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                    Active Reference Claim
                  </span>
                  <span className="text-xs font-mono text-gray-400">ID: {activeClaim.claim_id}</span>
                  <span className="text-xs text-gray-400">•</span>
                  <span className="text-xs text-cyan-300">Origin: {activeClaim.source}</span>
                  <span className="text-xs text-gray-400">({activeClaim.platform})</span>
                </div>
                <p className="text-sm font-semibold text-white truncate m-0">
                  "{activeClaim.claim_text}"
                </p>
              </div>
            </div>

            {/* Quick Actions for Active Claim */}
            <div className="flex items-center space-x-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-white/5 justify-between md:justify-end">
              <div className="text-right mr-3 hidden sm:block">
                <span className="text-[10px] uppercase font-mono text-gray-400 block">Credibility</span>
                <span className={`text-base font-bold font-mono ${credScore < 30 ? 'text-rose-400' : 'text-amber-400'}`}>
                  {credScore} / 100
                </span>
              </div>
              <button
                onClick={() => navigate('/detection')}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-medium cursor-pointer transition"
              >
                Detection
              </button>
              <button
                onClick={() => navigate('/evolution')}
                className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 text-xs font-medium cursor-pointer transition"
              >
                Lineage
              </button>
              <button
                onClick={() => navigate('/influence')}
                className="px-3 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 text-xs font-medium cursor-pointer transition"
              >
                Network
              </button>
              <button
                onClick={clearActiveClaim}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition cursor-pointer"
                title="Reset active reference"
              >
                <HiX className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 4 CORE RESEARCH LAUNCHPADS */}
        {/* ========================================================================= */}
        <div className="mb-10">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4 flex items-center space-x-2">
            <HiSparkles className="w-4 h-4 text-cyan-400" />
            <span>Research & Analysis Modules</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Phase 10: SBERT Claim Detection */}
            <div 
              onClick={() => navigate('/detection')}
              className="glass-panel p-5 rounded-2xl border border-white/10 hover:border-cyan-500/40 transition cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                  <HiSearch className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono text-cyan-400 uppercase font-semibold">Phase 10 Engine</span>
                <h3 className="text-base font-bold text-white mt-1 mb-1">SBERT Claim Detection</h3>
                <p className="text-xs text-gray-400 leading-normal">
                  Evaluate statements against indexed claims using deep semantic cosine similarity.
                </p>
              </div>
              <div className="flex items-center space-x-1 text-cyan-400 text-xs font-semibold pt-4 group-hover:translate-x-1 transition-transform">
                <span>Launch Detector</span>
                <HiArrowSmRight className="w-4 h-4" />
              </div>
            </div>

            {/* Phase 12: Evolution Tracking */}
            <div 
              onClick={() => navigate('/evolution')}
              className="glass-panel p-5 rounded-2xl border border-white/10 hover:border-violet-500/40 transition cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                  <HiTrendingUp className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono text-violet-400 uppercase font-semibold">Phase 12 Engine</span>
                <h3 className="text-base font-bold text-white mt-1 mb-1">Evolution Lineage</h3>
                <p className="text-xs text-gray-400 leading-normal">
                  Track chronological mutation stages, platform drift, and narrative mutation branches.
                </p>
              </div>
              <div className="flex items-center space-x-1 text-violet-400 text-xs font-semibold pt-4 group-hover:translate-x-1 transition-transform">
                <span>Explore Lineage</span>
                <HiArrowSmRight className="w-4 h-4" />
              </div>
            </div>

            {/* Phase 13 & 14: Influence Analysis & Graph */}
            <div 
              onClick={() => navigate('/influence')}
              className="glass-panel p-5 rounded-2xl border border-white/10 hover:border-blue-500/40 transition cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                  <HiShare className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono text-blue-400 uppercase font-semibold">Phases 13 & 14 Engine</span>
                <h3 className="text-base font-bold text-white mt-1 mb-1">Influence Analysis Graph</h3>
                <p className="text-xs text-gray-400 leading-normal">
                  Interactive propagation network with PageRank and Top Influential Sources.
                </p>
              </div>
              <div className="flex items-center space-x-1 text-blue-400 text-xs font-semibold pt-4 group-hover:translate-x-1 transition-transform">
                <span>View Influence Graph</span>
                <HiArrowSmRight className="w-4 h-4" />
              </div>
            </div>

            {/* Phase 15: Reports & Export */}
            <div 
              onClick={() => navigate('/reports')}
              className="glass-panel p-5 rounded-2xl border border-white/10 hover:border-amber-500/40 transition cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                  <HiDocumentDownload className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono text-amber-400 uppercase font-semibold">Phase 15 Engine</span>
                <h3 className="text-base font-bold text-white mt-1 mb-1">Reports & Export</h3>
                <p className="text-xs text-gray-400 leading-normal">
                  Generate fact-checking dossiers and export data in CSV, JSON, and PDF formats.
                </p>
              </div>
              <div className="flex items-center space-x-1 text-amber-400 text-xs font-semibold pt-4 group-hover:translate-x-1 transition-transform">
                <span>Export Dossiers</span>
                <HiArrowSmRight className="w-4 h-4" />
              </div>
            </div>

          </div>
        </div>

        {/* ========================================================================= */}
        {/* MONITORED MISINFORMATION CLAIMS FEED */}
        {/* ========================================================================= */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400 flex items-center space-x-2">
              <span className="pulse-dot bg-cyan-400"></span>
              <span>Monitored Misinformation Claims Feed</span>
            </h2>
            <button
              onClick={fetchOverview}
              className="text-xs text-gray-400 hover:text-cyan-400 flex items-center space-x-1 cursor-pointer transition"
            >
              <HiRefresh className="w-3.5 h-3.5" />
              <span>Refresh Feed</span>
            </button>
          </div>

          <div className="space-y-3">
            {filteredClaims.length > 0 ? (
              filteredClaims.map((claim, index) => {
                const isCurrentActive = activeClaim?.claim_text === claim.claim_text;
                return (
                  <div 
                    key={index} 
                    className={`glass-panel p-5 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isCurrentActive 
                        ? 'border-cyan-500/60 bg-cyan-950/20 shadow-lg shadow-cyan-500/10' 
                        : 'border-white/10 hover:border-cyan-500/30'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2 flex-wrap gap-y-1">
                        {isCurrentActive ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                            Active in Modules
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center space-x-1">
                            <HiExclamation className="w-3 h-3" />
                            <span>High Risk Claim</span>
                          </span>
                        )}
                        <span className="text-xs font-mono text-gray-400 flex items-center space-x-1">
                          <HiClock className="w-3.5 h-3.5" />
                          <span>{claim.timestamp || '2025-01-10'}</span>
                        </span>
                        <span className="text-xs text-cyan-300 font-medium">
                          via {claim.platform || 'Online Media'}
                        </span>
                        <span className="text-xs text-gray-400 font-mono">
                          Origin: {claim.dataset_origin || 'Indexed'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-200 font-medium m-0 leading-relaxed">
                        "{claim.claim_text}"
                      </p>
                      <div className="text-xs text-gray-400 mt-2">
                        Reported Source: <span className="text-gray-300 font-semibold">{claim.source || 'Unknown Origin'}</span>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-3 sm:pt-0 border-white/5 gap-2 shrink-0">
                      <div className="text-right">
                        <span className="text-[11px] text-gray-400">Credibility Score</span>
                        <div className="text-xl font-mono font-bold text-rose-400">
                          {claim.credibility_score ?? 20} / 100
                        </div>
                      </div>
                      <button
                        onClick={() => handleClaimSelect(claim)}
                        disabled={isCurrentActive || analyzing}
                        className={`text-xs px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center space-x-1 ${
                          isCurrentActive 
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 cursor-default' 
                            : 'bg-white/5 hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-500/30 text-cyan-300'
                        }`}
                      >
                        <span>{isCurrentActive ? '✓ Active Reference' : 'Investigate Claim →'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="glass-panel p-8 rounded-xl text-center text-gray-400 text-sm">
                No claims matched your search term "{searchTerm}".
              </div>
            )}
          </div>
        </div>

      </main>
    </div>
  );
};

export default UserDashboard;
