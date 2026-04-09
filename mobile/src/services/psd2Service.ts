import { httpClient } from './BaseService';

/**
 * Types for PSD2 API requests and responses
 */

export interface InitiateConsentResponse {
  consentId: string;
  authorizationUrl: string;
}

export interface TokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
  scope?: string;
  refresh_token?: string;
}

export interface ApiResponse<T> {
  payload?: T;
  exception?: {
    code: string;
    description: string;
    category: string;
    id: string;
  };
}

/**
 * PSD2 Service for NBG Banking Integration
 * Handles the OAuth2 consent flow for accessing bank account data
 * Uses backend endpoints for consent initiation and token exchange
 */
class Psd2Service {
  /**
   * Validates if a string is a valid GUID format
   */
  private isValidGuid(guid: string): boolean {
    const guidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return guidRegex.test(guid);
  }
  /**
   * Step 1: Initiate PSD2 consent flow
   * Mobile app calls backend to get consent ID and authorization URL
   *
   * @param userId - User ID for the request header
   * @param expirationDate - Optional consent expiration date (default: 90 days)
   * @returns Consent ID and NBG authorization URL
   */
  async initiateConsent(
    userId: string,
    expirationDate?: string,
  ): Promise<InitiateConsentResponse> {
    try {
      // Ensure userId is a valid GUID format, use a default if invalid
      const validUserId = this.isValidGuid(userId)
        ? userId
        : '00000000-0000-0000-0000-000000000001';

      // Build URL with query params if expirationDate is provided
      const endpoint = expirationDate
        ? `/adapters/psd2/consents/initiate?expirationDate=${encodeURIComponent(expirationDate)}`
        : '/adapters/psd2/consents/initiate';

      const requestBody = {
        header: {
          userId: validUserId,
          application: '00000000-0000-0000-0000-000000000000',
        },
        payload: null,
      };
      const response = await httpClient.post<ApiResponse<InitiateConsentResponse>>(
        endpoint,
        requestBody,
      );

      if (response.exception) {
        throw new Error(
          `Failed to initiate consent: ${response.exception.description}`,
        );
      }

      if (!response.payload) {
        throw new Error('No payload in response');
      }

      return response.payload;
    } catch (error: any) {
      throw new Error(
        error.data?.exception?.description ||
          error.message ||
          'Failed to initiate consent',
      );
    }
  }

  /**
   * Step 2: Exchange authorization code for access token
   * Mobile app calls backend after user completes authentication at NBG
   *
   * @param userId - User ID for the request header
   * @param code - Authorization code from NBG callback
   * @returns Access token and expiration information
   */
  async exchangeToken(
    userId: string,
    code: string,
  ): Promise<TokenResponse> {
    try {
      // Ensure userId is a valid GUID format, use a default if invalid
      const validUserId = this.isValidGuid(userId)
        ? userId
        : '00000000-0000-0000-0000-000000000001';

      const requestBody = {
        header: {
          userId: validUserId,
          application: '00000000-0000-0000-0000-000000000000',
        },
        payload: {
          code,
        },
      };
      const response = await httpClient.post<ApiResponse<TokenResponse>>(
        '/adapters/psd2/token',
        requestBody,
      );

      if (response.exception) {
        throw new Error(
          `Failed to exchange token: ${response.exception.description}`,
        );
      }

      if (!response.payload) {
        throw new Error('No payload in response');
      }

      return response.payload;
    } catch (error: any) {
     
      throw new Error(
        error.data?.exception?.description ||
          error.message ||
          'Failed to exchange authorization code',
      );
    }
  }
}

// Export singleton instance
export const psd2Service = new Psd2Service();
export default psd2Service;
