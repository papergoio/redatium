import config from '../config/env';

/**
 * Base Service Class
 * Provides common HTTP methods and error handling for all services
 */
class BaseService {
  constructor() {
    this.baseURL = config.API_BASE_URL;
    this.token = localStorage.getItem('token');
  }

  /**
   * Get user ID from localStorage (full wallet address)
   * @returns {string|null} Full wallet address (e.g., "0x742d35Cc6634C0532925a3b844Bc9e7595f0B123") or null
   */
  getUserId() {
    try {
      const stored = localStorage.getItem('redatium_wallet');
      if (stored) {
        const data = JSON.parse(stored);
        return data.address;
      }
    } catch (error) {
      console.error('Failed to get user ID from localStorage:', error);
    }
    return null;
  }

  /**
   * Set authentication token
   */
  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }

  /**
   * Get authorization headers
   */
  getHeaders() {
    const headers = {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': 'true',
    };

    const userId = this.getUserId();
    if (userId) {
      headers['X-User-Id'] = userId;
    }

    return headers;
  }

  /**
   * Generic fetch wrapper with error handling
   */
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      ...options,
      headers: {
        ...this.getHeaders(),
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, config);

      // Handle non-JSON responses
      const contentType = response.headers.get('content-type');
      let data = null;

      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      if (!response.ok) {
        throw {
          status: response.status,
          statusText: response.statusText,
          data: data,
        };
      }

      return data;
    } catch (error) {
      console.error('API Request Error:', error);
      throw error;
    }
  }

  /**
   * GET request
   */
  async get(endpoint) {
    return this.request(endpoint, {
      method: 'GET',
    });
  }

  /**
   * POST request
   * Automatically wraps body with { header: { userId }, payload: body } structure
   */
  async post(endpoint, body) {
    const userId = this.getUserId();

    // Smart wrapping: check if body already has header/payload structure
    let requestBody;
    if (body && typeof body === 'object' && 'header' in body && 'payload' in body) {
      // Body is already wrapped, just inject userId into header
      requestBody = {
        ...body,
        header: {
          ...body.header,
          userId: userId
        }
      };
    } else {
      // Body is plain object, wrap it
      requestBody = {
        header: {
          userId: userId
        },
        payload: body || {}
      };
    }

    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });
  }

  /**
   * PUT request
   * Automatically wraps body with { header: { userId }, payload: body } structure
   */
  async put(endpoint, body) {
    const userId = this.getUserId();

    // Smart wrapping: check if body already has header/payload structure
    let requestBody;
    if (body && typeof body === 'object' && 'header' in body && 'payload' in body) {
      // Body is already wrapped, just inject userId into header
      requestBody = {
        ...body,
        header: {
          ...body.header,
          userId: userId
        }
      };
    } else {
      // Body is plain object, wrap it
      requestBody = {
        header: {
          userId: userId
        },
        payload: body || {}
      };
    }

    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(requestBody),
    });
  }

  /**
   * DELETE request
   */
  async delete(endpoint) {
    return this.request(endpoint, {
      method: 'DELETE',
    });
  }
}

export default BaseService;
