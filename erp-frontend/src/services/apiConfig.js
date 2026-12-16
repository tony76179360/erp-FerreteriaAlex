// Centralized API configuration for ERP Ferretería Demo
// Adapts dynamically whether running in development (Vite port 5173) or production (Spring Boot port 8080 or reverse proxy)

const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, '');
  }

  if (typeof window !== 'undefined') {
    // If frontend is served directly by Spring Boot (e.g. port 8080, 80, or standard HTTPS)
    // We can use empty string for relative paths ('/api/...')
    if (window.location.port === '8080') {
      return '';
    }

    // In development mode (e.g. Vite on port 5173), dynamically point to current hostname on 8080
    return `${window.location.protocol}//${window.location.hostname}:8080`;
  }

  return 'http://localhost:8080';
};

export const API_BASE_URL = getApiBaseUrl();
export default API_BASE_URL;
