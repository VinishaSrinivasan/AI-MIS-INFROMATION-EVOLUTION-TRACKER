import api from './api';

export const authService = {
  // Login user with username/email and password
  async login(usernameOrEmail, password) {
    const response = await api.post('/auth/login', {
      username_or_email: usernameOrEmail,
      password,
    });
    return response.data;
  },

  // Register new account (email & password)
  async register(email, password, role = 'user', username = null) {
    const payload = {
      email,
      password,
      role,
    };
    if (username) {
      payload.username = username;
    }
    const response = await api.post('/auth/register', payload);
    return response.data;
  },

  // Fetch current authenticated user profile
  async getMe() {
    const response = await api.get('/auth/me');
    return response.data;
  },

  // Seed default admin/researcher accounts if needed
  async seedDefaults() {
    const response = await api.post('/auth/seed');
    return response.data;
  },

  // Fetch Admin Stats (Admin protected)
  async getAdminStats() {
    const response = await api.get('/admin/stats');
    return response.data;
  },

  // Fetch User/Researcher Overview (User protected)
  async getUserOverview() {
    const response = await api.get('/user/overview');
    return response.data;
  },
};

export default authService;
