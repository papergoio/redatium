import AsyncStorage from '@react-native-async-storage/async-storage';
import { REACT_APP_API_BASE_URL } from '@env';
import { store } from '../core/store';


/**
 * HTTP Client Factory
 * Creates an HTTP client with common methods and error handling
 */

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

type ApiError = {
  status: number;
  statusText: string;
  data: unknown;
};

const createHttpClient = () => {
  let token: string | null = null;
  let tokenInitialized = false;

  // Load token from storage on initialization
  const initToken = async () => {
    if (tokenInitialized) return;
    try {
      token = await AsyncStorage.getItem('token');
      tokenInitialized = true;
    } catch (error) {
      console.error('Error loading token:', error);
      tokenInitialized = true;
    }
  };

  // Initialize token asynchronously
  initToken();

  const setToken = async (newToken: string | null) => {
    token = newToken;
    try {
      if (newToken) {
        await AsyncStorage.setItem('token', newToken);
      } else {
        await AsyncStorage.removeItem('token');
      }
    } catch (error) {
      console.error('Error saving token:', error);
    }
  };

  const getHeaders = (): Record<string, string> => {
    const walletAddress = store.getState().wallet.persist.account;

    return {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': 'true',
      ...(walletAddress && { 'X-User-Id': walletAddress }),
      ...(token && { Authorization: `Bearer ${token}` }),
    };
  };

  const getBaseURL = (): string => {
    // Get base URL dynamically at request time
    const baseURL = REACT_APP_API_BASE_URL;
    console.log('[BaseService] Getting baseURL:', baseURL);
    return baseURL || '';
  };

  const request = async <T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> => {
    const baseURL = getBaseURL();
    const url = `${baseURL}${endpoint}`;
    console.log('[BaseService] Making request to:', url);
    console.log('[BaseService] baseURL:', baseURL);
    console.log('[BaseService] endpoint:', endpoint);
    const requestConfig: RequestInit = {
      ...options,
      headers: {
        ...getHeaders(),
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, requestConfig);
      const contentType = response.headers.get('content-type');

      const data = contentType?.includes('application/json')
        ? await response.json()
        : await response.text();

      if (!response.ok) {
        throw {
          status: response.status,
          statusText: response.statusText,
          data,
        } as ApiError;
      }

      return data;
    } catch (error) {
      console.error('API Request Error:', error);
      throw error;
    }
  };

  const get = <T>(endpoint: string) =>
    request<T>(endpoint, { method: 'GET' });

  const post = <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });

  const put = <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    });

  const del = <T>(endpoint: string) =>
    request<T>(endpoint, { method: 'DELETE' });

  return {
    get,
    post,
    put,
    delete: del,
    setToken,
    getBaseURL,
  };
};

// Export singleton instance
export const httpClient = createHttpClient();

export default httpClient;
