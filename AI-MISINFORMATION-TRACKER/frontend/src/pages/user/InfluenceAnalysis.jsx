import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import CytoscapeInfluenceGraph from '../../components/CytoscapeInfluenceGraph';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useClaim } from '../../context/ClaimContext';
import { 
  HiRefresh, 
  HiPlusCircle, 
  HiCheckCircle, 
  HiInformationCircle, 
  HiX, 
  HiLightningBolt,
  HiShieldCheck,
  HiDatabase,
  HiShare
} from 'react-icons/hi';

const InfluenceAnalysis = () => {
  const { user } = useAuth();
  const { activeClaim, analysisResult, analyzeClaim } = useClaim();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const claimParam = searchParams.get('claim') || '';

  const graphRef = useRef(null);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedSourceId, setSelectedSourceId] = useState(null);

  // Claiming Form State (Quick Claim Bar & Modal)
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [claimInput, setClaimInput] = useState('');
  const [sourceInput, setSourceInput] = useState('User_C');
  const [platformInput, setPlatformInput] = useState('Twitter / X');
  const [credibilityInput, setCredibilityInput] = useState(15);
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [claimSuccessMsg, setClaimSuccessMsg] = useState('');

  const fetchInfluenceNetwork = async (targetClaimId = '') => {
    setLoading(true);
    try {
      const targetParam = targetClaimId || (activeClaim ? activeClaim.claim_id : '');
      const url = targetParam ? `/graph/network?claim_id=${encodeURIComponent(targetParam)}` : '/graph/network';
      const resp = await api.get(url);
      setData(resp.data);
    } catch (err) {
      console.error('Failed to load influence network:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (claimParam) {
      fetchInfluenceNetwork(claimParam);
    } else if (activeClaim?.claim_id) {
      fetchInfluenceNetwork(activeClaim.claim_id);
    } else {
      fetchInfluenceNetwork();
    }
  }, [claimParam, activeClaim]);

  // Handle researcher claiming a narrative & propagating across the entire system
  const handleClaimSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!claimInput.trim()) return;

    setSubmittingClaim(true);
    setClaimSuccessMsg('');

    try {
      // Execute master 7-module pipeline for this new claim
      const fullRes = await analyzeClaim(
        claimInput.trim(),
        sourceInput || 'Investigated Finding',
        platformInput || 'Twitter / X',
        Number(credibilityInput)
      );

      const newClaimId = fullRes?.investigated_claim?.claim_id || '';
      const researcherName = user?.username || 'Researcher';

      setClaimSuccessMsg(
        `✓ Narrative successfully claimed by researcher ${researcherName}! Mapped as "* Investigated Claim" and synchronized across all 7 modules.`
      );
      setClaimInput('');
      setIsClaimModalOpen(false);

      // Re-fetch network focused on this newly claimed item
      if (newClaimId) {
        setSearchParams({ claim: newClaimId });
        fetchInfluenceNetwork(newClaimId);
      } else {
        fetchInfluenceNetwork();
      }

      // Auto clear toast after 6 seconds
      setTimeout(() => setClaimSuccessMsg(''), 6000);
    } catch (err) {
      console.error('Claiming failed:', err);
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleResetGraph = () => {
    if (graphRef.current) {
      graphRef.current.resetZoom();
    }
    setSelectedNode(null);
    setSelectedSourceId(null);
  };

  const handleSourceRowClick = (source) => {
    setSelectedSourceId(source.id);
    if (graphRef.current) {
      graphRef.current.focusNode(source.id);
    }
  };

  const elements = data?.cytoscape_graph || [];
  const topSources = data?.top_influential_sources || [];
  const investigatedClaim = data?.investigated_claim || {};
  const isNeo4jOnline = data?.network_statistics?.neo4j_connected === true;

  return (
    <div className="min-h-screen bg-[#070a10] text-gray-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Top Navigation Bar matching other module pages */}
      <Navbar />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col">
        
        {/* Module Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 text-xs font-mono font-semibold uppercase tracking-wider mb-2">
              <HiShare className="w-4 h-4 text-cyan-400" />
              <span>Phases 13 & 14 • Graph Propagation & Influence Intelligence</span>
              <span className="text-gray-500">•</span>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border flex items-center space-x-1 ${
                isNeo4jOnline 
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' 
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isNeo4jOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                <span>{isNeo4jOnline ? 'Neo4j Bolt Live' : 'Mongo Fallback'}</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight m-0">
              Influence Analysis & Narrative Propagation
            </h1>
            <p className="text-sm text-gray-400 mt-1 max-w-3xl">
              Track multi-platform narrative spread, PageRank centrality, viral amplifiers, and top influential sources mapped in the Neo4j Knowledge Graph.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2.5 self-start md:self-auto">
            <button
              onClick={() => setIsClaimModalOpen(true)}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition cursor-pointer"
            >
              <HiPlusCircle className="w-4 h-4" />
              <span>Claim Narrative</span>
            </button>

            <button
              onClick={() => fetchInfluenceNetwork(claimParam)}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 text-xs font-medium transition cursor-pointer"
              title="Refresh Graph"
            >
              <HiRefresh className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Claiming Banner / Toast Notification */}
        {claimSuccessMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center justify-between shadow-lg animate-fade-in">
            <div className="flex items-center space-x-2">
              <HiCheckCircle className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              <span className="font-medium">{claimSuccessMsg}</span>
            </div>
            <button onClick={() => setClaimSuccessMsg('')} className="text-emerald-400 hover:text-white ml-2 cursor-pointer">
              <HiX className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active Investigated Finding Banner */}
        <div className="p-4 rounded-xl bg-[#0e1424] border border-blue-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 shadow-md">
          <div className="flex items-center space-x-3 overflow-hidden">
            <div className="w-3 h-3 rounded-full bg-[#10b981] ring-4 ring-[#10b981]/20 flex-shrink-0"></div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2 text-[11px] font-mono text-gray-400">
                <span className="text-emerald-400 font-bold uppercase">* Investigated Claim:</span>
                <span className="text-gray-500">ID: {investigatedClaim.claim_id || 'CLM_01'}</span>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-white truncate max-w-3xl m-0 mt-0.5">
                "{investigatedClaim.claim_text || 'Loading investigated claim narrative...'}"
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs flex-shrink-0">
            <span className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/5 font-mono text-gray-300">
              Origin: <strong className="text-cyan-300">{investigatedClaim.source || 'Unverified Wire'}</strong>
            </span>
          </div>
        </div>

        {/* =========================================================================
            TWO CARDS: INFLUENCE NETWORK GRAPH + TOP INFLUENTIAL SOURCES
           ========================================================================= */}
        <div className="flex-1 flex flex-col">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start flex-1">
            
            {/* ---------------------------------------------------------------------
                LEFT CARD: INFLUENCE NETWORK GRAPH (approx 65% / 8 cols)
               --------------------------------------------------------------------- */}
            <div className="lg:col-span-8 bg-[#0b0f1a] rounded-2xl border border-white/10 p-5 shadow-2xl flex flex-col justify-between">
              
              {/* Card Header (Exact Figure 9.6) */}
              <div className="flex items-center justify-between pb-3.5 mb-2 border-b border-white/5">
                <div className="flex items-baseline space-x-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-extrabold text-white tracking-tight m-0">
                    Influence Network Graph
                  </h3>
                  <span className="text-xs text-gray-400 font-sans">
                    PageRank · Propagation · Neo4j
                  </span>
                </div>

                {/* Reset Button (Exact Figure 9.6) */}
                <button
                  onClick={handleResetGraph}
                  className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-gray-300 hover:text-white text-xs font-medium flex items-center space-x-1.5 transition cursor-pointer shadow-sm"
                  title="Reset graph view"
                >
                  <HiRefresh className="w-3.5 h-3.5 text-gray-400" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Graph Canvas */}
              {loading ? (
                <div className="h-[520px] rounded-2xl flex flex-col items-center justify-center bg-[#0a0d15] border border-white/5">
                  <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-400 rounded-full animate-spin mb-3"></div>
                  <p className="text-xs font-mono text-blue-400 animate-pulse">
                    Computing PageRank eigenvectors & constructing Neo4j topology...
                  </p>
                </div>
              ) : (
                <CytoscapeInfluenceGraph 
                  ref={graphRef}
                  elements={elements}
                  selectedNodeId={selectedSourceId}
                  onNodeClick={setSelectedNode}
                />
              )}

              {/* Card Bottom Description (Exact Figure 9.6 text) */}
              <div className="pt-3.5 mt-2 border-t border-white/5">
                <p className="text-xs text-gray-400 leading-relaxed m-0">
                  Central nodes act as primary narrative seeders while peripheral nodes re-amplify variants across networks. Synced live with Neo4j.
                </p>
              </div>

            </div>

            {/* ---------------------------------------------------------------------
                RIGHT CARD: TOP INFLUENTIAL SOURCES (approx 35% / 4 cols)
               --------------------------------------------------------------------- */}
            <div className="lg:col-span-4 bg-[#0b0f1a] rounded-2xl border border-white/10 p-5 shadow-2xl flex flex-col justify-between">
              
              <div>
                {/* Card Header (Exact Figure 9.6) */}
                <div className="flex items-center justify-between pb-3.5 mb-3 border-b border-white/5">
                  <h3 className="text-base sm:text-lg font-extrabold text-white tracking-tight m-0">
                    Top Influential Sources
                  </h3>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400 px-2 py-0.5 rounded bg-white/5 border border-white/10">
                    Ranked
                  </span>
                </div>

                {/* Table Header */}
                <div className="grid grid-cols-12 text-[11px] font-sans font-bold uppercase tracking-wider text-gray-400 pb-2.5 mb-1 border-b border-white/10 px-2">
                  <div className="col-span-2 text-center">RANK</div>
                  <div className="col-span-7">SOURCE</div>
                  <div className="col-span-3 text-right">INFLUENCE SCORE</div>
                </div>

                {/* Table Rows (Exact Figure 9.6 list) */}
                <div className="space-y-1">
                  {topSources.map((source) => {
                    const isSelected = selectedSourceId === source.id;
                    return (
                      <div
                        key={source.rank}
                        onClick={() => handleSourceRowClick(source)}
                        className={`grid grid-cols-12 items-center px-2 py-2.5 rounded-xl transition cursor-pointer select-none text-xs ${
                          isSelected
                            ? 'bg-blue-600/20 border border-blue-500/40 text-white font-semibold'
                            : 'hover:bg-white/[0.04] text-gray-200 border border-transparent'
                        }`}
                      >
                        {/* Rank */}
                        <div className="col-span-2 text-center font-mono font-bold text-gray-300">
                          {source.rank}
                        </div>

                        {/* Source + Sublabel + Dot */}
                        <div className="col-span-7 flex items-center space-x-2 truncate">
                          <span 
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0" 
                            style={{ backgroundColor: source.dot_color || '#ef4444' }}
                          ></span>
                          <span className="font-semibold text-white truncate">
                            {source.name}
                          </span>
                          <span className="text-[11px] text-gray-400 font-normal truncate">
                            {source.type_label}
                          </span>
                        </div>

                        {/* Influence Score */}
                        <div className="col-span-3 text-right font-mono font-bold text-gray-200">
                          {source.influence_score !== undefined ? source.influence_score.toFixed(1) : '0.5'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Node Inspector preview if a node is tapped */}
                {selectedNode && (
                  <div className="mt-4 p-3 rounded-xl bg-black/40 border border-blue-500/30 text-xs animate-fade-in">
                    <div className="flex items-center justify-between pb-1.5 border-b border-white/10 mb-2">
                      <span className="font-mono text-cyan-400 text-[10px] uppercase font-bold flex items-center space-x-1">
                        <HiInformationCircle className="w-3.5 h-3.5" />
                        <span>Focused Node</span>
                      </span>
                      <button onClick={() => setSelectedNode(null)} className="text-gray-400 hover:text-white">
                        <HiX className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="space-y-1">
                      <div className="text-white font-bold text-xs">{selectedNode.label}</div>
                      <div className="text-[11px] text-gray-400 font-mono">
                        Type: <span className="text-cyan-300 uppercase">{selectedNode.type}</span> | Score: <span className="text-amber-400 font-bold">{selectedNode.influence_score || selectedNode.pagerank}</span>
                      </div>
                      {selectedNode.details && selectedNode.details !== selectedNode.label && (
                        <p className="text-[11px] text-gray-300 leading-normal pt-1 m-0">
                          "{selectedNode.details}"
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Card Bottom Note (Exact Figure 9.6 text) */}
              <div className="pt-3.5 mt-4 border-t border-white/5">
                <p className="text-[11px] text-gray-400 leading-relaxed m-0">
                  Influence metrics computed via eigenvector degree connectivity & PageRank. Click any row to focus that node in the graph.
                </p>
              </div>

            </div>

          </div>
        </div>

      </main>

      {/* =========================================================================
          CLAIMING MODAL (When researcher enters / claims a suspicious claim)
         ========================================================================= */}
      {isClaimModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
          <div className="bg-[#0e1424] max-w-lg w-full p-6 sm:p-7 rounded-2xl border border-emerald-500/40 shadow-2xl relative text-xs">
            
            <div className="flex items-center justify-between pb-3.5 border-b border-white/10 mb-4">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                  <HiDatabase className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white m-0">Researcher Claim Intake</h3>
                  <p className="text-[11px] text-gray-400 m-0">Registers to Neo4j graph & computes influence network</p>
                </div>
              </div>
              <button 
                onClick={() => setIsClaimModalOpen(false)}
                className="text-gray-400 hover:text-white"
              >
                <HiX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleClaimSubmit} className="space-y-4">
              <div>
                <label className="block text-gray-300 font-semibold mb-1">
                  Claim Narrative / Statement <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={claimInput}
                  onChange={(e) => setClaimInput(e.target.value)}
                  placeholder="e.g. Synthetic video circulating alleging artificial weather alteration..."
                  className="w-full p-3 bg-black/60 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 resize-none text-xs"
                />
              </div>

              {/* Sample Quick Fill */}
              <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-gray-400">
                <span className="text-gray-400 flex items-center space-x-1">
                  <HiLightningBolt className="w-3.5 h-3.5 text-amber-400" />
                  <span>Sample:</span>
                </span>
                <button
                  type="button"
                  onClick={() => setClaimInput("Secret government HAARP machine triggers artificial earthquakes and freezes")}
                  className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-cyan-300 border border-white/5 cursor-pointer"
                >
                  Weather machine
                </button>
                <button
                  type="button"
                  onClick={() => setClaimInput("Drinking warm lemon water cures respiratory infection within 24 hours")}
                  className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-cyan-300 border border-white/5 cursor-pointer"
                >
                  Lemon cure
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Spreading Source</label>
                  <select
                    value={sourceInput}
                    onChange={(e) => setSourceInput(e.target.value)}
                    className="w-full p-2.5 bg-black/60 border border-white/10 rounded-xl text-white focus:outline-none focus:border-emerald-500 text-xs"
                  >
                    <option value="User_C">User_C (High Spreader)</option>
                    <option value="User_B">User_B (High Spreader)</option>
                    <option value="User_A">User_A (Medium Account)</option>
                    <option value="Unverified Wire">Unverified Wire (Publisher)</option>
                    <option value="Official Press Bureau">Official Press Bureau</option>
                  </select>
                </div>

                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Platform</label>
                  <select
                    value={platformInput}
                    onChange={(e) => setPlatformInput(e.target.value)}
                    className="w-full p-2.5 bg-black/60 border border-white/10 rounded-xl text-white focus:outline-none focus:border-emerald-500 text-xs"
                  >
                    <option value="Twitter / X">Twitter / X</option>
                    <option value="Telegram">Telegram</option>
                    <option value="Website_Y">Website_Y (Portal)</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="YouTube">YouTube</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Credibility Score (0-100%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={credibilityInput}
                    onChange={(e) => setCredibilityInput(e.target.value)}
                    className="w-full p-2 bg-black/60 border border-white/10 rounded-xl text-white font-mono focus:outline-none focus:border-emerald-500 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Investigation Classification</label>
                  <span className="w-full p-2 block bg-black/40 border border-white/10 rounded-xl text-rose-400 font-mono font-bold text-xs uppercase">
                    {Number(credibilityInput) < 30 ? 'CRITICAL FAKE' : 'MISLEADING'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsClaimModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-gray-400 hover:text-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingClaim}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold flex items-center space-x-1.5 transition cursor-pointer shadow-lg shadow-emerald-600/30 disabled:opacity-50"
                >
                  {submittingClaim ? (
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <HiShieldCheck className="w-4 h-4" />
                  )}
                  <span>Claim & Plot Propagation</span>
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
};

export default InfluenceAnalysis;
