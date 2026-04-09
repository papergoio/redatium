import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useSDK } from '@metamask/sdk-react';
import { SiweMessage, generateNonce } from 'siwe';
import { ethers } from 'ethers';
import config from '../config/env';

const AuthContext = createContext(null);

const AUTH_KEY = 'redatium_auth';
const WALLET_KEY = 'redatium_wallet';
const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days

const saveAuth = (address, message, signature) => {
  localStorage.setItem(AUTH_KEY, JSON.stringify({
    address,
    message,
    signature,
    authenticatedAt: Date.now(),
  }));
  // Keep wallet key for backward compat (BaseService reads it for X-User-Id)
  localStorage.setItem(WALLET_KEY, JSON.stringify({
    address,
    connectedAt: new Date().toISOString(),
  }));
};

const loadAuth = () => {
  try {
    const stored = localStorage.getItem(AUTH_KEY);
    if (!stored) return null;
    return JSON.parse(stored);
  } catch {
    return null;
  }
};

const clearAuth = () => {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(WALLET_KEY);
  // Clean up old keys from previous implementation
  localStorage.removeItem('redatium_jwt');
  localStorage.removeItem('redatium_refresh');
};

/**
 * Verify a stored SIWE signature is still valid
 */
function verifyStoredAuth(stored) {
  if (!stored?.address || !stored?.message || !stored?.signature) return false;

  // Check session expiry
  const age = Date.now() - (stored.authenticatedAt || 0);
  if (age > SESSION_MAX_AGE) return false;

  // Cryptographically verify the signature
  try {
    const recovered = ethers.verifyMessage(stored.message, stored.signature);
    return recovered.toLowerCase() === stored.address.toLowerCase();
  } catch {
    return false;
  }
}

export function AuthProvider({ children }) {
  const [isConnected, setIsConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState(null);
  const { sdk, connected, account, provider } = useSDK();

  // Restore session from localStorage on mount
  useEffect(() => {
    const stored = loadAuth();
    if (stored && verifyStoredAuth(stored)) {
      setWalletAddress(stored.address);
      setIsConnected(true);
      console.log('Restored verified wallet session:', stored.address);
    } else if (stored) {
      // Invalid or expired — clean up
      clearAuth();
    }
  }, []);

  // Sync with MetaMask SDK account state
  useEffect(() => {
    if (connected && account && isConnected) {
      setWalletAddress(account);
    }
  }, [connected, account, isConnected]);

  const signInWithEthereum = async (address) => {
    // EIP-55 checksum the address (MetaMask may return lowercase)
    const checksumAddress = ethers.getAddress(address);

    // 1. Build SIWE message locally (no backend call)
    const siweMessage = new SiweMessage({
      domain: window.location.host,
      address: checksumAddress,
      statement: 'Sign in to Redatium.',
      uri: window.location.origin,
      version: '1',
      chainId: 11155111, // Sepolia
      nonce: generateNonce(),
      issuedAt: new Date().toISOString(),
      expirationTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });

    const message = siweMessage.prepareMessage();

    // 2. Sign with MetaMask (FREE — no gas)
    const signature = await provider.request({
      method: 'personal_sign',
      params: [message, address],
    });

    // 3. Verify signature locally (no backend call)
    const recovered = ethers.verifyMessage(message, signature);
    if (recovered.toLowerCase() !== address.toLowerCase()) {
      throw new Error('Signature verification failed');
    }

    return { address, message, signature };
  };

  const connect = async () => {
    try {
      if (!sdk) {
        return { success: false, error: 'MetaMask SDK not initialized' };
      }

      setIsAuthenticating(true);
      setAuthError(null);

      // Connect to MetaMask
      const accounts = await sdk.connect();

      if (!accounts || accounts.length === 0) {
        setIsAuthenticating(false);
        return { success: false, error: 'No accounts found. Please make sure MetaMask is installed and unlocked.' };
      }

      const address = ethers.getAddress(accounts[0]);

      // SIWE sign-in (fully client-side)
      const authResult = await signInWithEthereum(address);

      // Store auth proof
      setWalletAddress(address);
      setIsConnected(true);
      saveAuth(authResult.address, authResult.message, authResult.signature);

      // Check if wallet is registered on the platform
      let needsRegistration = true;
      try {
        const apiBase = config.API_BASE_URL || '';
        const checkResp = await fetch(`${apiBase}/user/wallet/check/${address}`, {
          headers: { 'ngrok-skip-browser-warning': 'true' },
        });
        if (checkResp.ok) {
          const checkData = await checkResp.json();
          needsRegistration = !checkData?.payload?.isRegistered;
        }
      } catch (err) {
        console.warn('[AuthContext] Registration check failed, assuming not registered:', err.message);
      }

      setIsAuthenticating(false);
      return { success: true, address, needsRegistration };
    } catch (error) {
      console.error('Failed to connect wallet:', error);
      setIsAuthenticating(false);

      if (error.code === 4001) {
        return { success: false, error: 'Connection rejected by user' };
      }

      setAuthError(error.message);
      return { success: false, error: error.message || 'Failed to connect to MetaMask' };
    }
  };

  const disconnect = useCallback(async () => {
    sdk?.terminate();
    setIsConnected(false);
    setWalletAddress(null);
    clearAuth();
  }, [sdk]);

  return (
    <AuthContext.Provider
      value={{
        isConnected,
        walletAddress,
        connect,
        disconnect,
        isRegistering: isAuthenticating,
        registrationError: authError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
