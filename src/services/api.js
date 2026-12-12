import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor to add JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('agropredict-token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('agropredict-token')
      localStorage.removeItem('agropredict-user')
      window.location.href = '/login'
    } else if (
      error.response?.status === 403 &&
      typeof error.response?.data?.detail === 'string' &&
      error.response.data.detail.toLowerCase().includes('deactivated')
    ) {
      localStorage.removeItem('agropredict-token')
      localStorage.removeItem('agropredict-user')
      window.location.href = '/login?deactivated=1'
    }
    return Promise.reject(error)
  }
)

export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
}

export const profileAPI = {
  get: () => api.get('/profile'),
  update: (data) => api.put('/profile', data),
  changePassword: (data) => api.put('/profile/password', data),
}

export const mlAPI = {
  recommendCrop: (data) => api.post('/crop/recommend', data),
  recommendIrrigation: (data) => api.post('/irrigation/recommend', data),
  predictYield: (data) => api.post('/yield/predict', data),
  detectDisease: (files, language = 'English') => {
    const formData = new FormData()
    files.forEach((file) => formData.append('files', file))
    formData.append('language', language)
    return api.post('/disease/predict', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

export const reportsAPI = {
  history: () => api.get('/reports/history'),
  generate: (data = {}) => api.post('/reports/generate', data),
  get: (id) => api.get(`/reports/${id}`),
  update: (id, data) => api.put(`/reports/${id}`, data),
  remove: (id) => api.delete(`/reports/${id}`),
  bulkDelete: (ids) => api.post('/reports/bulk-delete', { ids }),
  view: (id) => api.get(`/reports/${id}/view`, { responseType: 'blob' }),
  download: (id) => api.get(`/reports/${id}/download`, { responseType: 'blob' }),
  send: (id) => api.post(`/reports/${id}/send`),
}

export const notificationsAPI = {
  list: () => api.get('/notifications'),
  send: (data) => api.post('/notifications/send', data),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  delete: (id) => api.delete(`/notifications/${id}`),
  clearAll: () => api.delete('/notifications'),
}

export const chatAPI = {
  send: (message, context = {}, language = 'English') => api.post('/chat', { message, context, language }),
}

export const weatherAPI = {
  status: () => api.get('/weather'),
  searchPlaces: (query) => api.get('/weather/places', { params: { query } }),
  current: (location = 'Indore') => api.get('/weather/current', {
    params: typeof location === 'string' ? { city: location } : {
      city: location.city,
      country: location.country,
      latitude: location.latitude,
      longitude: location.longitude,
    },
  }),
  forecast: (location = 'Indore') => api.get('/weather/forecast', {
    params: typeof location === 'string' ? { city: location } : {
      city: location.city,
      country: location.country,
      latitude: location.latitude,
      longitude: location.longitude,
    },
  }),
}

export const profitAPI = {
  predict: (data) => api.post('/profit/predict', data),
}

export const adminAPI = {
  // ── User management ────────────────────────────────────────────────────────
  listUsers:    ()           => api.get('/admin/users'),
  getUser:      (id)         => api.get(`/admin/users/${id}`),
  updateUser:   (id, data)   => api.put(`/admin/users/${id}`, data),
  deleteUser:   (id)         => api.delete(`/admin/users/${id}`),
  toggleActive: (id, active) => api.patch(`/admin/users/${id}/status`, { active }),
  changeRole:   (id, role)   => api.patch(`/admin/users/${id}/role`, { accountType: role }),
  setUserPermissions: (id, permissions) => api.put(`/admin/users/${id}/permissions`, { permissions }),
  moduleOverview: () => api.get('/admin/overview'),
  activity: (limit = 50) => api.get('/admin/activity', { params: { limit } }),

  // ── Video management ───────────────────────────────────────────────────────
  listVideos:   ()           => api.get('/admin/videos'),
  addVideo:     (data)       => api.post('/admin/videos', data),
  updateVideo:  (id, data)   => api.put(`/admin/videos/${id}`, data),
  deleteVideo:  (id)         => api.delete(`/admin/videos/${id}`),
  uploadVideo:  (formData)   => api.post('/admin/videos/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),

  // ── Photo / Image management ───────────────────────────────────────────────
  listPhotos:   ()           => api.get('/admin/photos'),
  uploadPhoto:  (formData)   => api.post('/admin/photos/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  updatePhoto:  (id, data)   => api.put(`/admin/photos/${id}`, data),
  deletePhoto:  (id)         => api.delete(`/admin/photos/${id}`),

  // ── Platform analytics ─────────────────────────────────────────────────────
  analytics:    ()           => api.get('/admin/analytics'),
  systemStats:  ()           => api.get('/admin/stats'),

  // ── System settings ────────────────────────────────────────────────────────
  getSettings:  ()           => api.get('/admin/settings'),
  saveSettings: (data)       => api.put('/admin/settings', data),

  // ── Prediction model management ────────────────────────────────────────────
  listModels:       ()             => api.get('/admin/models'),
  getModelStatus:   (modelId)      => api.get(`/admin/models/${modelId}/status`),
  toggleModel:      (modelId, on)  => api.patch(`/admin/models/${modelId}/toggle`, { enabled: on }),
  reloadModel:      (modelId)      => api.post(`/admin/models/${modelId}/reload`),
  uploadModel:      (formData)     => api.post('/admin/models/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  deleteModel:      (modelId)      => api.delete(`/admin/models/${modelId}`),
  updateModelMeta:  (modelId, d)   => api.put(`/admin/models/${modelId}`, d),
  testModel:        (modelId, d)   => api.post(`/admin/models/${modelId}/test`, d),
  predictionLogs:   (params)       => api.get('/admin/predictions/logs', { params }),
  predictionStats:  (params)       => api.get('/admin/predictions/stats', { params }),

  // ── Reports management ─────────────────────────────────────────────────────
  listReports:  ()           => api.get('/admin/reports'),
  deleteReport: (id)         => api.delete(`/admin/reports/${id}`),

  // ── User creation by admin ──────────────────────────────────────────────────
  createUser:   (data)       => api.post('/admin/users/create', data),

  // ── Broadcast notifications ────────────────────────────────────────────────
  broadcast:  (data) => api.post('/admin/notifications/broadcast', data),
}

export const mediaAPI = {
  getVideos: () => api.get('/videos'),
  getPhotos: () => api.get('/photos'),
}

export const systemAPI = {
  getStatus: () => api.get('/system/status'),
}

export const schemesAPI = {
  adminList: () => api.get('/schemes/admin/manage'),
  adminCategories: () => api.get('/schemes/admin/categories'),
  saveAdminCategories: (categories) => api.put('/schemes/admin/categories', { categories }),
  sendAdminNotification: (data) => api.post('/schemes/admin/notifications', data),
  locations: () => api.get('/schemes/locations'),
  list: (params) => api.get('/schemes', { params }),
  get: (id) => api.get(`/schemes/${id}`),
  checkEligibility: (id, data) => api.post(`/schemes/${id}/check-eligibility`, data),
  toggleBookmark: (id) => api.post(`/schemes/${id}/bookmark`),
  remind: (id, data = {}) => api.post(`/schemes/${id}/remind`, data),
  create: (data) => api.post('/schemes', data),
  update: (id, data) => api.put(`/schemes/${id}`, data),
  remove: (id) => api.delete(`/schemes/${id}`),
}

export const mandiAPI = {
  prices: (params) => api.get('/mandi/prices', { params }),
  compare: (params) => api.get('/mandi/compare', { params }),
  history: (params) => api.get('/mandi/history', { params }),
  msp: (params) => api.get('/mandi/msp', { params }),
  upsertMsp: (data) => api.post('/mandi/msp', data),
  deleteMsp: (commodity) => api.delete(`/mandi/msp/${encodeURIComponent(commodity)}`),
  adminStats: () => api.get('/mandi/admin/stats'),
  clearCache: () => api.post('/mandi/admin/clear-cache'),
  adminRecords: (params) => api.get('/mandi/admin/records', { params }),
  createAdminRecord: (data) => api.post('/mandi/admin/records', data),
  updateAdminRecord: (id, data) => api.put(`/mandi/admin/records/${id}`, data),
  verifyAdminRecord: (id) => api.patch(`/mandi/admin/records/${id}/verify`),
  deleteAdminRecord: (id) => api.delete(`/mandi/admin/records/${id}`),
  importAdminRecords: (records) => api.post('/mandi/admin/records/import', { records }),
  sourceConfig: () => api.get('/mandi/admin/source-config'),
  saveSourceConfig: (data) => api.put('/mandi/admin/source-config', data),
  syncHistory: (params) => api.get('/mandi/admin/sync-history', { params }),
}

export const financeAPI = {
  listEntries: (params) => api.get('/finance/entries', { params }),
  createEntry: (data) => api.post('/finance/entries', data),
  updateEntry: (id, data) => api.put(`/finance/entries/${id}`, data),
  deleteEntry: (id) => api.delete(`/finance/entries/${id}`),
  summary: (params) => api.get('/finance/summary', { params }),
  exportReport: (params) => api.get('/finance/export', { params, responseType: 'blob' }),
  adminOverview: () => api.get('/finance/admin/overview'),
  adminSettings: () => api.get('/finance/admin/settings'),
  saveAdminSettings: (data) => api.put('/finance/admin/settings', data),
}

export const marketplaceAPI = {
  uploadImage: (formData) => api.post('/marketplace/upload-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  list: (params) => api.get('/marketplace/listings', { params }),
  create: (data) => api.post('/marketplace/listings', data),
  update: (id, data) => api.put(`/marketplace/listings/${id}`, data),
  remove: (id) => api.delete(`/marketplace/listings/${id}`),
  enquire: (id, data) => api.post(`/marketplace/listings/${id}/enquire`, data),
  receivedEnquiries: () => api.get('/marketplace/enquiries/received'),
  report: (id, data) => api.post(`/marketplace/listings/${id}/report`, data),
  moderate: (id, data) => api.patch(`/marketplace/listings/${id}/moderate`, data),
  getReports: (id) => api.get(`/marketplace/listings/${id}/reports`),
  adminReports: () => api.get('/marketplace/admin/reports'),
  adminStats: () => api.get('/marketplace/admin/stats'),
  categories: () => api.get('/marketplace/admin/categories'),
  saveCategories: (categories) => api.put('/marketplace/admin/categories', { categories }),
}

export const rentalAPI = {
  uploadImage: (formData) => api.post('/rentals/upload-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  listEquipment: (params) => api.get('/rentals/equipment', { params }),
  createEquipment: (data) => api.post('/rentals/equipment', data),
  updateEquipment: (id, data) => api.put(`/rentals/equipment/${id}`, data),
  deleteEquipment: (id) => api.delete(`/rentals/equipment/${id}`),
  adminToggle: (id, approved) => api.patch(`/rentals/equipment/${id}/admin-toggle`, null, { params: { approved } }),
  bookEquipment: (id, data) => api.post(`/rentals/equipment/${id}/book`, data),
  listBookings: (params) => api.get('/rentals/bookings', { params }),
  updateBookingStatus: (id, data) => api.patch(`/rentals/bookings/${id}/status`, data),
  categories: () => api.get('/rentals/admin/categories'),
  saveCategories: (categories) => api.put('/rentals/admin/categories', { categories }),
  reports: () => api.get('/rentals/admin/reports'),
  verifyOwner: (id, verified) => api.patch(`/rentals/admin/owners/${id}/verify`, null, { params: { verified } }),
  suspendOwner: (id) => api.post(`/rentals/admin/owners/${id}/suspend`),
}

export const communityAPI = {
  uploadImage: (formData) => api.post('/community/upload-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  listPosts: (params) => api.get('/community/posts', { params }),
  createPost: (data) => api.post('/community/posts', data),
  deletePost: (id) => api.delete(`/community/posts/${id}`),
  toggleLike: (id) => api.post(`/community/posts/${id}/like`),
  listComments: (id) => api.get(`/community/posts/${id}/comments`),
  addComment: (id, data) => api.post(`/community/posts/${id}/comments`, data),
  reportPost: (id, data) => api.post(`/community/posts/${id}/report`, data),
  moderatePost: (id, data) => api.patch(`/community/posts/${id}/moderate`, data),
  getPostReports: (id) => api.get(`/community/posts/${id}/reports`),
  deleteComment: (id) => api.delete(`/community/comments/${id}`),
  adminComments: () => api.get('/community/admin/comments'),
  adminReports: () => api.get('/community/admin/reports'),
  adminSettings: () => api.get('/community/admin/settings'),
  saveAdminSettings: (data) => api.put('/community/admin/settings', data),
  suspendUser: (id) => api.post(`/community/admin/users/${id}/suspend`),
}

export const voiceAPI = {
  settings: () => api.get('/voice/settings'),
  track: (eventType, errorCode = null) => api.post('/voice/usage', { eventType, errorCode }),
  adminSettings: () => api.get('/voice/admin/settings'),
  saveAdminSettings: (data) => api.put('/voice/admin/settings', data),
  usage: (days = 30) => api.get('/voice/admin/usage', { params: { days } }),
  errors: (limit = 50) => api.get('/voice/admin/errors', { params: { limit } }),
}

export default api
