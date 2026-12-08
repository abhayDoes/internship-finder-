import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'internradar_token';

const DEFAULT_API_URL = import.meta.env.PROD
  ? 'https://internship-finder-omega-five.vercel.app/api'
  : 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || DEFAULT_API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach Bearer JWT automatically to every outgoing request when available
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle expired/invalid sessions globally without hijacking login form 401s
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthEndpoint) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }

    return Promise.reject(error);
  }
);

/**
 * Extracts a clean display message and optional field error array from an Axios error.
 */
export function getApiError(error) {
  const data = error?.response?.data;
  if (data && typeof data === 'object') {
    return {
      message: data.message || 'Something went wrong. Please try again.',
      errors: Array.isArray(data.errors) ? data.errors : [],
    };
  }
  return {
    message: error?.message || 'Network error. Please check your connection.',
    errors: [],
  };
}

export default apiClient;
