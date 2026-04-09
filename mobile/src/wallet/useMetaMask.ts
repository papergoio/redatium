import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import WalletConnectService, { WalletConnectConfig, TransactionRequest } from './WalletConnectService';
import { useAppDispatch, useAppSelector } from '../core/store/hooks';
import { walletSlice } from '../modules/wallet/slices/walletSlice';
import { setExternalOperationInProgress } from '../modules/auth/slices/authSlice';
import { SiweMessage } from 'siwe';
import { ethers } from 'ethers';
import { REQUIRED_CHAIN_ID } from '@env';
import { setActiveWalletConnectService } from './walletConnectServiceInstance';

const {
  setWalletConnected,
  setConnecting,
  setBalance: setBalanceAction,
  disconnectWallet,
  setWalletError,
  clearWalletError,
  setRegistering,
  setRegistered,
  setRegistrationError,
} = walletSlice.actions;

interface UseMetaMaskReturn {
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  getBalance: (address?: string) => Promise<string>;
  sendTransaction: (transaction: TransactionRequest) => Promise<string>;
  signMessage: (message: string) => Promise<string>;
  switchNetwork: (chainId: string) => Promise<void>;
  addNetwork: (networkConfig: any) => Promise<void>;
  account: string | null;
  chainId: string | null;
  isConnected: boolean;
  isConnecting: boolean;
  balance: string | null;
  error: Error | null;
  service: WalletConnectService | null;
}

const useMetaMask = (config: WalletConnectConfig): UseMetaMaskReturn => {
  const dispatch = useAppDispatch();

  // Get persisted wallet data from Redux
  const persistedAccount = useAppSelector(state => state.wallet.persist.account);
  const persistedChainId = useAppSelector(state => state.wallet.chainId);

  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [balance, setBalance] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const serviceRef = useRef<WalletConnectService | null>(null);
  const hasRestoredRef = useRef<boolean>(false);
  const connectionTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const connectionRejectRef = useRef<((reason?: any) => void) | null>(null);

  useEffect(() => {
    if (!serviceRef.current) {
      try {
        serviceRef.current = new WalletConnectService(config);
        setActiveWalletConnectService(serviceRef.current);

        const unsubscribe = serviceRef.current.onConnectionChange((connected) => {
          setIsConnected(connected);
          if (!connected) {
            setAccount(null);
            setChainId(null);
            setBalance(null);
          }
        });

        return () => {
          try {
            unsubscribe();
          } catch (cleanupErr) {
            console.warn('Error during cleanup:', cleanupErr);
          }
        };
      } catch (err) {
        const error = err as Error;
        console.error('Failed to initialize MetaMask service:', error);
        setError(error);
      }
    }
  }, [config]);

  // Restore connection state from Redux persisted data
  useEffect(() => {
    console.log('========================================');
    console.log('🔄 MetaMask [useMetaMask] Restore effect triggered');
    console.log('📊 MetaMask [useMetaMask] State check:', {
      hasService: !!serviceRef.current,
      persistedAccount,
      persistedChainId,
      hasRestored: hasRestoredRef.current,
    });

    if (serviceRef.current && persistedAccount && !hasRestoredRef.current) {
      console.log('✅ MetaMask [useMetaMask] All conditions met - restoring state');
      console.log('📥 MetaMask [useMetaMask] Calling restoreConnectionState with:', {
        account: persistedAccount,
        chainId: persistedChainId || undefined,
      });

      serviceRef.current.restoreConnectionState(persistedAccount, persistedChainId || undefined);

      console.log('💾 MetaMask [useMetaMask] Setting local state...');
      setAccount(persistedAccount);
      setChainId(persistedChainId);
      setIsConnected(true);
      hasRestoredRef.current = true;
      console.log('✅ MetaMask [useMetaMask] State restoration complete');
    } else {
      console.log('⏭️  MetaMask [useMetaMask] Skipping restoration:', {
        reason: !serviceRef.current
          ? 'No service'
          : !persistedAccount
          ? 'No persisted account'
          : hasRestoredRef.current
          ? 'Already restored'
          : 'Unknown',
      });
    }
    console.log('========================================');
  }, [persistedAccount, persistedChainId]);

  // Smart timeout management: pause timer when in MetaMask, quick check when returning
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      console.log('🔍 WalletConnect [useMetaMask] AppState changed to:', nextAppState, {
        isConnecting,
      });

      if (nextAppState === 'active') {
        console.log('📱 WalletConnect [useMetaMask] App returned to foreground');
        if (isConnecting) {
          console.log('⏳ WalletConnect [useMetaMask] Connection still in progress - starting check for MetaMask closure');

          // Start a timeout to check if MetaMask was closed
          connectionTimeoutRef.current = setTimeout(async () => {
            if (isConnecting && connectionRejectRef.current) {
              console.log('❌ WalletConnect [useMetaMask] Connection still pending - MetaMask likely closed');

              // Clear external operation flag
              dispatch(setExternalOperationInProgress(false));

              // Reject the connection promise
              connectionRejectRef.current(new Error('MetaMask was closed. Please try again.'));
            }
          }, 20000); // 20 second timeout
        }
      } else if (nextAppState === 'background') {
        if (isConnecting) {
          console.log('📱 WalletConnect [useMetaMask] App going to background - pausing timeout (user in MetaMask)');

          // Cancel the timeout while user is in MetaMask - gives them unlimited time
          if (connectionTimeoutRef.current) {
            clearTimeout(connectionTimeoutRef.current);
            connectionTimeoutRef.current = null;
          }
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
      }
    };
  }, [isConnecting, dispatch]);

  const connect = useCallback(async () => {
    if (!serviceRef.current) {
      throw new Error('MetaMask service not initialized');
    }

    setIsConnecting(true);
    setError(null);
    dispatch(setConnecting(true));

    try {
      // Create a promise that can be rejected by AppState listener if MetaMask is closed
      const timeoutPromise = new Promise<never>((_, reject) => {
        connectionRejectRef.current = reject;

        // Initial 90-second fallback timeout (will be cancelled when app goes to background)
        connectionTimeoutRef.current = setTimeout(() => {
          reject(new Error('Connection timeout - MetaMask did not respond. Please try again.'));
        }, 90000);
      });

      const result = await Promise.race([
        serviceRef.current.connect(),
        timeoutPromise
      ]) as { account: string; chainId: string };

      // Connection succeeded - clear the timeout and reject function
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
      }
      connectionRejectRef.current = null;

      console.log('🟢 useMetaMask: connect() returned:', result);

      // SIWE Authentication — brief pause after connect to let the relay settle,
      // then send sign request so MetaMask shows the sign prompt
      console.log('🔐 useMetaMask: Starting SIWE authentication...');
      await new Promise(resolve => setTimeout(resolve, 1000));
      dispatch(setRegistering(true));

      const checksumAddress = ethers.utils.getAddress(result.account);
      const siweMessage = new SiweMessage({
        domain: 'redatium.app',
        address: checksumAddress,
        statement: 'Sign in to Redatium.',
        uri: 'https://redatium.app',
        version: '1',
        chainId: 1, // Ethereum Mainnet (signature is chain-agnostic, matches WalletConnect default)
        nonce: Math.random().toString(36).substring(2) + Date.now().toString(36),
        issuedAt: new Date().toISOString(),
        expirationTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      });

      const message = siweMessage.prepareMessage();
      console.log('✅ useMetaMask: SIWE message built, requesting signature...');

      try {
        // Sign the message with the wallet (FREE - no gas)
        // This is sent immediately so MetaMask shows it without returning to app first
        const signature = await serviceRef.current.signMessage(message);
        console.log('✅ useMetaMask: Message signed');

        // Verify signature locally (no backend call)
        const recovered = ethers.utils.verifyMessage(message, signature);
        if (recovered.toLowerCase() !== result.account.toLowerCase()) {
          throw new Error('Signature verification failed');
        }
        console.log('✅ useMetaMask: Signature verified');

        // Now that auth is done and we're back in the app, update all state
        setAccount(result.account);
        setChainId(result.chainId);
        setIsConnected(true);

        dispatch(setWalletConnected({
          account: result.account,
          chainId: result.chainId,
        }));

        dispatch(setRegistered(true));
        console.log('✅ useMetaMask: SIWE authentication complete');
      } catch (siweErr) {
        console.error('❌ useMetaMask: SIWE authentication error:', siweErr);

        const errorMessage = siweErr instanceof Error
          ? siweErr.message
          : 'Authentication failed';

        // Check if user rejected the signing request
        const isRejection = errorMessage.toLowerCase().includes('user rejected') ||
                           errorMessage.toLowerCase().includes('user denied') ||
                           (siweErr as any).code === 'ACTION_REJECTED' ||
                           (siweErr as any).code === 4001;

        if (isRejection) {
          console.warn('🚫 useMetaMask: User rejected SIWE signature - disconnecting wallet');
          await serviceRef.current.disconnect();
          setAccount(null);
          setChainId(null);
          setIsConnected(false);
          dispatch(disconnectWallet());
          dispatch(setRegistrationError('Sign-in was cancelled. Please try again.'));
          throw new Error('USER_REJECTED_REGISTRATION');
        }

        dispatch(setRegistrationError(errorMessage));
      } finally {
        dispatch(setRegistering(false));
      }
    } catch (err) {
      setError(err as Error);
      dispatch(setWalletError(err instanceof Error ? err.message : 'Connection failed'));
      console.error('Failed to connect:', err);
      throw err;
    } finally {
      // Always cleanup connection state
      setIsConnecting(false);
      dispatch(setConnecting(false));
      dispatch(setExternalOperationInProgress(false));

      // Clear timeout and reject refs
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
      }
      connectionRejectRef.current = null;
    }
  }, [dispatch]);

  const disconnect = useCallback(async () => {
    if (!serviceRef.current) {
      throw new Error('MetaMask service not initialized');
    }

    setError(null);

    try {
      await serviceRef.current.disconnect();
      setAccount(null);
      setChainId(null);
      setIsConnected(false);
      setBalance(null);

      // Sync to Redux
      dispatch(disconnectWallet());

      console.log('Wallet disconnected and synced to Redux');
    } catch (err) {
      setError(err as Error);
      dispatch(setWalletError(err instanceof Error ? err.message : 'Disconnect failed'));
      console.error('Failed to disconnect:', err);
      throw err;
    }
  }, [dispatch]);

  const getBalance = useCallback(async (address?: string) => {
    console.log('========================================');
    console.log('💰 MetaMask [useMetaMask] getBalance called');
    console.log('📥 MetaMask [useMetaMask] Input address:', address);
    console.log('📊 MetaMask [useMetaMask] Current state:', {
      hasService: !!serviceRef.current,
      account,
      chainId,
      isConnected,
      balance,
    });

    if (!serviceRef.current) {
      console.error('❌ MetaMask [useMetaMask] MetaMask service not initialized!');
      throw new Error('MetaMask service not initialized');
    }

    console.log('🧹 MetaMask [useMetaMask] Clearing error state');
    setError(null);

    try {
      console.log('📞 MetaMask [useMetaMask] Calling serviceRef.current.getBalance...');
      const bal = await serviceRef.current.getBalance(address);
      console.log('✅ MetaMask [useMetaMask] Balance returned:', bal);

      if (!address || address === account) {
        console.log('💾 MetaMask [useMetaMask] Updating local balance state');
        setBalance(bal);
        // Sync balance to Redux
        console.log('💾 MetaMask [useMetaMask] Syncing balance to Redux');
        dispatch(setBalanceAction(bal));
      } else {
        console.log('⏭️  MetaMask [useMetaMask] Not updating state (different address queried)');
      }

      console.log('========================================');
      return bal;
    } catch (err) {
      console.error('❌ MetaMask [useMetaMask] Failed to get balance');
      console.error('❌ MetaMask [useMetaMask] Error:', err);
      setError(err as Error);
      dispatch(setWalletError(err instanceof Error ? err.message : 'Failed to get balance'));
      console.log('========================================');
      throw err;
    }
  }, [account, dispatch]);

  const sendTransaction = useCallback(async (transaction: TransactionRequest) => {
    if (!serviceRef.current) {
      throw new Error('MetaMask service not initialized');
    }

    setError(null);

    try {
      const txHash = await serviceRef.current.sendTransaction(transaction);

      setTimeout(async () => {
        try {
          const newBalance = await serviceRef.current!.getBalance();
          setBalance(newBalance);
          // Sync updated balance to Redux
          dispatch(setBalanceAction(newBalance));
        } catch (err) {
          console.error('Failed to update balance after transaction:', err);
        }
      }, 5000);

      return txHash;
    } catch (err) {
      setError(err as Error);
      dispatch(setWalletError(err instanceof Error ? err.message : 'Transaction failed'));
      console.error('Failed to send transaction:', err);
      throw err;
    }
  }, [dispatch]);

  const signMessage = useCallback(async (message: string) => {
    if (!serviceRef.current) {
      throw new Error('MetaMask service not initialized');
    }

    setError(null);

    try {
      return await serviceRef.current.signMessage(message);
    } catch (err) {
      setError(err as Error);
      console.error('Failed to sign message:', err);
      throw err;
    }
  }, []);

  const switchNetwork = useCallback(async (newChainId: string) => {
    if (!serviceRef.current) {
      throw new Error('MetaMask service not initialized');
    }

    setError(null);

    try {
      await serviceRef.current.switchNetwork(newChainId);
      setChainId(newChainId);

      const newBalance = await serviceRef.current.getBalance();
      setBalance(newBalance);
      // Sync updated balance to Redux
      dispatch(setBalanceAction(newBalance));
    } catch (err) {
      setError(err as Error);
      dispatch(setWalletError(err instanceof Error ? err.message : 'Failed to switch network'));
      console.error('Failed to switch network:', err);
      throw err;
    }
  }, [dispatch]);

  const addNetwork = useCallback(async (networkConfig: any) => {
    if (!serviceRef.current) {
      throw new Error('MetaMask service not initialized');
    }

    setError(null);

    try {
      await serviceRef.current.addNetwork(networkConfig);
    } catch (err) {
      setError(err as Error);
      dispatch(setWalletError(err instanceof Error ? err.message : 'Failed to add network'));
      console.error('Failed to add network:', err);
      throw err;
    }
  }, [dispatch]);

  return {
    connect,
    disconnect,
    getBalance,
    sendTransaction,
    signMessage,
    switchNetwork,
    addNetwork,
    account,
    chainId,
    isConnected,
    isConnecting,
    balance,
    error,
    service: serviceRef.current,
  };
};

export default useMetaMask;
export type { UseMetaMaskReturn };
