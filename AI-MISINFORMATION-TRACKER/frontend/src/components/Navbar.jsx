import React from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  HiShieldCheck, 
  HiAcademicCap, 
  HiLogout, 
  HiSparkles,
  HiDatabase,
  HiSearch,
  HiTrendingUp,
  HiShare,
  HiDocumentDownload,
  HiViewGrid
} from 'react-icons/hi';

const Navbar = () => {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isAdmin = role === 'admin';

  const navLinks = [
    ...(isAdmin ? [{ path: '/admin/dashboard', label: 'Admin Pipeline', icon: HiShieldCheck, adminOnly: true }] : []),
    { path: '/dashboard', label: 'Monitor', icon: HiViewGrid },
    { path: '/detection', label: 'Claim Detection', icon: HiSearch },
    { path: '/evolution', label: 'Evolution Lineage', icon: HiTrendingUp },
    { path: '/influence', label: 'Influence Analysis', icon: HiShare },
    { path: '/reports', label: 'Reports & Export', icon: HiDocumentDownload },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-[#0a0d14]/90 backdrop-blur-xl transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Brand & System Indicator */}
        <div className="flex items-center space-x-3">
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600/30 to-cyan-500/30 border border-violet-500/40 shadow-lg shadow-violet-500/10 group-hover:scale-105 transition-transform">
              <HiSparkles className="w-5 h-5 text-cyan-300" />
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
            </div>

            <div>
              <div className="flex items-center space-x-2">
                <span className="text-sm sm:text-base font-bold tracking-tight bg-gradient-to-r from-white via-gray-200 to-gray-400 bg-clip-text text-transparent">
                  Misinformation Tracker
                </span>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hidden sm:inline-block">
                  v1.0.0
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* Center Nav Links */}
        <nav className="hidden lg:flex items-center space-x-1">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.path;
            return (
              <Link
                key={link.path}
                to={link.path}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  isActive
                    ? link.adminOnly
                      ? 'bg-violet-500/25 text-violet-200 border border-violet-500/50 shadow-sm shadow-violet-500/20'
                      : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm shadow-cyan-500/10'
                    : link.adminOnly
                      ? 'text-violet-400 hover:text-violet-200 hover:bg-violet-500/10 border border-violet-500/20'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? (link.adminOnly ? 'text-violet-300' : 'text-cyan-400') : (link.adminOnly ? 'text-violet-400' : 'text-gray-400')}`} />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Info & Controls */}
        <div className="flex items-center space-x-3">
          
          {/* Database Live Ping */}
          <div className="hidden xl:flex items-center space-x-1.5 text-[11px] font-mono text-gray-300 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-lg">
            <span className="pulse-dot bg-emerald-400"></span>
            <HiDatabase className="w-3.5 h-3.5 text-cyan-400" />
            <span>DB Active</span>
          </div>

          {/* Role Badge */}
          {isAdmin ? (
            <div className="flex items-center space-x-1 px-2.5 py-1 rounded-full badge-admin text-[11px] font-semibold uppercase tracking-wider">
              <HiShieldCheck className="w-3.5 h-3.5 text-violet-400" />
              <span>Admin</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1 px-2.5 py-1 rounded-full badge-user text-[11px] font-semibold uppercase tracking-wider">
              <HiAcademicCap className="w-3.5 h-3.5 text-cyan-400" />
              <span>Researcher</span>
            </div>
          )}

          {/* User Profile Chip */}
          <div className="flex items-center space-x-1.5 text-xs text-gray-200 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-lg">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-[10px] font-bold text-white uppercase">
              {user?.username?.charAt(0) || 'U'}
            </div>
            <span className="font-medium hidden sm:inline">{user?.username || 'User'}</span>
          </div>

          {/* Logout Button */}
          <button
            onClick={handleLogout}
            className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/25 transition cursor-pointer"
            title="Sign Out"
          >
            <HiLogout className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>

        </div>

      </div>

      {/* Mobile Sub-Navigation Bar */}
      <div className="lg:hidden border-t border-white/5 px-4 py-2 flex items-center space-x-2 overflow-x-auto">
        {navLinks.map((link) => {
          const isActive = location.pathname === link.path;
          return (
            <Link
              key={link.path}
              to={link.path}
              className={`text-[11px] px-2.5 py-1 rounded whitespace-nowrap transition ${
                isActive
                  ? link.adminOnly
                    ? 'bg-violet-500/25 text-violet-200 font-bold border border-violet-500/40'
                    : 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                  : link.adminOnly
                    ? 'text-violet-400 hover:text-white'
                    : 'text-gray-400 hover:text-white'
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
};

export default Navbar;
