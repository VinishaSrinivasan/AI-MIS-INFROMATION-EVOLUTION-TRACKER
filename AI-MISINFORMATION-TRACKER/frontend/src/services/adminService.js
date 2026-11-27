import api from './api';

export const adminService = {
  // Fetch Admin Stats & Telemetry
  async getAdminStats() {
    const response = await api.get('/admin/stats');
    return response.data;
  },

  // Refresh Monitoring Feeds
  async refreshMonitoringFeeds() {
    const response = await api.post('/admin/refresh-feeds');
    return response.data;
  },

  // List User Credentials with optional filters
  async getUsers(params = {}) {
    const response = await api.get('/admin/users', { params });
    return response.data;
  },

  // Create new user credential
  async createUser(userData) {
    const response = await api.post('/admin/users', userData);
    return response.data;
  },

  // Toggle user status (active / suspended)
  async toggleUserStatus(username, status) {
    const response = await api.patch(`/admin/users/${username}/status`, { status });
    return response.data;
  },

  // Reset user password
  async resetUserPassword(username, newPassword) {
    const response = await api.patch(`/admin/users/${username}/reset-password`, { new_password: newPassword });
    return response.data;
  },

  // Delete/Revoke user credential
  async deleteUser(username) {
    const response = await api.delete(`/admin/users/${username}`);
    return response.data;
  },

  // Monitored Searches
  async getSearches(params = {}) {
    const response = await api.get('/admin/searches', { params });
    return response.data;
  },

  // Security Audit Logs
  async getAudits(params = {}) {
    const response = await api.get('/admin/audits', { params });
    return response.data;
  },

  // Clusters Report
  async getClustersReport() {
    const response = await api.get('/admin/clusters-report');
    return response.data;
  },

  // Credibility Score Analytics
  async getCredibilityReport() {
    const response = await api.get('/admin/credibility-report');
    return response.data;
  },

  // Data Collection & Pipeline Status
  async getDataCollectionStatus() {
    const response = await api.get('/admin/data-collection-status');
    return response.data;
  },

  // Trigger Data Ingestion (Phases 8 & 9)
  async runIngestion() {
    const response = await api.post('/pipeline/ingest');
    return response.data;
  },

  // Trigger HDBSCAN Clustering (Phase 11)
  async runClustering(minClusterSize = 2) {
    const response = await api.post(`/pipeline/cluster?min_cluster_size=${minClusterSize}`);
    return response.data;
  }
};

export default adminService;
