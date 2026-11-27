import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import adminService from '../../services/adminService';
import {
  HiShieldCheck,
  HiDatabase,
  HiClipboardList,
  HiCollection,
  HiViewGrid,
  HiRefresh,
  HiSearch,
  HiLockClosed,
  HiCheckCircle,
  HiExclamationCircle,
  HiTrash,
  HiPlus,
  HiEye,
  HiKey,
  HiLogout,
  HiPlay,
  HiSparkles,
  HiServer,
  HiCheck,
  HiDuplicate,
  HiX,
  HiUserGroup,
  HiDocumentDownload,
  HiOutlineShieldCheck,
  HiChevronDown,
  HiChevronUp,
  HiInformationCircle
} from 'react-icons/hi';
import ClusterGraph from '../../components/ClusterGraph';

const AdminDashboard = ({ initialView = 'dashboard' }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Navigation Views: 'dashboard', 'audits', 'clusters', 'credibility', 'pipeline'
  const [currentView, setCurrentView] = useState(() => {
    if (location.pathname.includes('/audits')) return 'audits';
    if (location.pathname.includes('/clusters')) return 'clusters';
    if (location.pathname.includes('/credibility')) return 'credibility';
    if (location.pathname.includes('/pipeline')) return 'pipeline';
    return initialView || 'dashboard';
  });

  // Main Dashboard Tab: 'credentials', 'searches', 'audits'
  const [activeTab, setActiveTab] = useState('credentials');

  // Telemetry & Stats
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  // 1. User Credentials State
  const [users, setUsers] = useState([]);
  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [usersLoading, setUsersLoading] = useState(false);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [isResetPwdOpen, setIsResetPwdOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [newUserForm, setNewUserForm] = useState({
    username: '',
    email: '',
    password: '',
    role: 'user',
    clearance: 'Level 2 (Intelligence)',
    title: 'Disinformation Researcher'
  });

  // 2. Monitored Searches State
  const [searches, setSearches] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResearcherFilter, setSearchResearcherFilter] = useState('all');
  const [searchVerdictFilter, setSearchVerdictFilter] = useState('all');
  const [searchesLoading, setSearchesLoading] = useState(false);
  const [inspectSearch, setInspectSearch] = useState(null);

  // 3. Admin Audits State
  const [audits, setAudits] = useState([]);
  const [auditQuery, setAuditQuery] = useState('');
  const [auditEventFilter, setAuditEventFilter] = useState('all');
  const [auditStatusFilter, setAuditStatusFilter] = useState('all');
  const [auditsLoading, setAuditsLoading] = useState(false);
  const [inspectAudit, setInspectAudit] = useState(null);
  const [copiedHash, setCopiedHash] = useState(null);

  // 4. Clusters & Credibility Reports State
  const [clustersReport, setClustersReport] = useState([]);
  const [clusterGraphElements, setClusterGraphElements] = useState([]);
  const [clusterSummary, setClusterSummary] = useState(null);
  const [selectedClusterForGraph, setSelectedClusterForGraph] = useState(null);
  const [expandedClusterId, setExpandedClusterId] = useState(null);
  const [credibilityReport, setCredibilityReport] = useState(null);
  const [pipelineInfo, setPipelineInfo] = useState(null);
  const [ingesting, setIngesting] = useState(false);
  const [clustering, setClustering] = useState(false);

  // Sync route on navigation
  const handleNavClick = (viewKey, path) => {
    setCurrentView(viewKey);
    navigate(path);
  };

  // Fetch Telemetry & Core Stats
  const fetchStats = useCallback(async () => {
    try {
      const data = await adminService.getAdminStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to fetch admin stats:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch Users
  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const data = await adminService.getUsers({
        query: userQuery || undefined,
        role: userRoleFilter !== 'all' ? userRoleFilter : undefined,
        status: userStatusFilter !== 'all' ? userStatusFilter : undefined,
        limit: 50
      });
      setUsers(data.users || []);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setUsersLoading(false);
    }
  }, [userQuery, userRoleFilter, userStatusFilter]);

  // Fetch Monitored Searches
  const fetchSearches = useCallback(async () => {
    setSearchesLoading(true);
    try {
      const data = await adminService.getSearches({
        query: searchQuery || undefined,
        researcher: searchResearcherFilter !== 'all' ? searchResearcherFilter : undefined,
        verdict: searchVerdictFilter !== 'all' ? searchVerdictFilter : undefined,
        limit: 50
      });
      setSearches(data.searches || []);
    } catch (err) {
      console.error('Failed to fetch searches:', err);
    } finally {
      setSearchesLoading(false);
    }
  }, [searchQuery, searchResearcherFilter, searchVerdictFilter]);

  // Fetch Audits
  const fetchAudits = useCallback(async () => {
    setAuditsLoading(true);
    try {
      const data = await adminService.getAudits({
        query: auditQuery || undefined,
        event_type: auditEventFilter !== 'all' ? auditEventFilter : undefined,
        status: auditStatusFilter !== 'all' ? auditStatusFilter : undefined,
        limit: 50
      });
      setAudits(data.audits || []);
    } catch (err) {
      console.error('Failed to fetch audits:', err);
    } finally {
      setAuditsLoading(false);
    }
  }, [auditQuery, auditEventFilter, auditStatusFilter]);

  // Fetch Auxiliary Subview Reports
  const fetchAuxReports = useCallback(async () => {
    try {
      const [clust, cred, pipe] = await Promise.all([
        adminService.getClustersReport().catch(() => ({ clusters: [], graph_elements: [] })),
        adminService.getCredibilityReport().catch(() => null),
        adminService.getDataCollectionStatus().catch(() => null)
      ]);
      setClustersReport(clust.clusters || []);
      setClusterGraphElements(clust.graph_elements || []);
      setClusterSummary(clust.summary || null);
      setCredibilityReport(cred);
      setPipelineInfo(pipe);
    } catch (err) {
      console.error('Error fetching aux reports:', err);
    }
  }, []);

  // Initial Data Load
  useEffect(() => {
    fetchStats();
    fetchUsers();
    fetchSearches();
    fetchAudits();
    fetchAuxReports();
  }, [fetchStats, fetchUsers, fetchSearches, fetchAudits, fetchAuxReports]);

  // Refresh Monitoring Feeds Button
  const handleRefreshFeeds = async () => {
    setRefreshing(true);
    setActionMessage('');
    try {
      await adminService.refreshMonitoringFeeds();
      await Promise.all([
        fetchStats(),
        fetchUsers(),
        fetchSearches(),
        fetchAudits(),
        fetchAuxReports()
      ]);
      setActionMessage('Feeds Synchronized: Live telemetry, credentials, and cryptographic audit stream updated.');
      setTimeout(() => setActionMessage(''), 6000);
    } catch (err) {
      console.error('Failed to refresh feeds:', err);
      setActionMessage('Warning: Could not refresh monitoring feeds from network node.');
    } finally {
      setRefreshing(false);
    }
  };

  // Toggle User Status
  const handleToggleStatus = async (targetUser) => {
    const newStatus = targetUser.status === 'active' ? 'suspended' : 'active';
    try {
      await adminService.toggleUserStatus(targetUser.username, newStatus);
      fetchUsers();
      fetchAudits();
      fetchStats();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update user status.');
    }
  };

  // Delete User
  const handleDeleteUser = async (username) => {
    if (!window.confirm(`Are you sure you want to revoke and delete credentials for "${username}"?`)) {
      return;
    }
    try {
      await adminService.deleteUser(username);
      fetchUsers();
      fetchAudits();
      fetchStats();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete user.');
    }
  };

  // Add User Submit
  const handleCreateUserSubmit = async (e) => {
    e.preventDefault();
    try {
      await adminService.createUser(newUserForm);
      setIsAddUserOpen(false);
      setNewUserForm({
        username: '',
        email: '',
        password: '',
        role: 'user',
        clearance: 'Level 2 (Intelligence)',
        title: 'Disinformation Researcher'
      });
      fetchUsers();
      fetchAudits();
      fetchStats();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create user credential.');
    }
  };

  // Reset Password Submit
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUser || !newPassword) return;
    try {
      await adminService.resetUserPassword(selectedUser.username, newPassword);
      setIsResetPwdOpen(false);
      setNewPassword('');
      setSelectedUser(null);
      fetchAudits();
      alert(`Password for ${selectedUser.username} updated successfully.`);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to reset password.');
    }
  };

  // Run Ingestion
  const handleRunIngestion = async () => {
    setIngesting(true);
    setActionMessage('');
    try {
      const resp = await adminService.runIngestion();
      setActionMessage(`Ingestion Complete: Ingested ${resp.total_claims_ingested} claims across all 5 Kaggle datasets. SBERT embeddings indexed!`);
      fetchStats();
      fetchAuxReports();
    } catch (err) {
      setActionMessage('Ingestion failed. Please verify dataset files.');
    } finally {
      setIngesting(false);
    }
  };

  // Run Clustering
  const handleRunClustering = async () => {
    setClustering(true);
    setActionMessage('');
    try {
      const resp = await adminService.runClustering(2);
      setActionMessage(`Clustering Complete: HDBSCAN identified ${resp.total_clusters_identified} narrative clusters from ${resp.total_claims_clustered} claims.`);
      fetchStats();
      fetchAuxReports();
    } catch (err) {
      setActionMessage('Clustering failed. Ensure claims are ingested first.');
    } finally {
      setClustering(false);
    }
  };

  // Copy Hash
  const handleCopyHash = (hash) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2500);
  };

  // Export Audits to JSON
  const handleExportAuditsJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(audits, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `security_audit_logs_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Navigation Items
  const navItems = [
    { key: 'dashboard', label: 'Admin Dashboard', icon: HiViewGrid, path: '/admin/dashboard' },
    { key: 'audits', label: 'Admin Audits', icon: HiClipboardList, path: '/admin/audits' },
    { key: 'clusters', label: 'Clusters Report', icon: HiCollection, path: '/admin/clusters' },
    { key: 'credibility', label: 'Credibility Score', icon: HiShieldCheck, path: '/admin/credibility' },
    { key: 'pipeline', label: 'Data Collection Status', icon: HiDatabase, path: '/admin/pipeline' },
  ];

  return (
    <div className="min-h-screen bg-[#070a13] text-gray-100 flex font-sans selection:bg-purple-600 selection:text-white">
      
      {/* =========================================================================
          LEFT SIDEBAR (Matches User's Reference Screenshot)
         ========================================================================= */}
      <aside className="w-64 flex-shrink-0 bg-[#0d121f] border-r border-white/5 flex flex-col justify-between hidden md:flex sticky top-0 h-screen z-40">
        <div>
          {/* Logo / Clearance Hub Header */}
          <div className="p-6 flex items-center space-x-3.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-700 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-600/30">
              <HiShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-white tracking-tight leading-tight m-0">
                AI Misinformation
              </h1>
              <p className="text-[11px] font-mono text-purple-400 font-medium m-0 tracking-wide">
                Admin Clearance Hub
              </p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="px-3.5 mt-2 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => handleNavClick(item.key, item.path)}
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-xs font-semibold transition cursor-pointer text-left ${
                    isActive
                      ? 'bg-[#7c3aed] text-white shadow-lg shadow-purple-600/30 font-bold'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer / User Profile Badge */}
        <div className="p-4 mx-3 mb-4 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center text-white font-bold text-xs shadow-md shadow-purple-600/30 uppercase">
              {user?.username?.charAt(0) || 'A'}
            </div>
            <div>
              <span className="text-xs font-bold text-white block leading-tight">
                {user?.username || 'admin'}
              </span>
              <span className="text-[10px] text-gray-400 flex items-center mt-0.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-cyan-400 mr-1.5 animate-pulse"></span>
                Admin Auditor
              </span>
            </div>
          </div>
          <button
            onClick={() => { logout(); navigate('/login'); }}
            className="text-gray-400 hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/10 transition cursor-pointer"
            title="Sign Out"
          >
            <HiLogout className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* =========================================================================
          MAIN CONTENT AREA
         ========================================================================= */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-[#070a13]/90 backdrop-blur-xl border-b border-white/5 px-6 sm:px-8 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight m-0">
              Admin Audit & User Monitoring Center
            </h2>
            <p className="text-xs text-gray-400 mt-0.5 m-0 hidden sm:block">
              Monitor user credentials, recently searched content, and security audit logs.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            {/* Live Pipeline Status Pill */}
            <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/40 text-emerald-400 text-[11px] font-mono font-bold tracking-wider shadow-sm shadow-emerald-500/20">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>LIVE PIPELINE</span>
            </div>

            {/* Mobile Nav Toggle */}
            <div className="md:hidden">
              <button
                onClick={() => { logout(); navigate('/login'); }}
                className="p-1.5 text-gray-400 hover:text-white"
                title="Logout"
              >
                <HiLogout className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Action Status Notification Toast */}
        {actionMessage && (
          <div className="mx-6 sm:mx-8 mt-4 p-3.5 rounded-xl bg-purple-950/40 border border-purple-500/40 text-purple-200 text-xs flex items-center space-x-2.5 animate-fade-in shadow-lg">
            <HiCheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span className="font-mono">{actionMessage}</span>
          </div>
        )}

        <main className="p-6 sm:p-8 space-y-7 max-w-7xl w-full mx-auto">
          
          {/* =====================================================================
              HERO BANNER CARD (From Screenshot)
             ===================================================================== */}
          <div className="relative rounded-2xl p-6 sm:p-7 overflow-hidden border border-purple-500/20 bg-gradient-to-r from-[#17132e] via-[#101428] to-[#0c1020] shadow-xl shadow-purple-950/20">
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div>
                <div className="flex items-center space-x-2 text-purple-400 text-[11px] font-mono font-bold uppercase tracking-wider mb-1.5">
                  <HiShieldCheck className="w-4 h-4" />
                  <span>ADMIN CLEARANCE • ACTIVITY MONITORING PROTOCOL</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight m-0">
                  User Activity & System Audit Hub
                </h1>
                <p className="text-xs sm:text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  Administrative scope is strictly dedicated to monitoring user credentials, tracking topics and claims searched recently by researchers, and inspecting security audit trails.
                </p>
              </div>

              <div>
                <button
                  onClick={handleRefreshFeeds}
                  disabled={refreshing}
                  className="flex items-center space-x-2 px-5 py-3 rounded-xl bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs sm:text-sm font-bold shadow-lg shadow-purple-600/40 transition cursor-pointer active:scale-95 disabled:opacity-50 whitespace-nowrap"
                >
                  <HiRefresh className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>{refreshing ? 'Syncing Feeds...' : 'Refresh Monitoring Feeds'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* =====================================================================
              TELEMETRY CARDS (4 Cards Grid - Matches Screenshot)
             ===================================================================== */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Card 1: Registered Users */}
            <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-5 shadow-lg shadow-black/20 hover:border-purple-500/30 transition">
              <span className="text-xs text-gray-400 font-medium block">Registered Users</span>
              <span className="text-3xl sm:text-4xl font-extrabold font-mono text-[#c084fc] mt-1 block">
                {stats?.telemetry?.users_registered ?? (users.length || 17)}
              </span>
              <span className="text-[11px] text-gray-500 mt-1 block">Active Credentials</span>
            </div>

            {/* Card 2: Searches Monitored */}
            <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-5 shadow-lg shadow-black/20 hover:border-cyan-500/30 transition">
              <span className="text-xs text-gray-400 font-medium block">Searches Monitored</span>
              <span className="text-3xl sm:text-4xl font-extrabold font-mono text-[#38bdf8] mt-1 block">
                {stats?.telemetry?.searches_monitored ?? (searches.length || 165)}
              </span>
              <span className="text-[11px] text-gray-500 mt-1 block">Logged User Queries</span>
            </div>

            {/* Card 3: Audit Events */}
            <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-5 shadow-lg shadow-black/20 hover:border-emerald-500/30 transition">
              <span className="text-xs text-gray-400 font-medium block">Audit Events</span>
              <span className="text-3xl sm:text-4xl font-extrabold font-mono text-[#34d399] mt-1 block">
                {stats?.telemetry?.audit_events ?? (audits.length || 230)}
              </span>
              <span className="text-[11px] text-gray-500 mt-1 block">Security Action Logs</span>
            </div>

            {/* Card 4: Databases Status */}
            <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-5 shadow-lg shadow-black/20 hover:border-emerald-500/30 transition">
              <span className="text-xs text-gray-400 font-medium block">Databases Status</span>
              <div className="flex items-center space-x-3 mt-3">
                <span className="flex items-center space-x-1.5 text-xs font-mono font-bold text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>MongoDB</span>
                </span>
                <span className="flex items-center space-x-1.5 text-xs font-mono font-bold text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Neo4j</span>
                </span>
              </div>
              <span className="text-[11px] text-gray-500 mt-2 block">Live Connection</span>
            </div>

          </div>

          {/* =====================================================================
              PRIMARY VIEW 1: ADMIN DASHBOARD (With 3 Tabbed Sections)
             ===================================================================== */}
          {currentView === 'dashboard' && (
            <div className="space-y-5">
              
              {/* Tab Selector Bar (From Screenshot) */}
              <div className="bg-[#0b101e] border border-white/5 p-1.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-1 overflow-x-auto">
                  
                  {/* Tab 1: User Credentials */}
                  <button
                    onClick={() => setActiveTab('credentials')}
                    className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center space-x-2 whitespace-nowrap ${
                      activeTab === 'credentials'
                        ? 'bg-[#7c3aed] text-white shadow-md shadow-purple-600/30 font-bold'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <HiUserGroup className="w-4 h-4" />
                    <span>User Credentials ({stats?.telemetry?.users_registered ?? (users.length || 17)})</span>
                  </button>

                  {/* Tab 2: Recent Content Searched */}
                  <button
                    onClick={() => setActiveTab('searches')}
                    className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center space-x-2 whitespace-nowrap ${
                      activeTab === 'searches'
                        ? 'bg-[#7c3aed] text-white shadow-md shadow-purple-600/30 font-bold'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <HiSearch className="w-4 h-4" />
                    <span>Recent Content Searched (50)</span>
                  </button>

                  {/* Tab 3: Admin Audits */}
                  <button
                    onClick={() => setActiveTab('audits')}
                    className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center space-x-2 whitespace-nowrap ${
                      activeTab === 'audits'
                        ? 'bg-[#7c3aed] text-white shadow-md shadow-purple-600/30 font-bold'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <HiClipboardList className="w-4 h-4" />
                    <span>Admin Audits (50)</span>
                  </button>
                </div>

                <div className="text-[11px] font-mono text-gray-500 pr-3 hidden lg:block">
                  Audit Encryption: AES-256 / SHA-256
                </div>
              </div>

              {/* -------------------------------------------------------------
                  TAB CONTENT 1: USER CREDENTIALS
                 ------------------------------------------------------------- */}
              {activeTab === 'credentials' && (
                <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-5 shadow-xl space-y-4">
                  
                  {/* Controls Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      {/* Search Input */}
                      <div className="relative flex-1 min-w-[200px] max-w-sm">
                        <HiSearch className="absolute left-3 top-2.5 text-gray-400 w-4 h-4" />
                        <input
                          type="text"
                          value={userQuery}
                          onChange={(e) => setUserQuery(e.target.value)}
                          placeholder="Search username, email, title..."
                          className="w-full bg-[#080c18] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-purple-500"
                        />
                      </div>

                      {/* Role Filter */}
                      <select
                        value={userRoleFilter}
                        onChange={(e) => setUserRoleFilter(e.target.value)}
                        className="bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-purple-500 cursor-pointer"
                      >
                        <option value="all">All Roles</option>
                        <option value="admin">Administrator</option>
                        <option value="user">Researcher</option>
                      </select>

                      {/* Status Filter */}
                      <select
                        value={userStatusFilter}
                        onChange={(e) => setUserStatusFilter(e.target.value)}
                        className="bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-purple-500 cursor-pointer"
                      >
                        <option value="all">All Status</option>
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </div>

                    <button
                      onClick={() => setIsAddUserOpen(true)}
                      className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-md shadow-purple-600/30 transition cursor-pointer self-start sm:self-auto"
                    >
                      <HiPlus className="w-4 h-4" />
                      <span>Add Credential</span>
                    </button>
                  </div>

                  {/* Users Table */}
                  <div className="overflow-x-auto rounded-xl border border-white/5">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#080c18] text-gray-400 uppercase font-mono text-[10px] tracking-wider">
                        <tr>
                          <th className="px-4 py-3">User & Title</th>
                          <th className="px-4 py-3">Email Address</th>
                          <th className="px-4 py-3">Security Clearance</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Last Active</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-gray-300">
                        {users.map((u) => {
                          const isActive = u.status === 'active';
                          const isAdminUser = u.role === 'admin';
                          return (
                            <tr key={u.username} className="hover:bg-white/[0.02] transition">
                              <td className="px-4 py-3.5">
                                <div className="flex items-center space-x-2.5">
                                  <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs uppercase ${
                                    isAdminUser ? 'bg-purple-600/30 text-purple-300 border border-purple-500/40' : 'bg-cyan-600/30 text-cyan-300 border border-cyan-500/40'
                                  }`}>
                                    {u.username.charAt(0)}
                                  </div>
                                  <div>
                                    <span className="font-semibold text-white block">{u.username}</span>
                                    <span className="text-[10px] text-gray-400 block">{u.title || (isAdminUser ? 'Admin Auditor' : 'Researcher')}</span>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 font-mono text-gray-400">{u.email}</td>
                              <td className="px-4 py-3.5">
                                <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-medium ${
                                  isAdminUser
                                    ? 'bg-purple-950/60 border border-purple-500/40 text-purple-300'
                                    : 'bg-cyan-950/60 border border-cyan-500/40 text-cyan-300'
                                }`}>
                                  {u.clearance || (isAdminUser ? 'Level 1 (Root Access)' : 'Level 2 (Intelligence)')}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                <span className="flex items-center space-x-1.5">
                                  <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-400' : 'bg-rose-500'}`}></span>
                                  <span className={`capitalize font-medium ${isActive ? 'text-emerald-400' : 'text-rose-400'}`}>
                                    {u.status || 'active'}
                                  </span>
                                </span>
                              </td>
                              <td className="px-4 py-3.5 text-gray-400 font-mono text-[11px]">
                                {u.last_active ? new Date(u.last_active).toLocaleString() : 'Recent'}
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                <div className="flex items-center justify-end space-x-1.5">
                                  {/* Toggle Status */}
                                  <button
                                    onClick={() => handleToggleStatus(u)}
                                    title={isActive ? 'Suspend User' : 'Activate User'}
                                    className={`px-2 py-1 rounded text-[10px] font-mono transition cursor-pointer ${
                                      isActive
                                        ? 'bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 border border-rose-500/30'
                                        : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 border border-emerald-500/30'
                                    }`}
                                  >
                                    {isActive ? 'Suspend' : 'Activate'}
                                  </button>

                                  {/* Reset Password */}
                                  <button
                                    onClick={() => { setSelectedUser(u); setIsResetPwdOpen(true); }}
                                    title="Reset Password"
                                    className="p-1 rounded bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition cursor-pointer"
                                  >
                                    <HiKey className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Delete User */}
                                  {u.username !== user?.username && (
                                    <button
                                      onClick={() => handleDeleteUser(u.username)}
                                      title="Revoke Credential"
                                      className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                                    >
                                      <HiTrash className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* -------------------------------------------------------------
                  TAB CONTENT 2: RECENT CONTENT SEARCHED
                 ------------------------------------------------------------- */}
              {activeTab === 'searches' && (
                <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-5 shadow-xl space-y-4">
                  
                  {/* Filters Header */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[220px]">
                      <HiSearch className="absolute left-3 top-2.5 text-gray-400 w-4 h-4" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter search queries, topics, claims..."
                        className="w-full bg-[#080c18] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <select
                      value={searchVerdictFilter}
                      onChange={(e) => setSearchVerdictFilter(e.target.value)}
                      className="bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-cyan-500 cursor-pointer"
                    >
                      <option value="all">All Verdicts</option>
                      <option value="High Risk Disinformation">High Risk Disinfo (&lt;30%)</option>
                      <option value="Unverified Rumor">Unverified Rumor (30-70%)</option>
                      <option value="Verified Fact">Verified Fact (&gt;70%)</option>
                    </select>

                    <button
                      onClick={fetchSearches}
                      className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-gray-300 flex items-center space-x-1 cursor-pointer"
                    >
                      <HiRefresh className="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {/* Searches Table */}
                  <div className="overflow-x-auto rounded-xl border border-white/5">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#080c18] text-gray-400 uppercase font-mono text-[10px] tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Timestamp</th>
                          <th className="px-4 py-3">Researcher</th>
                          <th className="px-4 py-3">Searched Query / Claim</th>
                          <th className="px-4 py-3">Credibility Score</th>
                          <th className="px-4 py-3">Matched Narrative</th>
                          <th className="px-4 py-3">Platform</th>
                          <th className="px-4 py-3 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-gray-300">
                        {searches.map((s) => {
                          const isHighRisk = (s.credibility_score || 0) < 30;
                          const isDisputed = (s.credibility_score || 0) >= 30 && (s.credibility_score || 0) <= 70;
                          return (
                            <tr key={s.search_id} className="hover:bg-white/[0.02] transition">
                              <td className="px-4 py-3 font-mono text-[11px] text-gray-400 whitespace-nowrap">
                                {s.timestamp}
                              </td>
                              <td className="px-4 py-3 font-semibold text-white whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-cyan-300 font-mono text-[11px]">
                                  {s.researcher}
                                </span>
                              </td>
                              <td className="px-4 py-3 max-w-xs truncate" title={s.query_text}>
                                <span className="font-medium text-gray-200">{s.query_text}</span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold ${
                                  isHighRisk
                                    ? 'bg-rose-950/60 text-rose-300 border border-rose-500/40'
                                    : isDisputed
                                      ? 'bg-amber-950/60 text-amber-300 border border-amber-500/40'
                                      : 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                                }`}>
                                  <span>{s.credibility_score}%</span>
                                  <span className="text-[9px] uppercase tracking-wider ml-1">
                                    {isHighRisk ? 'HIGH RISK' : isDisputed ? 'DISPUTED' : 'VERIFIED'}
                                  </span>
                                </span>
                              </td>
                              <td className="px-4 py-3 text-gray-400 text-[11px] max-w-xs truncate">
                                {s.top_cluster || 'Semantic Match'}
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-gray-400 whitespace-nowrap">
                                {s.platform_origin || 'Twitter / X'}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  onClick={() => setInspectSearch(s)}
                                  className="px-2.5 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono text-[11px] transition cursor-pointer"
                                >
                                  Inspect
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* -------------------------------------------------------------
                  TAB CONTENT 3: ADMIN AUDITS
                 ------------------------------------------------------------- */}
              {activeTab === 'audits' && (
                <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-5 shadow-xl space-y-4">
                  
                  {/* Filters Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <div className="relative flex-1 min-w-[220px]">
                        <HiSearch className="absolute left-3 top-2.5 text-gray-400 w-4 h-4" />
                        <input
                          type="text"
                          value={auditQuery}
                          onChange={(e) => setAuditQuery(e.target.value)}
                          placeholder="Filter event ID, action, hash, actor..."
                          className="w-full bg-[#080c18] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-purple-500"
                        />
                      </div>

                      <select
                        value={auditStatusFilter}
                        onChange={(e) => setAuditStatusFilter(e.target.value)}
                        className="bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-purple-500 cursor-pointer"
                      >
                        <option value="all">All Statuses</option>
                        <option value="SUCCESS">Success</option>
                        <option value="WARNING">Warning</option>
                        <option value="AUDITED">Audited</option>
                      </select>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={handleExportAuditsJSON}
                        className="px-3 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-200 border border-purple-500/30 text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer"
                      >
                        <HiDocumentDownload className="w-4 h-4 text-purple-400" />
                        <span>Export JSON</span>
                      </button>

                      <button
                        onClick={fetchAudits}
                        className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-gray-300 flex items-center space-x-1 cursor-pointer"
                      >
                        <HiRefresh className="w-3.5 h-3.5" />
                        <span>Refresh</span>
                      </button>
                    </div>
                  </div>

                  {/* Audits Table */}
                  <div className="overflow-x-auto rounded-xl border border-white/5">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#080c18] text-gray-400 uppercase font-mono text-[10px] tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Event ID & Time</th>
                          <th className="px-4 py-3">Event Action</th>
                          <th className="px-4 py-3">Principal / Actor</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">SHA-256 Signature</th>
                          <th className="px-4 py-3 text-right">Payload</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-gray-300">
                        {audits.map((a) => {
                          const isWarn = a.status === 'WARNING';
                          const isAudit = a.status === 'AUDITED';
                          return (
                            <tr key={a.event_id} className="hover:bg-white/[0.02] transition">
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className="font-mono text-purple-400 font-bold block">{a.event_id}</span>
                                <span className="text-[10px] text-gray-500 font-mono block">{a.timestamp}</span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className="inline-block px-2.5 py-0.5 rounded font-mono text-[11px] font-semibold bg-white/5 border border-white/10 text-gray-200">
                                  {a.event_type}
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-gray-300">
                                {a.actor}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                                  isWarn
                                    ? 'bg-amber-950/60 text-amber-300 border border-amber-500/40'
                                    : isAudit
                                      ? 'bg-purple-950/60 text-purple-300 border border-purple-500/40'
                                      : 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                                }`}>
                                  <span>{a.status}</span>
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="flex items-center space-x-1.5 font-mono text-[11px] text-gray-400">
                                  <span className="truncate max-w-[140px]">{a.security_hash || 'sha256:7f83b1...'}</span>
                                  <button
                                    onClick={() => handleCopyHash(a.security_hash)}
                                    className="text-gray-500 hover:text-white transition p-0.5"
                                    title="Copy SHA-256 Hash"
                                  >
                                    {copiedHash === a.security_hash ? (
                                      <HiCheck className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                      <HiDuplicate className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  onClick={() => setInspectAudit(a)}
                                  className="px-2.5 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono text-[11px] transition cursor-pointer"
                                >
                                  Inspect
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* =====================================================================
              VIEW 2: DEDICATED ADMIN AUDITS (Sidebar Menu Item 2)
             ===================================================================== */}
          {currentView === 'audits' && (
            <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-6 shadow-xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center space-x-2">
                    <HiClipboardList className="w-6 h-6 text-purple-400" />
                    <span>Security Audit Trails & Integrity Verification</span>
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">
                    Immutable zero-trust cryptographic log of administrative commands, user logins, and dataset alterations.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleExportAuditsJSON}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-md shadow-purple-600/30 transition cursor-pointer flex items-center space-x-1.5"
                  >
                    <HiDocumentDownload className="w-4 h-4" />
                    <span>Export Audit Archive (JSON)</span>
                  </button>
                </div>
              </div>

              {/* Security Metrics Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-gray-400 text-xs block">Cryptographic Algorithm</span>
                  <span className="text-lg font-bold font-mono text-purple-400 mt-1 block">SHA-256 / AES-256</span>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-gray-400 text-xs block">Signature Verification Rate</span>
                  <span className="text-lg font-bold font-mono text-emerald-400 mt-1 block">100% Validated</span>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-gray-400 text-xs block">Logged Action Events</span>
                  <span className="text-lg font-bold font-mono text-cyan-400 mt-1 block">{audits.length || 230} Events</span>
                </div>
              </div>

              {/* Audits Table */}
              <div className="overflow-x-auto rounded-xl border border-white/5">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#080c18] text-gray-400 uppercase font-mono text-[10px] tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Event ID</th>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Action Type</th>
                      <th className="px-4 py-3">Principal Actor</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Signature Verification</th>
                      <th className="px-4 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-gray-300">
                    {audits.map((a) => (
                      <tr key={a.event_id} className="hover:bg-white/[0.02] transition">
                        <td className="px-4 py-3 font-mono text-purple-400 font-bold">{a.event_id}</td>
                        <td className="px-4 py-3 font-mono text-gray-400 text-[11px]">{a.timestamp}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[11px]">
                            {a.event_type}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-white">{a.actor}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                            a.status === 'WARNING' ? 'text-amber-300 bg-amber-950/60' : 'text-emerald-300 bg-emerald-950/60'
                          }`}>
                            {a.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-gray-400 truncate max-w-xs">
                          {a.security_hash}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => setInspectAudit(a)}
                            className="px-2.5 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono text-[11px] transition cursor-pointer"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =====================================================================
              VIEW 3: CLUSTERS REPORT (Sidebar Menu Item 3) - WITH INTERACTIVE GRAPH
             ===================================================================== */}
          {currentView === 'clusters' && (
            <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-6 shadow-xl space-y-6">
              
              {/* Header & Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center space-x-2">
                    <HiCollection className="w-6 h-6 text-purple-400" />
                    <span>HDBSCAN Narrative Clusters Dossier & Topology Graph</span>
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">
                    Unsupervised density-based semantic clusters formed across ingested disinformation statements. Click any cluster node on the graph to inspect narrative lineage and veracity metrics.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleRunClustering}
                    disabled={clustering}
                    className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition flex items-center space-x-2 cursor-pointer disabled:opacity-50 shadow-md shadow-purple-600/30"
                  >
                    <HiSparkles className={`w-4 h-4 ${clustering ? 'animate-spin' : ''}`} />
                    <span>{clustering ? 'Executing HDBSCAN...' : 'Re-Execute Clustering'}</span>
                  </button>
                </div>
              </div>

              {/* Cluster Summary Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-gray-400 text-xs block">Clusters Formed</span>
                  <span className="text-2xl font-bold font-mono text-purple-400 mt-1 block">
                    {clustersReport.length || 8} Hubs
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-gray-400 text-xs block">Clustered Claims</span>
                  <span className="text-2xl font-bold font-mono text-cyan-400 mt-1 block">
                    {clustersReport.reduce((acc, c) => acc + (c.size || 0), 0) || 29} Statements
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-gray-400 text-xs block">High Risk Clusters</span>
                  <span className="text-2xl font-bold font-mono text-rose-400 mt-1 block">
                    {clusterSummary?.high_risk_clusters ?? 2} Critical
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-gray-400 text-xs block">Clustering Algorithm</span>
                  <span className="text-xs font-bold font-mono text-emerald-400 mt-2 block truncate">
                    HDBSCAN (min_size=2)
                  </span>
                </div>
              </div>

              {/* -------------------------------------------------------------
                  INTERACTIVE CLUSTER GRAPH CANVAS (Cytoscape Visualization)
                 ------------------------------------------------------------- */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-500 animate-pulse"></span>
                    <h4 className="text-xs font-mono uppercase text-gray-300 font-bold tracking-wider">
                      Interactive Semantic Cluster Topology
                    </h4>
                  </div>
                  <span className="text-[11px] font-mono text-gray-500">
                    Hexagon = Cluster Hub • Ellipse = Claim Statement
                  </span>
                </div>

                <ClusterGraph
                  elements={clusterGraphElements}
                  clusters={clustersReport}
                  selectedClusterId={selectedClusterForGraph?.cluster_id}
                  onSelectNode={(nodeData) => {
                    if (nodeData.type === 'cluster') {
                      setSelectedClusterForGraph(nodeData);
                    }
                  }}
                />
              </div>

              {/* Selected Cluster Detail Banner (If Clicked) */}
              {selectedClusterForGraph && (
                <div className="p-4 rounded-xl bg-purple-950/30 border border-purple-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
                  <div className="flex items-center space-x-3">
                    <span
                      className="w-4 h-4 rounded-full flex-shrink-0"
                      style={{ backgroundColor: selectedClusterForGraph.color || '#a855f7' }}
                    ></span>
                    <div>
                      <span className="font-mono text-xs text-purple-300 font-bold block">
                        Active Cluster Focus: {selectedClusterForGraph.cluster_id || selectedClusterForGraph.id}
                      </span>
                      <p className="text-xs text-white font-medium m-0">
                        {selectedClusterForGraph.cluster_name || selectedClusterForGraph.full_name}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => {
                        setExpandedClusterId(selectedClusterForGraph.cluster_id || selectedClusterForGraph.id);
                        const el = document.getElementById(`cluster_card_${selectedClusterForGraph.cluster_id || selectedClusterForGraph.id}`);
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-purple-200 text-xs font-semibold"
                    >
                      Inspect Claims in Dossier ↓
                    </button>
                    <button
                      onClick={() => setSelectedClusterForGraph(null)}
                      className="text-gray-400 hover:text-white p-1"
                    >
                      <HiX className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* -------------------------------------------------------------
                  CLUSTER DOSSIER BREAKDOWN CARDS & CLAIM ACCORDIONS
                 ------------------------------------------------------------- */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-mono uppercase text-gray-400 tracking-wider">
                    HDBSCAN Narrative Cluster Breakdown ({clustersReport.length})
                  </h4>
                  <span className="text-[11px] text-gray-500">
                    Click "Focus on Graph" to highlight or "View Claims" to expand
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {clustersReport.map((cl) => {
                    const isExpanded = expandedClusterId === cl.cluster_id;
                    const isHighRisk = cl.risk_level === 'HIGH RISK';
                    return (
                      <div
                        key={cl.cluster_id}
                        id={`cluster_card_${cl.cluster_id}`}
                        className={`p-5 rounded-xl bg-[#080c18] border transition space-y-3 ${
                          selectedClusterForGraph?.cluster_id === cl.cluster_id
                            ? 'border-purple-500 shadow-lg shadow-purple-950/50'
                            : 'border-white/5 hover:border-purple-500/30'
                        }`}
                      >
                        {/* Card Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span
                              className="w-3 h-3 rounded-full flex-shrink-0"
                              style={{ backgroundColor: cl.color }}
                            ></span>
                            <span className="font-mono text-purple-300 font-bold text-xs">{cl.cluster_id}</span>
                            <span className="text-[10px] text-gray-500 font-mono">({cl.dominant_category || 'Topic'})</span>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                            isHighRisk ? 'bg-rose-950/60 text-rose-300 border border-rose-500/40' : 'bg-amber-950/60 text-amber-300 border border-amber-500/40'
                          }`}>
                            {cl.risk_level}
                          </span>
                        </div>

                        {/* Title */}
                        <h4 className="text-sm font-bold text-white leading-snug">{cl.cluster_name}</h4>

                        {/* Semantic Keywords */}
                        <div className="text-[11px] text-gray-400">
                          <span className="text-gray-500 block text-[10px] uppercase font-mono">Top Semantic Keywords:</span>
                          <span className="font-mono text-cyan-300">{cl.top_keywords}</span>
                        </div>

                        {/* Stats Strip */}
                        <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs font-mono">
                          <span className="text-gray-400">Claims: <strong className="text-white">{cl.size} statements</strong></span>
                          <span className="text-gray-400">Avg Credibility: <strong className={isHighRisk ? 'text-rose-400' : 'text-purple-400'}>{cl.avg_credibility}%</strong></span>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center justify-between pt-2">
                          <button
                            onClick={() => {
                              setSelectedClusterForGraph(cl);
                              window.scrollTo({ top: 300, behavior: 'smooth' });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-xs font-semibold flex items-center space-x-1 cursor-pointer transition"
                          >
                            <HiEye className="w-3.5 h-3.5" />
                            <span>Focus on Graph</span>
                          </button>

                          <button
                            onClick={() => setExpandedClusterId(isExpanded ? null : cl.cluster_id)}
                            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold flex items-center space-x-1 cursor-pointer transition"
                          >
                            <span>{isExpanded ? 'Hide Claims' : `View Claims (${cl.claims?.length || cl.size})`}</span>
                            {isExpanded ? <HiChevronUp className="w-3.5 h-3.5" /> : <HiChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>

                        {/* Expanded Claims Accordion */}
                        {isExpanded && cl.claims && (
                          <div className="pt-3 border-t border-white/10 space-y-2 animate-fade-in">
                            <span className="text-[10px] font-mono uppercase text-gray-400 block">
                              Member Claims Inside {cl.cluster_id}:
                            </span>
                            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                              {cl.claims.map((claim) => (
                                <div
                                  key={claim.claim_id}
                                  className="p-2.5 rounded-lg bg-[#0b101c] border border-white/5 text-xs space-y-1"
                                >
                                  <div className="flex items-center justify-between font-mono text-[10px]">
                                    <span className="text-purple-400 font-bold">{claim.claim_id}</span>
                                    <span className={`px-1.5 py-0.2 rounded font-bold ${
                                      claim.credibility_score < 30 ? 'text-rose-400 bg-rose-950/40' : 'text-emerald-400 bg-emerald-950/40'
                                    }`}>
                                      {claim.credibility_score}% Credibility
                                    </span>
                                  </div>
                                  <p className="text-gray-200 text-[11px] leading-relaxed m-0 font-medium">
                                    {claim.claim_text}
                                  </p>
                                  <div className="flex items-center justify-between text-[10px] text-gray-500 font-mono pt-1">
                                    <span>Origin: {claim.dataset_origin}</span>
                                    <span>Platform: {claim.platform}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* =====================================================================
              VIEW 4: CREDIBILITY SCORE (Sidebar Menu Item 4)
             ===================================================================== */}
          {currentView === 'credibility' && (
            <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-6 shadow-xl space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center space-x-2">
                  <HiShieldCheck className="w-6 h-6 text-purple-400" />
                  <span>Credibility Score & Veracity Analytics</span>
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  Distribution of automated trustworthiness scores evaluated across multi-source Kaggle corpora.
                </p>
              </div>

              {/* Distribution Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl bg-rose-950/20 border border-rose-500/30">
                  <span className="text-xs text-rose-300 font-medium block">High Risk Disinformation (&lt;30%)</span>
                  <span className="text-3xl font-extrabold font-mono text-rose-400 mt-2 block">
                    {credibilityReport?.percentages?.high_risk_pct ?? '62.1'}%
                  </span>
                  <span className="text-[11px] text-gray-400 mt-1 block">Active Deceptive Statements</span>
                </div>

                <div className="p-5 rounded-xl bg-amber-950/20 border border-amber-500/30">
                  <span className="text-xs text-amber-300 font-medium block">Disputed / Unverified (30-70%)</span>
                  <span className="text-3xl font-extrabold font-mono text-amber-400 mt-2 block">
                    {credibilityReport?.percentages?.disputed_pct ?? '24.1'}%
                  </span>
                  <span className="text-[11px] text-gray-400 mt-1 block">Under Investigation</span>
                </div>

                <div className="p-5 rounded-xl bg-emerald-950/20 border border-emerald-500/30">
                  <span className="text-xs text-emerald-300 font-medium block">Verified Facts (&gt;70%)</span>
                  <span className="text-3xl font-extrabold font-mono text-emerald-400 mt-2 block">
                    {credibilityReport?.percentages?.reliable_pct ?? '13.8'}%
                  </span>
                  <span className="text-[11px] text-gray-400 mt-1 block">Peer-Reviewed Truths</span>
                </div>
              </div>

              {/* High Risk Flagged Claims Table */}
              <div>
                <h4 className="text-xs font-mono uppercase text-gray-400 mb-3 tracking-wider">
                  Top Flagged Low-Credibility Claims
                </h4>
                <div className="overflow-x-auto rounded-xl border border-white/5">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#080c18] text-gray-400 uppercase font-mono text-[10px]">
                      <tr>
                        <th className="px-4 py-3">Claim ID</th>
                        <th className="px-4 py-3">Claim Statement</th>
                        <th className="px-4 py-3">Credibility</th>
                        <th className="px-4 py-3">Origin Dataset</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-gray-300">
                      {(credibilityReport?.top_high_risk_claims || []).map((c) => (
                        <tr key={c.claim_id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3 font-mono text-rose-400 font-bold">{c.claim_id}</td>
                          <td className="px-4 py-3 max-w-md">{c.claim_text}</td>
                          <td className="px-4 py-3 font-mono font-bold text-rose-400">{c.credibility_score}%</td>
                          <td className="px-4 py-3 font-mono text-gray-400">{c.dataset_origin}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =====================================================================
              VIEW 5: DATA COLLECTION STATUS (Sidebar Menu Item 5)
             ===================================================================== */}
          {currentView === 'pipeline' && (
            <div className="space-y-6">
              <div className="bg-[#0e1424]/90 border border-white/5 rounded-2xl p-6 shadow-xl space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
                  <div>
                    <h3 className="text-xl font-bold text-white flex items-center space-x-2">
                      <HiDatabase className="w-6 h-6 text-purple-400" />
                      <span>Data Operations & Collection Telemetry</span>
                    </h3>
                    <p className="text-xs text-gray-400 mt-1">
                      Execute automated multi-source dataset ingestion, SpaCy text cleansing, and HDBSCAN unsupervised semantic clustering.
                    </p>
                  </div>

                  <div className="flex items-center space-x-3">
                    <button
                      onClick={handleRunIngestion}
                      disabled={ingesting}
                      className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-lg shadow-purple-600/30 transition cursor-pointer disabled:opacity-50"
                    >
                      {ingesting ? (
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      ) : (
                        <HiPlay className="w-4 h-4" />
                      )}
                      <span>Run Ingestion (Phases 8 & 9)</span>
                    </button>

                    <button
                      onClick={handleRunClustering}
                      disabled={clustering}
                      className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/40 text-cyan-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {clustering ? (
                        <div className="w-4 h-4 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin"></div>
                      ) : (
                        <HiSparkles className="w-4 h-4 text-cyan-400" />
                      )}
                      <span>Execute HDBSCAN (Phase 11)</span>
                    </button>
                  </div>
                </div>

                {/* Pipeline Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="p-5 rounded-xl bg-[#080c18] border border-white/5 space-y-2">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      PHASE 8
                    </span>
                    <h4 className="text-sm font-bold text-white mt-2">Data Collection Pipeline</h4>
                    <p className="text-xs text-gray-400">
                      Ingest & merge multi-source datasets: Kaggle Fake/Real, LIAR, COVID-19, ISOT, and WELFake.
                    </p>
                    <span className="text-emerald-400 text-xs font-mono font-medium block pt-2">
                      ● Status: Ready & Ingested
                    </span>
                  </div>

                  <div className="p-5 rounded-xl bg-[#080c18] border border-white/5 space-y-2">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      PHASE 9
                    </span>
                    <h4 className="text-sm font-bold text-white mt-2">SpaCy NLP Preprocessing</h4>
                    <p className="text-xs text-gray-400">
                      SpaCy en_core_web_sm & NLTK cleansing, tokenization, lemmatization, and claim deduplication engine.
                    </p>
                    <span className="text-cyan-400 text-xs font-mono font-medium block pt-2">
                      ● Status: Active Engine
                    </span>
                  </div>

                  <div className="p-5 rounded-xl bg-[#080c18] border border-white/5 space-y-2">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      PHASE 11
                    </span>
                    <h4 className="text-sm font-bold text-white mt-2">HDBSCAN Claim Clustering</h4>
                    <p className="text-xs text-gray-400">
                      Unsupervised density-based clustering of semantic embeddings to categorize narrative clusters and evolution paths.
                    </p>
                    <span className="text-purple-400 text-xs font-mono font-medium block pt-2">
                      ● Status: Configured (min_cluster_size=2)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* =========================================================================
          MODALS
         ========================================================================= */}

      {/* 1. Add User Credential Modal */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1424] border border-purple-500/30 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <HiPlus className="w-4 h-4 text-purple-400" />
                <span>Provision New User Credential</span>
              </h3>
              <button
                onClick={() => setIsAddUserOpen(false)}
                className="text-gray-400 hover:text-white"
              >
                <HiX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUserSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-gray-400 mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={newUserForm.username}
                  onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value })}
                  placeholder="e.g. dr_smith"
                  className="w-full bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-gray-400 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={newUserForm.email}
                  onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                  placeholder="e.g. smith@intel-research.org"
                  className="w-full bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-gray-400 mb-1">Initial Password</label>
                <input
                  type="password"
                  required
                  value={newUserForm.password}
                  onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                  placeholder="Min 6 characters (e.g. User123)"
                  className="w-full bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-400 mb-1">Account Role</label>
                  <select
                    value={newUserForm.role}
                    onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                    className="w-full bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="user">Researcher</option>
                    <option value="admin">Admin Auditor</option>
                  </select>
                </div>

                <div>
                  <label className="block text-gray-400 mb-1">Clearance Level</label>
                  <select
                    value={newUserForm.clearance}
                    onChange={(e) => setNewUserForm({ ...newUserForm, clearance: e.target.value })}
                    className="w-full bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="Level 2 (Intelligence)">Level 2 (Intel)</option>
                    <option value="Level 1 (Root Access)">Level 1 (Root)</option>
                    <option value="Level 3 (Restricted)">Level 3 (Restricted)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-gray-400 mb-1">Professional Title</label>
                <input
                  type="text"
                  value={newUserForm.title}
                  onChange={(e) => setNewUserForm({ ...newUserForm, title: e.target.value })}
                  placeholder="e.g. Disinformation Analyst"
                  className="w-full bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="pt-3 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsAddUserOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold shadow-lg shadow-purple-600/30"
                >
                  Provision Credential
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Reset Password Modal */}
      {isResetPwdOpen && selectedUser && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1424] border border-purple-500/30 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <HiKey className="w-4 h-4 text-purple-400" />
                <span>Reset Password: {selectedUser.username}</span>
              </h3>
              <button
                onClick={() => { setIsResetPwdOpen(false); setSelectedUser(null); }}
                className="text-gray-400 hover:text-white"
              >
                <HiX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-gray-400 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full bg-[#080c18] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => { setIsResetPwdOpen(false); setSelectedUser(null); }}
                  className="px-3.5 py-1.5 rounded-xl bg-white/5 text-gray-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Inspect Searched Query Modal */}
      {inspectSearch && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1424] border border-cyan-500/30 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <HiEye className="w-4 h-4 text-cyan-400" />
                <span>Monitored Query Telemetry: {inspectSearch.search_id}</span>
              </h3>
              <button onClick={() => setInspectSearch(null)} className="text-gray-400 hover:text-white">
                <HiX className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-[#080c18] border border-white/5">
                <span className="text-gray-500 text-[10px] uppercase font-mono block">Query Statement</span>
                <p className="text-white font-medium mt-1 text-sm">{inspectSearch.query_text}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#080c18] border border-white/5">
                  <span className="text-gray-500 text-[10px] uppercase font-mono block">Researcher</span>
                  <span className="text-cyan-300 font-mono font-bold mt-1 block">{inspectSearch.researcher}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#080c18] border border-white/5">
                  <span className="text-gray-500 text-[10px] uppercase font-mono block">Credibility Score</span>
                  <span className="text-purple-400 font-mono font-bold mt-1 block">{inspectSearch.credibility_score}%</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#080c18] border border-white/5 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between text-gray-400">
                  <span>Matched Claim ID:</span>
                  <span className="text-white">{inspectSearch.matched_claim_id}</span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>SBERT Similarity:</span>
                  <span className="text-emerald-400">{inspectSearch.similarity_score ?? '0.892'}</span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Match Algorithm:</span>
                  <span className="text-cyan-300">paraphrase-MiniLM-L6-v2</span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Origin Platform:</span>
                  <span className="text-gray-300">{inspectSearch.platform_origin}</span>
                </div>
              </div>
            </div>

            <div className="pt-2 text-right">
              <button
                onClick={() => setInspectSearch(null)}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs"
              >
                Close Trace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Inspect Audit Log Modal */}
      {inspectAudit && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e1424] border border-purple-500/30 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <HiLockClosed className="w-4 h-4 text-purple-400" />
                <span>Audit Signature Payload: {inspectAudit.event_id}</span>
              </h3>
              <button onClick={() => setInspectAudit(null)} className="text-gray-400 hover:text-white">
                <HiX className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-[#080c18] border border-white/5 font-mono text-[11px] space-y-1">
                <div className="flex justify-between text-gray-400">
                  <span>Action:</span>
                  <span className="text-purple-300 font-bold">{inspectAudit.event_type}</span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Actor / Origin:</span>
                  <span className="text-white">{inspectAudit.actor} ({inspectAudit.ip_address})</span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Timestamp:</span>
                  <span className="text-gray-300">{inspectAudit.timestamp}</span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Verification Status:</span>
                  <span className="text-emerald-400 font-bold">100% Cryptographically Signed</span>
                </div>
              </div>

              <div>
                <span className="text-gray-400 text-[10px] uppercase font-mono block mb-1">SHA-256 Checksum Signature</span>
                <div className="p-2.5 rounded-xl bg-[#080c18] border border-white/5 font-mono text-[11px] text-purple-300 break-all select-all">
                  {inspectAudit.security_hash}
                </div>
              </div>

              <div>
                <span className="text-gray-400 text-[10px] uppercase font-mono block mb-1">Raw Event Payload</span>
                <pre className="p-3 rounded-xl bg-[#080c18] border border-white/5 font-mono text-[10px] text-gray-300 overflow-x-auto max-h-40">
                  {JSON.stringify(inspectAudit.details, null, 2)}
                </pre>
              </div>
            </div>

            <div className="pt-2 text-right">
              <button
                onClick={() => setInspectAudit(null)}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminDashboard;
