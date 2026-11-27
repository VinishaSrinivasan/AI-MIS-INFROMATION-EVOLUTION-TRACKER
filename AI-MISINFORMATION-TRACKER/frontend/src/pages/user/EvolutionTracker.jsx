import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import api from '../../services/api';
import { useClaim } from '../../context/ClaimContext';
import { 
  HiTrendingUp, 
  HiClock, 
  HiShare, 
  HiLightningBolt, 
  HiExclamation, 
  HiRefresh,
  HiGlobeAlt,
  HiArrowSmRight,
  HiSparkles,
  HiShieldCheck,
  HiInformationCircle
} from 'react-icons/hi';

const EvolutionTracker = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const claimParam = searchParams.get('claim') || '';

  const { activeClaim, analysisResult, analyzeClaim } = useClaim();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetch or populate from active claim context
  const loadEvolutionData = async (targetIdOrText) => {
    setLoading(true);
    setError('');

    // If analysisResult already has evolution_lineage for active claim, use it
    if (!targetIdOrText && analysisResult?.modules?.evolution_lineage) {
      setData(analysisResult.modules.evolution_lineage);
      setLoading(false);
      return;
    }

    try {
      const paramToPass = targetIdOrText || activeClaim?.claim_id || '';
      const url = paramToPass ? `/evolution/track?claim_id=${encodeURIComponent(paramToPass)}` : '/evolution/track';
      const resp = await api.get(url);
      setData(resp.data);
    } catch (err) {
      setError('Failed to calculate narrative evolution.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (claimParam) {
      loadEvolutionData(claimParam);
    } else if (analysisResult?.modules?.evolution_lineage) {
      setData(analysisResult.modules.evolution_lineage);
    } else {
      loadEvolutionData();
    }
  }, [claimParam, analysisResult]);

  const stages = data?.evolution_timeline || [];
  const isNovel = data?.is_novel_claim;

  return (
    <div className="min-h-screen bg-[#070a10] text-gray-100 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center space-x-2 text-violet-400 text-xs font-mono font-semibold uppercase tracking-wider mb-1.5">
              <HiTrendingUp className="w-4 h-4" />
              <span>Phase 12 Engine • Temporal Misinformation Evolution</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight m-0">
              Claim Mutation & Propagation Lineage
            </h1>
            <p className="text-xs sm:text-sm text-gray-400 mt-1 max-w-3xl">
              Track how the submitted claim has mutated over time, identifying earlier versions, intermediate amplification stages, and semantic drift.
            </p>
          </div>

          <button
            onClick={() => loadEvolutionData(activeClaim?.claim_id)}
            className="self-start md:self-auto flex items-center space-x-2 px-4 py-2 rounded-xl bg-violet-600/30 hover:bg-violet-600/50 border border-violet-500/40 text-violet-200 text-xs font-medium cursor-pointer transition shrink-0"
          >
            <HiRefresh className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Recalculate Lineage</span>
          </button>
        </div>

        {/* Active Focus Claim Banner */}
        {data?.focus_claim && (
          <div className="p-4 rounded-xl bg-violet-950/20 border border-violet-500/30 mb-6 flex items-start space-x-3">
            <div className="p-2 rounded-lg bg-violet-500/20 text-violet-300 shrink-0 mt-0.5">
              <HiShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-violet-400 font-bold block">
                Lineage Reference Anchor
              </span>
              <p className="text-sm font-semibold text-white m-0">
                "{data.focus_claim}"
              </p>
            </div>
          </div>
        )}

        {/* Novel Claim Seed Notice */}
        {isNovel && (
          <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs mb-6 flex items-start space-x-3 shadow-lg">
            <HiInformationCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold text-amber-300 block mb-0.5">Novel Claim Seed (Stage 1 Inception)</strong>
              <span>
                {data.status_message || "No prior temporal lineage recorded in historical database. Currently tracked as Stage 1 (Initial Inception)."}
              </span>
            </div>
          </div>
        )}

        {/* Narrative Summary Cards */}
        {data && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
            <div className="glass-panel p-4 rounded-xl border border-white/5">
              <span className="text-[11px] text-gray-400 uppercase font-semibold">Origin Source</span>
              <span className="text-base font-bold text-cyan-300 font-mono mt-1 block truncate">
                {data.origin_source || 'Unknown'}
              </span>
            </div>
            <div className="glass-panel p-4 rounded-xl border border-white/5">
              <span className="text-[11px] text-gray-400 uppercase font-semibold">Earliest Seed Date</span>
              <span className="text-base font-bold text-gray-200 font-mono mt-1 block">
                {data.origin_date || '2024'}
              </span>
            </div>
            <div className="glass-panel p-4 rounded-xl border border-white/5">
              <span className="text-[11px] text-gray-400 uppercase font-semibold">Tracked Stages</span>
              <span className="text-base font-bold text-violet-400 font-mono mt-1 block">
                {data.total_mutations_tracked} {data.total_mutations_tracked === 1 ? 'Stage' : 'Stages'}
              </span>
            </div>
            <div className="glass-panel p-4 rounded-xl border border-white/5">
              <span className="text-[11px] text-gray-400 uppercase font-semibold">Max Semantic Drift</span>
              <span className="text-base font-bold text-rose-400 font-mono mt-1 block">
                {data.overall_semantic_drift || '0.0%'}
              </span>
            </div>
          </div>
        )}

        {/* Timeline Visualization */}
        {loading ? (
          <div className="glass-panel p-12 rounded-2xl text-center">
            <div className="w-10 h-10 border-4 border-violet-500/20 border-t-violet-500 rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-sm font-mono text-violet-400 animate-pulse">Calculating semantic drift lineage...</p>
          </div>
        ) : stages.length > 0 ? (
          <div className="relative pl-6 sm:pl-8 border-l-2 border-violet-600/30 space-y-8 my-8 ml-4">
            {stages.map((stage, idx) => {
              const isAnchor = stage.is_anchor;
              return (
                <div key={idx} className="relative group">
                  
                  {/* Timeline Node Badge */}
                  <div className={`absolute -left-[35px] sm:-left-[43px] top-1.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 flex items-center justify-center text-xs font-mono font-bold shadow-lg transition-transform group-hover:scale-110 ${
                    isAnchor 
                      ? 'bg-emerald-950 border-emerald-400 text-emerald-300 shadow-emerald-500/30' 
                      : 'bg-[#0a0d14] border-violet-500 text-violet-300 shadow-violet-500/30'
                  }`}>
                    {stage.stage_index}
                  </div>

                  {/* Stage Content Card */}
                  <div className={`glass-panel p-6 rounded-2xl border transition shadow-xl ${
                    isAnchor 
                      ? 'border-emerald-500/50 bg-emerald-950/15' 
                      : 'border-white/10 hover:border-violet-500/40'
                  }`}>
                    
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                        <span className={`text-sm font-bold font-mono ${isAnchor ? 'text-emerald-300' : 'text-violet-300'}`}>
                          {stage.stage_name}
                        </span>
                        {isAnchor && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold uppercase">
                            Investigated Claim
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/5 text-gray-400 border border-white/10">
                          {stage.timestamp}
                        </span>
                      </div>

                      <div className="flex items-center space-x-3 text-xs font-mono">
                        <span className="text-cyan-400 flex items-center space-x-1">
                          <HiGlobeAlt className="w-3.5 h-3.5" />
                          <span>Platform: {stage.platform}</span>
                        </span>
                        <span className="text-rose-400">
                          Drift: {stage.semantic_drift_pct}%
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-gray-200 font-medium mb-3 leading-relaxed">
                      "{stage.claim_text}"
                    </p>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-3 border-t border-white/5 text-xs text-gray-400 gap-2">
                      <div>
                        Spreader / Channel: <strong className="text-gray-200">{stage.source}</strong>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span>Virality Estimate:</span>
                        <span className="font-mono font-bold text-amber-400">{stage.virality_index} / 100</span>
                      </div>
                    </div>

                    {stage.mutation_notes && (
                      <div className="mt-2 text-[11px] text-gray-400 italic">
                        {stage.mutation_notes}
                      </div>
                    )}

                  </div>

                </div>
              );
            })}
          </div>
        ) : (
          <div className="glass-panel p-8 rounded-xl text-center text-gray-400">
            No evolution data available. Submit a claim above to generate lineage.
          </div>
        )}

      </main>
    </div>
  );
};

export default EvolutionTracker;
