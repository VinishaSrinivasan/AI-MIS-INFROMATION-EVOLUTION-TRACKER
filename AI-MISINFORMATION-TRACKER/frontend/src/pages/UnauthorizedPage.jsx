import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { HiShieldExclamation, HiArrowLeft, HiLogout } from 'react-icons/hi';

const UnauthorizedPage = () => {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleReturn = () => {
    if (role === 'admin') {
      navigate('/admin/dashboard');
    } else {
      navigate('/dashboard');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 bg-[#0a0d14] text-white">
      <div className="max-w-md w-full glass-panel p-8 rounded-2xl border border-rose-500/30 shadow-2xl text-center">
        
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 mb-5 shadow-lg shadow-rose-500/10">
          <HiShieldExclamation className="w-8 h-8" />
        </div>

        <h1 className="text-2xl font-bold text-white mb-2">
          403 - Module Access Denied
        </h1>

        <p className="text-sm text-gray-300 mb-4">
          Your current account role does not have authorization to view this module.
        </p>

        <div className="bg-black/40 rounded-xl p-4 border border-white/5 text-left text-xs space-y-2 mb-6">
          <div className="flex justify-between">
            <span className="text-gray-400">Authenticated User:</span>
            <span className="font-mono text-cyan-300 font-semibold">{user?.username || 'Unknown'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Assigned Role:</span>
            <span className={`font-mono font-semibold uppercase ${role === 'admin' ? 'text-violet-400' : 'text-cyan-400'}`}>
              {role || 'None'}
            </span>
          </div>
          <div className="pt-2 border-t border-white/10 text-gray-400 leading-relaxed">
            <span className="text-amber-300 font-semibold">Strict Segregation Policy:</span>
            {role === 'admin' 
              ? ' Administrators cannot access user research dashboards.'
              : ' Researchers cannot access data ingestion or administrative controls.'}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleReturn}
            className="flex-1 py-2.5 px-4 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold flex items-center justify-center space-x-1.5 transition cursor-pointer shadow-md shadow-violet-600/25"
          >
            <HiArrowLeft className="w-4 h-4" />
            <span>Return to My Dashboard</span>
          </button>

          <button
            onClick={handleLogout}
            className="py-2.5 px-4 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white text-xs font-medium flex items-center justify-center space-x-1.5 transition cursor-pointer"
          >
            <HiLogout className="w-4 h-4" />
            <span>Switch Account</span>
          </button>
        </div>

      </div>
    </div>
  );
};

export default UnauthorizedPage;
