import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
let csrfToken = null;

export const setCsrfToken = (token) => {
  csrfToken = token;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (csrfToken) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('user');
      setCsrfToken(null);
      const publicAuthRequest = ['/token', '/api/auth/me', '/api/auth/csrf'].includes(
        error.config?.url
      );

      if (!publicAuthRequest && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

const FIELD_LABELS = {
  temporary_password: 'Temporary password',
  new_password: 'New password',
  current_password: 'Current password',
  full_name: 'Full name',
  grade_level: 'Grade level',
  teacher_comments: 'Comments',
  contact_email: 'Contact email',
  incident_date: 'Incident date',
};

const fieldLabel = (field) =>
  FIELD_LABELS[field] || String(field).charAt(0).toUpperCase() + String(field).slice(1);

// FastAPI returns a string for HTTPException and a list of issues for
// request validation errors; only the first issue is shown.
export const errorMessage = (error, fallback) => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const issue = detail[0];
    const field = Array.isArray(issue.loc) ? issue.loc[issue.loc.length - 1] : null;
    const message = String(issue.msg).replace(/^Value error, /, '');
    if (!field || field === 'body') return message;
    return `${fieldLabel(field)}: ${message}`;
  }
  if (error?.response?.status === 429) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  return fallback;
};

export default api;
