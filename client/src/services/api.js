import axios from 'axios';

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const api = axios.create({
  baseURL: `${API_ORIGIN}/api`,
  // 60s accommodates Render free-tier cold starts (~50s) without aborting sales mid-flight
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('booktrack_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isAuthRoute =
        error.config?.url?.includes('/auth/login') ||
        error.config?.url?.includes('/auth/register');
      if (!isAuthRoute) {
        localStorage.removeItem('booktrack_token');
        window.dispatchEvent(new Event('booktrack:unauthorized'));
      }
    }
    const message =
      error.response?.data?.message ||
      error.message ||
      'Unable to connect to the server.';
    return Promise.reject(new Error(message));
  }
);

export const authApi = {
  register: (data) => api.post('/auth/register', data).then((r) => r.data.data),
  login: (data) => api.post('/auth/login', data).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data.data),
  resetPassword: (data) => api.post('/auth/reset-password', data).then((r) => r.data.data),
};

export const booksApi = {
  list: (params) => api.get('/books', { params }).then((r) => r.data.data),
  get: (id) => api.get(`/books/${id}`).then((r) => r.data.data),
  create: (formData) =>
    api
      .post('/books', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data),
  update: (id, formData) =>
    api
      .put(`/books/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data),
  archive: (id) => api.delete(`/books/${id}`).then((r) => r.data.data),
  addVariant: (bookId, data) => api.post(`/books/${bookId}/variants`, data).then((r) => r.data.data),
};

export const variantsApi = {
  update: (id, data) => api.put(`/variants/${id}`, data).then((r) => r.data.data),
  updateStock: (id, data) => api.patch(`/variants/${id}/stock`, data).then((r) => r.data.data),
  getMovements: (id) => api.get(`/variants/${id}/movements`).then((r) => r.data.data),
};

export const salesApi = {
  create: (data, idempotencyKey) =>
    api
      .post('/sales', data, {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      })
      .then((r) => r.data.data),
  parseVoiceCommand: (data) => api.post('/sales/voice-parse', data).then((r) => r.data.data),
  list: (params) => api.get('/sales', { params }).then((r) => r.data.data),
  get: (id) => api.get(`/sales/${id}`).then((r) => r.data.data),
  cancel: (id, reason) => api.post(`/sales/${id}/cancel`, { reason }).then((r) => r.data.data),
  returnItems: (id, data) => api.post(`/sales/${id}/return`, data).then((r) => r.data.data),
};

export const dashboardApi = {
  summary: () => api.get('/dashboard/summary').then((r) => r.data.data),
  salesChart: (range = 'daily') =>
    api.get('/dashboard/sales-chart', { params: { range } }).then((r) => r.data.data),
};

export const reportsApi = {
  sales: (params) => api.get('/reports/sales', { params }).then((r) => r.data.data),
  inventory: () => api.get('/reports/inventory').then((r) => r.data.data),
  exportExcel: async (params) => {
    const response = await api.get('/reports/export', {
      params,
      responseType: 'blob',
    });
    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/);
    const filename = match ? match[1] : `BookTrack_Export_${Date.now()}.xlsx`;
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const categoriesApi = {
  list: () => api.get('/categories').then((r) => r.data.data),
  create: (name) => api.post('/categories', { name }).then((r) => r.data.data),
  update: (id, name) => api.put(`/categories/${id}`, { name }).then((r) => r.data.data),
  remove: (id) => api.delete(`/categories/${id}`).then((r) => r.data.data),
};

export const settingsApi = {
  get: () => api.get('/settings').then((r) => r.data.data),
  update: (data) => api.put('/settings', data).then((r) => r.data.data),
};

export default api;
