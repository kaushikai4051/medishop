import axios from 'axios';

// In dev, Vite proxies /api → localhost:5000 (see vite.config.js)
// In production, VITE_API_URL must be set to https://your-backend.railway.app/api
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

// Token getter injected after store initializes (avoids circular import)
let getAccessToken = () => null;
let setAuth = null;
let clearAuth = null;

export function injectAuthStore(store) {
  getAccessToken = () => store.getState().accessToken;
  setAuth = (token, user) => store.getState().setAuth(token, user);
  clearAuth = () => store.getState().clearAuth();
}

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  failedQueue = [];
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const orig = error.config;
    if (error.response?.status === 401 && !orig._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => failedQueue.push({ resolve, reject })).then(
          (token) => {
            orig.headers.Authorization = `Bearer ${token}`;
            return api(orig);
          }
        );
      }

      orig._retry = true;
      isRefreshing = true;

      try {
        const refreshUrl = (import.meta.env.VITE_API_URL || '/api') + '/auth/refresh';
        const res = await axios.post(refreshUrl, {}, { withCredentials: true });
        const { accessToken, user } = res.data;
        if (setAuth) setAuth(accessToken, user);
        processQueue(null, accessToken);
        orig.headers.Authorization = `Bearer ${accessToken}`;
        return api(orig);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        if (clearAuth) clearAuth();
        window.location.href = '/login';
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default api;
