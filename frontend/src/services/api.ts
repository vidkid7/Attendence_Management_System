import axios from 'axios';

// Store reference will be set after store is created
let storeRef: any = null;

export const setStoreReference = (store: any) => {
  storeRef = store;
};

const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add auth token
api.interceptors.request.use((config) => {
  if (storeRef) {
    const state = storeRef.getState();
    if (state.auth.accessToken) {
      config.headers.Authorization = `Bearer ${state.auth.accessToken}`;
    }
  }

  // Add CSRF token from cookie
  const csrfToken = document.cookie
    .split('; ')
    .find((row) => row.startsWith('csrf-token='))
    ?.split('=')[1];
  if (csrfToken) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }

  return config;
});

// Response interceptor - handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry && storeRef) {
      originalRequest._retry = true;

      try {
        const response = await axios.post('/api/v1/auth/refresh', {}, { withCredentials: true });
        const { accessToken } = response.data;

        // Dynamically import to avoid circular dependency
        const { setAccessToken } = await import('../store/slices/authSlice');
        storeRef.dispatch(setAccessToken(accessToken));

        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch {
        // Dynamically import to avoid circular dependency
        const { clearAuth } = await import('../store/slices/authSlice');
        storeRef.dispatch(clearAuth());
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  },
);

// Auth API
export const authApi = {
  login: (email: string, password: string) => api.post('/auth/login', { email, password }),
  verifyMFA: (userId: string, code: string, sessionToken: string) =>
    api.post('/auth/mfa/verify', { userId, code, sessionToken }),
  setupMFA: () => api.post('/auth/mfa/setup'),
  logout: () => api.post('/auth/logout'),
  getCurrentUser: () => api.get('/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { currentPassword, newPassword }),
  requestPasswordReset: (email: string) => api.post('/auth/password-reset/request', { email }),
  resetPassword: (token: string, newPassword: string) =>
    api.post('/auth/password-reset', { token, newPassword }),
};

// Attendance API
export const attendanceApi = {
  getHistory: (filters: Record<string, any>) => api.get('/attendance', { params: filters }),
  createManual: (data: any) => api.post('/attendance/manual', data),
  updateRecord: (id: string, data: any) => api.put(`/attendance/${id}`, data),
  getSessions: (filters: Record<string, any>) =>
    api.get('/attendance/sessions', { params: filters }),
  getSessionAttendance: (sessionId: string) =>
    api.get(`/attendance/sessions/${sessionId}/attendance`),
};

// Analytics API
export const analyticsApi = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getStudentStats: (studentId: string, params?: Record<string, string>) =>
    api.get(`/analytics/students/${studentId}`, { params }),
  getSectionStats: (sectionId: string, params?: Record<string, string>) =>
    api.get(`/analytics/sections/${sectionId}`, { params }),
  getTrends: (params: Record<string, string>) => api.get('/analytics/trends', { params }),
  getLowAttendance: (params: Record<string, string>) =>
    api.get('/analytics/low-attendance', { params }),
};

// Users API
export const usersApi = {
  list: (filters: Record<string, any>) => api.get('/users', { params: filters }),
  get: (userId: string) => api.get(`/users/${userId}`),
  create: (data: any) => api.post('/users', data),
  update: (userId: string, data: any) => api.put(`/users/${userId}`, data),
  deactivate: (userId: string) => api.post(`/users/${userId}/deactivate`),
  reactivate: (userId: string) => api.post(`/users/${userId}/reactivate`),
  updateProfile: (data: any) => api.put('/users/me', data),
};

// Devices API
export const devicesApi = {
  list: (schoolId: string) => api.get('/devices', { params: { schoolId } }),
  register: (data: any) => api.post('/devices', data),
  getHealth: (deviceId: string) => api.get(`/devices/${deviceId}/health`),
  configure: (deviceId: string, config: any) => api.put(`/devices/${deviceId}/config`, config),
  replace: (deviceId: string, data: any) => api.post(`/devices/${deviceId}/replace`, data),
  enrollBiometric: (data: any) => api.post('/devices/biometrics/enroll', data),
};

// Schools API
export const schoolApi = {
  getSchools: (tenantId?: string) => api.get('/schools', { params: { tenantId } }),
  getSchool: (schoolId: string) => api.get(`/schools/${schoolId}`),
  createSchool: (data: any) => api.post('/schools', data),
  updateSchool: (schoolId: string, data: any) => api.put(`/schools/${schoolId}`, data),
  getClasses: (schoolId: string) => api.get(`/schools/${schoolId}/classes`),
  createClass: (schoolId: string, data: any) => api.post(`/schools/${schoolId}/classes`, data),
  getSections: (classId: string) => api.get(`/schools/classes/${classId}/sections`),
  createSection: (classId: string, data: any) =>
    api.post(`/schools/classes/${classId}/sections`, data),
  getSubjects: (schoolId: string) => api.get(`/schools/${schoolId}/subjects`),
  getDepartments: (schoolId: string) => api.get(`/schools/${schoolId}/departments`),
  transferStudent: (data: any) => api.post('/schools/students/transfer', data),
  getStudents: (schoolId: string, params?: Record<string, any>) =>
    api.get(`/schools/${schoolId}/students`, { params }),
  getStaff: (schoolId: string, params?: Record<string, any>) =>
    api.get(`/schools/${schoolId}/staff`, { params }),
};

// Reports API
export const reportsApi = {
  list: (filters: Record<string, any>) => api.get('/reports', { params: filters }),
  create: (data: any) => api.post('/reports', data),
  download: (jobId: string) => api.get(`/reports/${jobId}/download`, { responseType: 'blob' }),
  createSchedule: (data: any) => api.post('/reports/schedules', data),
};

// Leaves API
export const leavesApi = {
  list: (filters: Record<string, any>) => api.get('/leaves', { params: filters }),
  create: (data: any) => api.post('/leaves', data),
  approve: (id: string) => api.post(`/leaves/${id}/approve`),
  reject: (id: string, reason: string) => api.post(`/leaves/${id}/reject`, { reason }),
};

// Holidays API
export const holidaysApi = {
  list: (params: Record<string, any>) => api.get('/holidays', { params }),
  create: (data: any) => api.post('/holidays', data),
  delete: (id: string) => api.delete(`/holidays/${id}`),
};

// Notifications API
export const notificationsApi = {
  list: (params: Record<string, any>) => api.get('/notifications', { params }),
  markRead: (id: string) => api.post(`/notifications/${id}/read`),
  updatePreferences: (prefs: any) => api.put('/notifications/preferences', prefs),
};

// Import/Export API
export const importExportApi = {
  importStudents: (data: any) => api.post('/import-export/students/import', data),
  importStaff: (data: any) => api.post('/import-export/staff/import', data),
  exportStudents: (params: Record<string, any>) =>
    api.get('/import-export/students/export', { params, responseType: 'blob' }),
  exportAttendance: (params: Record<string, any>) =>
    api.get('/import-export/attendance/export', { params, responseType: 'blob' }),
};

// Platform API
export const platformApi = {
  getTenants: () => api.get('/platform/tenants'),
  createTenant: (data: any) => api.post('/platform/tenants', data),
  updateTenant: (id: string, data: any) => api.put(`/platform/tenants/${id}`, data),
  getAuditLogs: (params: Record<string, any>) => api.get('/platform/audit-logs', { params }),
  getTenantAuditLogs: (params: Record<string, any>) =>
    api.get('/platform/audit-logs/tenant', { params }),
};

export default api;
