import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  headers: {},
});

// Clerk middleware owns navigation for signed-out users. API authorization
// failures must reject to the caller instead of reloading a signed-in page.

/**
 * Sets the authorization header for all subsequent API requests.
 * Called by the useApi hook with the Clerk session token.
 */
export function setAuthToken(token: string | null) {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
}

export default api;