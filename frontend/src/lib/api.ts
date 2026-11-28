import axios from 'axios';

// NEXT_PUBLIC_API_URL is baked at build time.
// Default to '' so the browser uses relative URLs (same origin → nginx proxy).
// nginx routes /api/ → backend:8000, so relative paths work with no port issues.
const BASE = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '');

export const api = axios.create({
  baseURL: `${BASE}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT from localStorage
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('phoenix_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Redirect to login on 401
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('phoenix_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const WS_BASE = BASE.replace(/^http/, 'ws');

