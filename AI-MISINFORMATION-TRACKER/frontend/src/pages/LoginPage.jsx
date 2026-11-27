import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  HiShieldCheck,
  HiAcademicCap,
  HiLockClosed,
  HiUser,
  HiMail,
  HiEye,
  HiEyeOff,
  HiLightningBolt,
  HiSparkles,
  HiExclamationCircle,
  HiCheckCircle,
  HiXCircle,
  HiInformationCircle
} from 'react-icons/hi';

const LoginPage = ({ defaultPortal = 'researcher' }) => {
  const { login, register, isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // URL search params can set portal: ?portal=admin or ?portal=researcher
  const initialPortal = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const p = params.get('portal');
    if (p === 'admin' || p === 'researcher') return p;
    return defaultPortal;
  }, [location.search, defaultPortal]);

  // Portals: 'researcher' or 'admin'
  const [portal, setPortal] = useState(initialPortal);

  // Researcher Sub-modes: 'login' (Sign In) or 'register' (Sign Up)
  const [researcherMode, setResearcherMode] = useState('login');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Admin login states
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');

  // Researcher login states (email & password only)
  const [researcherEmail, setResearcherEmail] = useState('');
  const [researcherPassword, setResearcherPassword] = useState('');

  // Researcher register states (email & password only)
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Update portal if URL query changes
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const p = params.get('portal');
    if (p === 'admin' || p === 'researcher') {
      setPortal(p);
    }
  }, [location.search]);

  // If already authenticated, redirect to designated dashboard
  useEffect(() => {
    if (isAuthenticated && role) {
      if (role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, role, navigate]);

  // Check if session expired param exists
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('session_expired')) {
      setErrorMessage('Your session has expired. Please sign in again.');
    }
  }, [location.search]);

  // Password criteria checker for Researcher
  const checkPasswordCriteria = (pwd) => {
    return {
      hasUppercase: /[A-Z]/.test(pwd),
      hasNumber: /[0-9]/.test(pwd),
      hasMinLength: pwd.length >= 6
    };
  };

  const regPwdCriteria = checkPasswordCriteria(regPassword);
  const isRegPasswordValid = regPwdCriteria.hasUppercase && regPwdCriteria.hasNumber && regPwdCriteria.hasMinLength;

  // Handle Admin Login Submit (Admin Default Login Page)
  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!adminUsername.trim() || !adminPassword) {
      setErrorMessage('Please enter both Administrator username/email and password.');
      return;
    }

    setLoading(true);
    const result = await login(adminUsername.trim(), adminPassword);
    setLoading(false);

    if (result.success) {
      if (result.user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        // Researcher account tried logging in from Admin portal
        setErrorMessage('Access restricted: This account does not possess Administrator clearance.');
      }
    } else {
      setErrorMessage(result.error);
    }
  };

  // Handle Researcher Login Submit (Email & Password only)
  const handleResearcherLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanEmail = researcherEmail.trim();
    if (!cleanEmail || !researcherPassword) {
      setErrorMessage('Please enter both Researcher email address and password.');
      return;
    }

    setLoading(true);
    const result = await login(cleanEmail, researcherPassword);
    setLoading(false);

    if (result.success) {
      if (result.user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } else {
      setErrorMessage(result.error);
    }
  };

  // Handle Researcher Register Submit (Sign Up - Email & Password only)
  const handleResearcherRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanEmail = regEmail.trim();

    if (!cleanEmail || !regPassword) {
      setErrorMessage('Please enter both email address and password.');
      return;
    }

    if (!isRegPasswordValid) {
      setErrorMessage('Password must contain at least 1 uppercase letter (A-Z), 1 number (0-9), and be at least 6 characters long.');
      return;
    }

    setLoading(true);
    // Explicitly lock role to 'user' (researcher), autoLogin = false so user enters via the sign in page
    const result = await register(cleanEmail, regPassword, 'user', false);
    setLoading(false);

    if (result.success) {
      // Automatically prefill the sign-in form with the registered email & password
      setResearcherEmail(cleanEmail);
      setResearcherPassword(regPassword);
      setResearcherMode('login');
      setSuccessMessage(`Account created successfully for "${cleanEmail}"! Your sign-up credentials are entered below. Click "Sign In as Researcher" to proceed.`);
      // Clear registration form fields
      setRegEmail('');
      setRegPassword('');
    } else {
      setErrorMessage(result.error);
    }
  };

  // 1-Click Quick Auto Fill & Login helper
  const handleQuickLogin = async (quickUsername, quickPassword, targetPortal) => {
    setErrorMessage('');
    setSuccessMessage('');
    setPortal(targetPortal);

    if (targetPortal === 'admin') {
      setAdminUsername(quickUsername);
      setAdminPassword(quickPassword);
    } else {
      setResearcherEmail(quickUsername);
      setResearcherPassword(quickPassword);
      setResearcherMode('login');
    }

    setLoading(true);
    const result = await login(quickUsername, quickPassword);
    setLoading(false);

    if (result.success) {
      if (result.user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } else {
      setErrorMessage(result.error);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 sm:px-6 py-10 relative overflow-hidden bg-[#07090e]">

      {/* Ambient background decoration */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[32rem] h-[32rem] bg-violet-600/15 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Main Container */}
      <div className="w-full max-w-lg z-10">

        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-violet-600/40 via-purple-600/30 to-cyan-500/40 border border-violet-500/40 shadow-xl shadow-violet-500/20 mb-3">
            <HiSparkles className="w-7 h-7 text-cyan-300" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white m-0">
            AI-Misinformation Evolution Tracker
          </h1>
        </div>

        {/* Auth Card */}
        <div className="glass-panel rounded-2xl p-6 sm:p-8 border border-white/10 shadow-2xl relative bg-[#0d121f]/90 backdrop-blur-xl">

          {/* Top Portal Switcher: Researcher vs Admin */}
          <div className="mb-6">
            <div className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase mb-2 px-1">
              <span>Select Access Portal</span>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1.5 bg-black/50 rounded-xl border border-white/10">
              {/* Researcher Portal Button */}
              <button
                type="button"
                onClick={() => {
                  setPortal('researcher');
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className={`flex items-center justify-center space-x-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${portal === 'researcher'
                  ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white shadow-lg shadow-cyan-600/30 border border-cyan-400/40'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                <HiAcademicCap className={`w-4 h-4 ${portal === 'researcher' ? 'text-white' : 'text-cyan-400'}`} />
                <span>Researcher Portal</span>
              </button>

              {/* Admin Portal Button */}
              <button
                type="button"
                onClick={() => {
                  setPortal('admin');
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className={`flex items-center justify-center space-x-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${portal === 'admin'
                  ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-600/30 border border-violet-400/40'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                <HiShieldCheck className={`w-4 h-4 ${portal === 'admin' ? 'text-white' : 'text-violet-400'}`} />
                <span>Admin Login</span>
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="flex items-start space-x-2.5 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs mb-5 animate-shake">
              <HiExclamationCircle className="w-5 h-5 flex-shrink-0 text-rose-400 mt-0.5" />
              <span className="flex-1 leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {/* Success Banner */}
          {successMessage && (
            <div className="flex items-start space-x-2.5 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs mb-5">
              <HiCheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-400 mt-0.5" />
              <span className="flex-1 leading-relaxed">{successMessage}</span>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW A: ADMIN PORTAL - ONLY DEFAULT LOGIN PAGE                 */}
          {/* ============================================================== */}
          {portal === 'admin' && (
            <div className="space-y-5 animate-fade-in">

              {/* Admin Default Login Form */}
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Administrator Username or Email
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                      <HiUser className="w-4 h-4 text-violet-400" />
                    </span>
                    <input
                      type="text"
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      placeholder="admin"
                      required
                      className="w-full pl-9 pr-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                      <HiLockClosed className="w-4 h-4 text-violet-400" />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter administrator password"
                      required
                      className="w-full pl-9 pr-10 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-200 cursor-pointer"
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <HiEyeOff className="w-4 h-4" /> : <HiEye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold text-sm shadow-lg shadow-violet-600/30 hover:shadow-violet-600/40 transition-all duration-200 cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <HiShieldCheck className="w-4 h-4" />
                      <span>Log In as Administrator</span>
                    </>
                  )}
                </button>
              </form>

            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW B: RESEARCHER PORTAL - SIGN IN AND SIGN UP (REGISTER)     */}
          {/* ============================================================== */}
          {portal === 'researcher' && (
            <div className="space-y-5 animate-fade-in">

              {/* Researcher Sub-Tabs: Sign In vs Sign Up */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-black/40 rounded-xl border border-white/5">
                <button
                  type="button"
                  onClick={() => {
                    setResearcherMode('login');
                    setErrorMessage('');
                    setSuccessMessage('');
                  }}
                  className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${researcherMode === 'login'
                    ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white shadow-md shadow-cyan-600/25'
                    : 'text-gray-400 hover:text-white'
                    }`}
                >
                  Sign In (Login)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResearcherMode('register');
                    setErrorMessage('');
                    setSuccessMessage('');
                  }}
                  className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${researcherMode === 'register'
                    ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white shadow-md shadow-cyan-600/25'
                    : 'text-gray-400 hover:text-white'
                    }`}
                >
                  Sign Up (Register)
                </button>
              </div>

              {/* Researcher Portal Guidance Banner */}


              {/* Sub-mode 1: Researcher Sign In / Login */}
              {researcherMode === 'login' && (
                <form onSubmit={handleResearcherLoginSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                      Researcher Email Address
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                        <HiMail className="w-4 h-4 text-cyan-400" />
                      </span>
                      <input
                        type="email"
                        value={researcherEmail}
                        onChange={(e) => setResearcherEmail(e.target.value)}
                        placeholder="researcher@example.com"
                        required
                        className="w-full pl-9 pr-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-gray-300">
                        Password
                      </label>
                    </div>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                        <HiLockClosed className="w-4 h-4 text-cyan-400" />
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={researcherPassword}
                        onChange={(e) => setResearcherPassword(e.target.value)}
                        placeholder="Enter your password"
                        required
                        className="w-full pl-9 pr-10 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-200 cursor-pointer"
                        title={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <HiEyeOff className="w-4 h-4" /> : <HiEye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white font-semibold text-sm shadow-lg shadow-cyan-600/30 hover:shadow-cyan-600/40 transition-all duration-200 cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50"
                  >
                    {loading ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <HiAcademicCap className="w-4 h-4" />
                        <span>Sign In as Researcher</span>
                      </>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <span className="text-xs text-gray-400">Don't have a researcher account? </span>
                    <button
                      type="button"
                      onClick={() => {
                        setResearcherMode('register');
                        setErrorMessage('');
                      }}
                      className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 underline cursor-pointer"
                    >
                      Sign Up (Register)
                    </button>
                  </div>
                </form>
              )}

              {/* Sub-mode 2: Researcher Sign Up / Register (Email & Password only) */}
              {researcherMode === 'register' && (
                <form onSubmit={handleResearcherRegisterSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                        <HiMail className="w-4 h-4 text-cyan-400" />
                      </span>
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="researcher@example.com"
                        required
                        className="w-full pl-9 pr-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                      Password (Must include Uppercase + Number)
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                        <HiLockClosed className="w-4 h-4 text-cyan-400" />
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Create password"
                        required
                        className="w-full pl-9 pr-10 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-200 cursor-pointer"
                        title={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <HiEyeOff className="w-4 h-4" /> : <HiEye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Dynamic Password Policy Validation Checklist */}
                    <div className="mt-2.5 p-3 rounded-lg bg-black/50 border border-white/5 space-y-1.5">
                      <div className="text-[11px] font-semibold text-gray-400 mb-1">Password Requirements:</div>

                      <div className="flex items-center space-x-2 text-xs">
                        {regPwdCriteria.hasUppercase ? (
                          <HiCheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                        ) : (
                          <HiXCircle className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        )}
                        <span className={regPwdCriteria.hasUppercase ? 'text-emerald-300' : 'text-gray-400'}>
                          At least 1 uppercase letter (A-Z)
                        </span>
                      </div>

                      <div className="flex items-center space-x-2 text-xs">
                        {regPwdCriteria.hasNumber ? (
                          <HiCheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                        ) : (
                          <HiXCircle className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        )}
                        <span className={regPwdCriteria.hasNumber ? 'text-emerald-300' : 'text-gray-400'}>
                          At least 1 number (0-9)
                        </span>
                      </div>

                      <div className="flex items-center space-x-2 text-xs">
                        {regPwdCriteria.hasMinLength ? (
                          <HiCheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                        ) : (
                          <HiXCircle className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        )}
                        <span className={regPwdCriteria.hasMinLength ? 'text-emerald-300' : 'text-gray-400'}>
                          Minimum 6 characters long
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Locked Role Notification */}
                  <div className="p-2.5 rounded-lg bg-cyan-950/20 border border-cyan-800/30 flex items-center space-x-2 text-xs text-cyan-300">
                    <HiAcademicCap className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                    <span>Registered account will automatically receive <strong>Researcher</strong> clearance.</span>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !isRegPasswordValid}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white font-semibold text-sm shadow-lg shadow-cyan-600/30 hover:shadow-cyan-600/40 transition-all duration-200 cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <HiAcademicCap className="w-4 h-4" />
                        <span>Create Researcher Account (Sign Up)</span>
                      </>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <span className="text-xs text-gray-400">Already registered? </span>
                    <button
                      type="button"
                      onClick={() => {
                        setResearcherMode('login');
                        setErrorMessage('');
                      }}
                      className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 underline cursor-pointer"
                    >
                      Sign In (Login)
                    </button>
                  </div>
                </form>
              )}

            </div>
          )}



        </div>

      </div>

    </div>

  );
};

export default LoginPage;
