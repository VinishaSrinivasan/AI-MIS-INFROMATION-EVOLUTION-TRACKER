import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const ClaimContext = createContext(null);

export const ClaimProvider = ({ children }) => {
  const [activeClaim, setActiveClaim] = useState(() => {
    try {
      const saved = sessionStorage.getItem('misinfo_active_claim');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [analysisResult, setAnalysisResult] = useState(() => {
    try {
      const saved = sessionStorage.getItem('misinfo_active_analysis');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Analyze a claim sentence and propagate to all modules
  const analyzeClaim = async (claimText, source = 'Researcher Intake', platform = 'Twitter / X', credibilityScore = null, topK = 5) => {
    const textToAnalyze = claimText?.trim();
    if (!textToAnalyze) {
      setError('Please provide a claim or statement to analyze.');
      return null;
    }

    setLoading(true);
    setError('');

    try {
      const resp = await api.post('/detection/analyze-claim', {
        claim_text: textToAnalyze,
        source: source || 'Researcher Intake',
        platform: platform || 'Twitter / X',
        credibility_score: credibilityScore,
        top_k: topK || 5
      });

      const data = resp.data;
      if (data && data.status === 'success') {
        const investigated = data.investigated_claim;
        setActiveClaim(investigated);
        setAnalysisResult(data);

        // Persist across navigation
        sessionStorage.setItem('misinfo_active_claim', JSON.stringify(investigated));
        sessionStorage.setItem('misinfo_active_analysis', JSON.stringify(data));
        return data;
      } else {
        throw new Error(data?.message || 'Pipeline analysis returned unexpected format');
      }
    } catch (err) {
      const errMsg = err.response?.data?.detail || err.message || 'Failed to analyze claim.';
      console.error('[ClaimContext] Analysis failed:', errMsg);
      setError(errMsg);
      return null;
    } finally {
      setLoading(false);
    }
  };

  // Select an existing indexed claim and analyze it
  const selectClaim = async (claim) => {
    if (!claim) return;
    return analyzeClaim(
      claim.claim_text,
      claim.source || 'Indexed News Source',
      claim.platform || 'Twitter / X',
      claim.credibility_score
    );
  };

  // Clear active claim
  const clearActiveClaim = () => {
    setActiveClaim(null);
    setAnalysisResult(null);
    sessionStorage.removeItem('misinfo_active_claim');
    sessionStorage.removeItem('misinfo_active_analysis');
  };

  // If no active claim on first load, initialize with the default high-risk monitored claim
  useEffect(() => {
    if (!activeClaim) {
      const defaultText = "Scientists confirm 5G towers emit radiation that alters human DNA";
      analyzeClaim(defaultText, "Unverified Wire", "Twitter / X", 15);
    }
  }, []);

  return (
    <ClaimContext.Provider
      value={{
        activeClaim,
        analysisResult,
        loading,
        error,
        analyzeClaim,
        selectClaim,
        clearActiveClaim,
        hasActiveClaim: !!activeClaim
      }}
    >
      {children}
    </ClaimContext.Provider>
  );
};

export const useClaim = () => {
  const context = useContext(ClaimContext);
  if (!context) {
    throw new Error('useClaim must be used within a ClaimProvider');
  }
  return context;
};

export default ClaimContext;
