/**
 * Registration Polling Service
 * Polls backend API to check if user registration has been processed
 * Backend indexes blockchain events and creates users when registration events are detected
 */

import { httpClient } from './BaseService';

interface ApiResponse<T> {
  payload?: T;
  exception?: {
    code: string;
    description: string;
    category: string;
    id: string;
  };
}

interface PollingResult {
  success: boolean;
  timedOut: boolean;
  attempts: number;
  error?: string;
}

/**
 * Check if a user exists in the backend database
 * @param walletAddress - The wallet address to check
 * @returns true if user exists, false if not found
 */
async function checkUserExists(walletAddress: string): Promise<boolean> {
  try {
    console.log('[RegistrationPolling] Checking if user exists:', walletAddress);

    // Call any authenticated endpoint - /user/wallet is simplest
    // Backend will return 200 status but we need to validate response body
    const response = await httpClient.get<ApiResponse<any>>('/user/wallet');

    // 200 status code doesn't mean OK - need to check response structure

    // If response has exception, user doesn't exist or error occurred
    if (response.exception) {
      console.log('[RegistrationPolling] ℹ️  Response has exception - user not found yet');
      console.log('[RegistrationPolling] Exception:', response.exception.description);
      return false;
    }

    // Need payload with content to proceed
    if (!response.payload) {
      console.log('[RegistrationPolling] ℹ️  Response has no payload - user not found yet');
      return false;
    }

    // Valid response - user exists
    console.log('[RegistrationPolling] ✅ User exists in database');
    return true;
  } catch (error: any) {
    // ANY error from API means user doesn't exist yet (during polling)
    // Common errors:
    // - 400 WALLET_NOT_FOUND: User not registered yet (expected)
    // - 500 Server error: Backend still starting up
    // - Network errors: Connection issues
    // All of these mean "user doesn't exist yet, keep polling"

    console.log('[RegistrationPolling] ℹ️  API error - user not found yet (will keep polling)');
    if (error?.data?.ErrorCode || error?.data?.errorCode) {
      console.log('[RegistrationPolling] Error code:', error.data.ErrorCode || error.data.errorCode);
    }

    return false; // User doesn't exist yet, continue polling
  }
}

/**
 * Poll backend API until user registration is confirmed
 * Backend listens to blockchain events and creates users when registration events are detected
 *
 * @param walletAddress - The wallet address that was registered
 * @param maxAttempts - Maximum number of polling attempts (default: 30)
 * @param intervalMs - Milliseconds between polling attempts (default: 2000)
 * @returns PollingResult with success status
 *
 * @example
 * const result = await RegistrationPollingService.pollForUserRegistration('0x123...');
 * if (result.success) {
 *   console.log('User registered!');
 * } else if (result.timedOut) {
 *   console.log('Timed out waiting for backend');
 * }
 */
async function pollForUserRegistration(
  walletAddress: string,
  maxAttempts: number = 30,
  intervalMs: number = 2000,
): Promise<PollingResult> {
  console.log('[RegistrationPolling] Starting polling for user registration');
  console.log('[RegistrationPolling] Wallet:', walletAddress);
  console.log('[RegistrationPolling] Max attempts:', maxAttempts);
  console.log('[RegistrationPolling] Interval:', intervalMs, 'ms');
  console.log(
    '[RegistrationPolling] Total timeout:',
    (maxAttempts * intervalMs) / 1000,
    'seconds',
  );

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      console.log(
        `[RegistrationPolling] 🔍 Attempt ${attempt}/${maxAttempts}...`,
      );

      const exists = await checkUserExists(walletAddress);

      if (exists) {
        console.log(
          `[RegistrationPolling] ✅ Success! User found after ${attempt} attempts`,
        );
        return {
          success: true,
          timedOut: false,
          attempts: attempt,
        };
      }

      // User doesn't exist yet, wait before next attempt
      if (attempt < maxAttempts) {
        console.log(
          `[RegistrationPolling] ⏳ Waiting ${intervalMs}ms before next attempt...`,
        );
        await new Promise(resolve => setTimeout(resolve, intervalMs));
      }
    } catch (error: any) {
      // This catch block should rarely execute since checkUserExists now returns false instead of throwing
      // But we keep it as a safety net for unexpected errors
      console.error(
        `[RegistrationPolling] ❌ Unexpected error in attempt ${attempt}:`,
        error.message || error,
      );

      // Continue polling even if there's an unexpected error
      if (attempt < maxAttempts) {
        console.log(
          `[RegistrationPolling] ⏳ Continuing polling after ${intervalMs}ms...`,
        );
        await new Promise(resolve => setTimeout(resolve, intervalMs));
      }
    }
  }

  // Timed out after all attempts
  console.warn(
    `[RegistrationPolling] ⏱️  Timed out after ${maxAttempts} attempts`,
  );
  return {
    success: false,
    timedOut: true,
    attempts: maxAttempts,
    error: 'Registration verification timed out. The transaction may still be processing.',
  };
}

/**
 * Registration Polling Service singleton
 */
class RegistrationPollingService {
  /**
   * Check if user exists in backend database
   */
  async checkUserExists(walletAddress: string): Promise<boolean> {
    return checkUserExists(walletAddress);
  }

  /**
   * Poll backend until user registration is confirmed
   */
  async pollForUserRegistration(
    walletAddress: string,
    maxAttempts?: number,
    intervalMs?: number,
  ): Promise<PollingResult> {
    return pollForUserRegistration(walletAddress, maxAttempts, intervalMs);
  }
}

// Export singleton instance
export default new RegistrationPollingService();
export type {PollingResult};
