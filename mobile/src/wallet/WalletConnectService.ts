import '@walletconnect/react-native-compat';
import { UniversalProvider } from '@walletconnect/universal-provider';
import { ethers } from 'ethers';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, AppState, AppStateStatus } from 'react-native';

interface WalletConnectConfig {
  projectId: string;
  alchemyApiKey?: string;
  dappMetadata: {
    name: string;
    url: string;
    iconUrl?: string;
  };
}

interface TransactionRequest {
  to: string;
  value?: string;
  data?: string;
  gasLimit?: string;
  gasPrice?: string;
}

class WalletConnectService {
  private provider: UniversalProvider | null = null;
  private ethersProvider: ethers.providers.Web3Provider | null = null;
  private readOnlyProvider: ethers.providers.JsonRpcProvider | null = null;
  private account: string | null = null;
  private chainId: string | null = null;
  private isConnecting: boolean = false;
  private connectionListeners: Set<(connected: boolean) => void> = new Set();
  private appStateSubscription: any = null;
  private isAppInBackground: boolean = false;
  private backgroundSince: number = 0;
  private eventListenersAttached: boolean = false;
  private pendingTransactionPromise: Promise<any> | null = null;

  constructor(private config: WalletConnectConfig) {
    console.log('========================================');
    console.log('🏗️  [WalletConnectService] Constructor called');
    console.log('⚙️  [WalletConnectService] Config:', {
      hasProjectId: !!config.projectId,
      projectId: config.projectId,
      hasAlchemyApiKey: !!config.alchemyApiKey,
      dappName: config.dappMetadata.name,
    });

    // Set up app state listener
    this.setupAppStateListener();

    console.log('✅ [WalletConnectService] Constructor complete');
    console.log('========================================');
  }

  private setupAppStateListener() {
    this.appStateSubscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      console.log('[WalletConnectService] App state changed:', nextAppState);

      if (nextAppState === 'background') {
        this.isAppInBackground = true;
        this.backgroundSince = Date.now();
        console.log('[WalletConnectService] App going to background');
      } else if (nextAppState === 'active' && this.isAppInBackground) {
        this.isAppInBackground = false;
        const bgDuration = Date.now() - (this.backgroundSince || 0);
        console.log('[WalletConnectService] App returning to foreground after', Math.round(bgDuration / 1000), 's');

        // If backgrounded for more than 30s, verify session is still alive
        // Skip if we're in the middle of connecting (user is in MetaMask for pairing)
        if (bgDuration > 30000 && this.account && !this.isConnecting) {
          this.verifySession().catch(err =>
            console.warn('[WalletConnectService] Session verification failed:', err.message)
          );
        }
      }
    });
  }

  /**
   * Verify the WalletConnect session is still alive after returning from background.
   * If the session has expired, clean up so a fresh connect() can succeed.
   */
  private async verifySession(): Promise<void> {
    if (!this.provider) {
      console.warn('[WalletConnectService] No provider to verify');
      return;
    }

    if (!this.provider.session) {
      console.warn('[WalletConnectService] Session lost while in background, reinitializing');
      await this.cleanupForReconnect();
      return;
    }

    console.log('[WalletConnectService] Session object still exists after background');
  }

  /**
   * Full cleanup so a fresh connect() can succeed.
   * Nullifies the provider — connect() will reinitialize from scratch.
   */
  private async cleanupForReconnect(): Promise<void> {
    console.log('[WalletConnectService] cleanupForReconnect starting...');

    // Remove listeners first to prevent cascade
    if (this.provider && this.eventListenersAttached) {
      try {
        if (typeof this.provider.removeAllListeners === 'function') {
          this.provider.removeAllListeners('session_event');
          this.provider.removeAllListeners('session_delete');
        } else if (typeof this.provider.off === 'function') {
          this.provider.off('session_event');
          this.provider.off('session_delete');
        }
        this.eventListenersAttached = false;
      } catch (e) {
        // ignore
      }
    }

    // Try to disconnect gracefully (tells relay to drop session)
    if (this.provider && this.provider.session) {
      try {
        await this.provider.disconnect();
      } catch (e) {
        // ignore - session is probably already dead
      }
    }

    // Null out provider so connect() does a full init from scratch
    this.provider = null;
    this.ethersProvider = null;
    this.readOnlyProvider = null;
    this.account = null;
    this.chainId = null;

    // Clear WalletConnect's persisted session data
    await this.clearOldSessions();

    this.notifyConnectionListeners(false);
    console.log('[WalletConnectService] cleanupForReconnect done');
  }

  private async clearOldSessions() {
    try {
      console.log('[WalletConnectService] 🧹 Clearing all old WalletConnect sessions...');
      const keys = await AsyncStorage.getAllKeys();
      const wcKeys = keys.filter(key =>
        key.startsWith('walletconnect') ||
        key.startsWith('wc@2') ||
        key.includes('walletconnect')
      );

      if (wcKeys.length > 0) {
        console.log('[WalletConnectService] Found old session keys:', wcKeys);
        await AsyncStorage.multiRemove(wcKeys);
        console.log('[WalletConnectService] ✅ Cleared all old sessions');
      } else {
        console.log('[WalletConnectService] No old sessions found');
      }
    } catch (error) {
      console.warn('[WalletConnectService] Error clearing old sessions:', error);
    }
  }

  private async initializeProvider() {
    try {
      console.log('[WalletConnectService] Initializing WalletConnect Universal Provider...');

      // Initialize UniversalProvider (WalletConnect v2)
      this.provider = await UniversalProvider.init({
        projectId: this.config.projectId,
        metadata: {
          name: this.config.dappMetadata.name,
          description: 'Redatium Health Data Wallet',
          url: this.config.dappMetadata.url,
          icons: this.config.dappMetadata.iconUrl ? [this.config.dappMetadata.iconUrl] : [],
          redirect: {
            native: 'redatium://',
            universal: this.config.dappMetadata.url,
          },
        },
        relayUrl: 'wss://relay.walletconnect.org',
      });

      // Set up display_uri event to handle deep linking
      this.provider.on('display_uri', (uri: string) => {
        console.log('[WalletConnectService] WalletConnect URI generated:', uri);
        // Deep link to MetaMask
        const metamaskDeepLink = `https://metamask.app.link/wc?uri=${encodeURIComponent(uri)}`;
        console.log('[WalletConnectService] Opening MetaMask...');

        Linking.openURL(metamaskDeepLink)
          .then(() => console.log('[WalletConnectService] Successfully opened MetaMask'))
          .catch(err => {
            console.error('[WalletConnectService] Failed to open MetaMask:', err);
            // Fallback to direct URI
            Linking.openURL(uri).catch(err2 =>
              console.error('[WalletConnectService] Fallback failed:', err2)
            );
          });
      });

      console.log('[WalletConnectService] WalletConnect Universal Provider initialized');

      // Check if there's an existing session and extract state from it
      if (this.provider.session) {
        console.log('[WalletConnectService] Found existing session, restoring connection state...');
        console.log('[WalletConnectService] Session namespaces:', JSON.stringify(this.provider.session.namespaces, null, 2));
        try {
          const session = this.provider.session;
          const accounts = session.namespaces.eip155?.accounts || [];
          const chains = session.namespaces.eip155?.chains || [];

          console.log('[WalletConnectService] Session accounts:', accounts);
          console.log('[WalletConnectService] Session chains:', chains);

          if (accounts.length > 0) {
            // Valid session with accounts
            // Extract account from first entry (address is same across all chains)
            const [, , address] = accounts[0].split(':');
            this.account = address;

            // Determine chain ID from session namespaces (avoids RPC call that can fail
            // with "missing or invalid request chain id" if session chains don't match)
            if (chains.length > 0) {
              // chains format: ["eip155:11155111", "eip155:1"]
              const chainDecimalStr = chains[0].split(':')[1];
              this.chainId = '0x' + parseInt(chainDecimalStr, 10).toString(16);
            } else {
              // Fallback: extract chain from account (format: "eip155:chainId:address")
              const [, accountChain] = accounts[0].split(':');
              this.chainId = '0x' + parseInt(accountChain, 10).toString(16);
            }
            const chainDecimal = parseInt(this.chainId, 16);

            console.log('[WalletConnectService] ✅ Restored session:', {
              account: this.account,
              chainId: this.chainId,
              chainDecimal: chainDecimal,
              sessionChains: chains,
              network: chainDecimal === 11155111 ? 'Sepolia' : chainDecimal === 1 ? 'Mainnet' : 'Unknown'
            });

            // Create ethers provider
            this.ethersProvider = new ethers.providers.Web3Provider(
              this.provider as any
            );

            // Setup event listeners
            this.setupEventListeners();
            this.notifyConnectionListeners(true);
          } else {
            // Stale session with no accounts — disconnect so a fresh connection can be made
            console.warn('[WalletConnectService] ⚠️ Session has no accounts, clearing stale session...');
            try {
              await this.provider.disconnect();
            } catch (disconnectErr) {
              console.warn('[WalletConnectService] Error disconnecting stale session:', disconnectErr);
            }
            this.provider = null;
            this.ethersProvider = null;
            // Re-initialize a clean provider
            await this.initializeProvider();
          }
        } catch (e) {
          console.warn('[WalletConnectService] Error restoring session state:', e);
        }
      }
    } catch (error) {
      console.error('[WalletConnectService] Failed to initialize provider:', error);
      throw error;
    }
  }

  async connect(): Promise<{ account: string; chainId: string }> {
    if (this.isConnecting) {
      throw new Error('Connection already in progress');
    }

    try {
      this.isConnecting = true;
      console.log('[WalletConnectService] Connecting to WalletConnect v2...');

      // Initialize provider if not already done
      if (!this.provider) {
        await this.initializeProvider();
      }

      // If already connected (session was restored), return current state
      if (this.account && this.chainId && this.provider.session) {
        console.log('[WalletConnectService] Already connected, using existing session:', {
          account: this.account,
          chainId: this.chainId
        });
        return {
          account: this.account,
          chainId: this.chainId,
        };
      }
// Connect with required and optional namespaces
      const session = await this.provider!.connect({
        namespaces: {
          eip155: {
            methods: [
              'eth_sendTransaction',
              'personal_sign',
              'eth_signTypedData',
              'eth_signTypedData_v4',
            ],
            chains: ['eip155:11155111'], // Sepolia
            events: ['chainChanged', 'accountsChanged'],
            rpcMap: {
              11155111: `https://eth-sepolia.g.alchemy.com/v2/${this.config.alchemyApiKey}`,
            },
          },
        },
        optionalNamespaces: {
          eip155: {
            methods: [
              'eth_sendTransaction',
              'personal_sign',
              'eth_signTypedData',
              'eth_signTypedData_v4',
              'wallet_switchEthereumChain',
              'wallet_addEthereumChain',
            ],
            chains: ['eip155:1'], // Ethereum Mainnet
            events: ['chainChanged', 'accountsChanged'],
            rpcMap: {
              1: `https://eth-mainnet.g.alchemy.com/v2/${this.config.alchemyApiKey}`,
            },
          },
        },
      });

      if (!session) {
        throw new Error('Failed to establish session');
      }

      // Log full session namespaces for debugging
      console.log('[WalletConnectService] Approved session namespaces:', JSON.stringify(session.namespaces, null, 2));

      // Get accounts from namespace
      const accounts = session.namespaces.eip155?.accounts || [];
      if (accounts.length === 0) {
        throw new Error('No accounts found');
      }

      // Parse account (format: "eip155:chainId:address")
      const [, , address] = accounts[0].split(':');
      this.account = address;

      // Get chainId from provider — prefer Sepolia if available in approved chains
      const approvedChains = session.namespaces.eip155?.chains || [];
      console.log('[WalletConnectService] Approved chains:', approvedChains);
      const sepoliaChain = approvedChains.find((c: string) => c === 'eip155:11155111');

      // Do NOT call setDefaultChain('eip155:11155111') here.
      // If Sepolia isn't in the session's approved chains (common with MetaMask),
      // it causes signing requests to be dropped at the WC relay level.
      // Instead, useMetaMask will call wallet_switchEthereumChain to Sepolia,
      // which actually switches MetaMask's active chain. EIP-712 signing is
      // self-describing (domain includes chainId) so it works regardless of
      // the WC session's chain routing.

      // Report the actual chain from the session so useMetaMask triggers
      // wallet_switchEthereumChain if we're not on Sepolia. The switch is
      // what actually makes MetaMask route signing requests to Sepolia.
      const chainSource = sepoliaChain || approvedChains[0];
      const chainIdDecimal = chainSource ? chainSource.split(':')[1] : '11155111';
      this.chainId = '0x' + parseInt(chainIdDecimal, 10).toString(16);

      console.log('[WalletConnectService] Chain ID conversion:', {
        decimal: chainIdDecimal,
        hex: this.chainId,
        approvedHasSepolia: !!sepoliaChain,
        name: chainIdDecimal === '11155111' ? 'Sepolia' : chainIdDecimal === '1' ? 'Mainnet' : 'Unknown',
      });

      // Create ethers provider
      this.ethersProvider = new ethers.providers.Web3Provider(
        this.provider as any
      );

      // Setup event listeners
      this.setupEventListeners();

      this.notifyConnectionListeners(true);

      console.log('[WalletConnectService] Connected:', {
        account: this.account,
        chainId: this.chainId,
      });

      return {
        account: this.account,
        chainId: this.chainId,
      };
    } catch (error) {
      console.error('[WalletConnectService] Failed to connect:', error);
      this.notifyConnectionListeners(false);
      throw error;
    } finally {
      this.isConnecting = false;
    }
  }

  async disconnect(): Promise<void> {
    try {
      console.log('[WalletConnectService] Disconnecting...');

      // Remove event listeners before disconnecting to prevent cascade
      if (this.provider && this.eventListenersAttached) {
        try {
          this.provider.removeAllListeners('session_event');
          this.provider.removeAllListeners('session_delete');
          this.eventListenersAttached = false;
        } catch (e) {
          console.warn('[WalletConnectService] Failed to remove listeners on disconnect:', e);
        }
      }

      if (this.provider && this.provider.session) {
        await this.provider.disconnect();
      }

      // Keep this.provider alive so connect() can reuse it
      // (avoids UniversalProvider.init() restoring stale sessions from internal cache)
      this.ethersProvider = null;
      this.readOnlyProvider = null;
      this.account = null;
      this.chainId = null;

      this.notifyConnectionListeners(false);

      console.log('[WalletConnectService] ✅ Disconnected');
    } catch (error) {
      console.error('[WalletConnectService] Error disconnecting:', error);
      // Even on error, clear our state so reconnect is possible
      this.ethersProvider = null;
      this.readOnlyProvider = null;
      this.account = null;
      this.chainId = null;
      this.eventListenersAttached = false;
      this.notifyConnectionListeners(false);
    }
  }

  private setupEventListeners() {
    if (!this.provider) {
      return;
    }

    // Remove old listeners to prevent duplicates
    if (this.eventListenersAttached) {
      try {
        if (typeof this.provider.removeAllListeners === 'function') {
          this.provider.removeAllListeners('session_event');
          this.provider.removeAllListeners('session_delete');
        } else if (typeof this.provider.off === 'function') {
          this.provider.off('session_event');
          this.provider.off('session_delete');
        }
      } catch (e) {
        console.warn('[WalletConnectService] Failed to remove old listeners:', e);
      }
    }

    // Subscribe to session events
    this.provider.on('session_event', (event: any) => {
      console.log('[WalletConnectService] Session event:', event);

      if (event.params?.event?.name === 'accountsChanged') {
        const accounts = event.params.event.data;
        if (accounts.length === 0) {
          this.disconnect();
        } else {
          const [, , address] = accounts[0].split(':');
          this.account = address;
          this.notifyConnectionListeners(true);
        }
      } else if (event.params?.event?.name === 'chainChanged') {
        const chainId = event.params.event.data;
        this.chainId = '0x' + parseInt(chainId).toString(16);
        this.readOnlyProvider = null;
        if (this.provider) {
          this.ethersProvider = new ethers.providers.Web3Provider(this.provider as any);
          console.log('✅ Ethers provider refreshed for new network:', this.chainId);
        }
      }
    });

    // Subscribe to session disconnection
    this.provider.on('session_delete', () => {
      console.log('[WalletConnectService] Session deleted');
      this.disconnect();
    });

    this.eventListenersAttached = true;
  }

  private getReadOnlyProvider(): ethers.providers.JsonRpcProvider {
    console.log('🔌 [WalletConnectService] getReadOnlyProvider called');

    // Return cached provider if available
    if (this.readOnlyProvider) {
      console.log('♻️  [WalletConnectService] Using cached RPC provider');
      return this.readOnlyProvider;
    }

    console.log('🆕 [WalletConnectService] Creating new RPC provider');

    // Map chainId to Alchemy RPC URL
    const chainIdToRpc: { [key: string]: string } = {
      '0x1': 'https://eth-mainnet.g.alchemy.com/v2/',
      '0xaa36a7': 'https://eth-sepolia.g.alchemy.com/v2/',
    };

    const chainId = this.chainId || '0xaa36a7'; // Default to Sepolia
    console.log('⛓️  [WalletConnectService] Chain ID:', chainId);

    const baseRpcUrl = chainIdToRpc[chainId];

    if (!baseRpcUrl) {
      console.error('❌ [WalletConnectService] Unsupported chain ID:', chainId);
      throw new Error(`Unsupported chain ID: ${chainId}`);
    }

    // Use Alchemy if configured, otherwise use public endpoint
    let rpcUrl: string;
    if (this.config.alchemyApiKey && this.config.alchemyApiKey !== 'YOUR_ALCHEMY_API_KEY') {
      rpcUrl = `${baseRpcUrl}${this.config.alchemyApiKey}`;
      console.log('✅ [WalletConnectService] Using Alchemy RPC');
    } else {
      // Fallback to public Ethereum RPC endpoints
      const publicRpcUrls: { [key: string]: string } = {
        '0x1': 'https://eth.llamarpc.com',
        '0xaa36a7': 'https://rpc.sepolia.org',
      };
      rpcUrl = publicRpcUrls[chainId] || publicRpcUrls['0xaa36a7'];
      console.log('🌐 [WalletConnectService] Using public RPC');
    }

    this.readOnlyProvider = new ethers.providers.JsonRpcProvider(rpcUrl);
    console.log('✅ [WalletConnectService] JsonRpcProvider created successfully');

    return this.readOnlyProvider;
  }

  async getBalance(address?: string): Promise<string> {
    console.log('💰 [WalletConnectService] getBalance called');

    const targetAddress = address || this.account;

    if (!targetAddress) {
      throw new Error('No address provided and not connected');
    }

    try {
      const readOnlyProvider = this.getReadOnlyProvider();
      const balanceWei = await readOnlyProvider.getBalance(targetAddress);
      const balanceEth = ethers.utils.formatEther(balanceWei);

      console.log('💎 [WalletConnectService] Balance:', balanceEth, 'ETH');
      return balanceEth;
    } catch (error) {
      console.error('❌ [WalletConnectService] Failed to fetch balance:', error);
      throw error;
    }
  }

  async sendTransaction(transaction: TransactionRequest, _retryCount: number = 0): Promise<string> {
    if (!this.provider || !this.account) {
      throw new Error('Not connected to wallet');
    }

    // Ensure there's an active session before making a request
    if (!this.provider.session) {
      console.log('[WalletConnectService] No active session, reconnecting before transaction...');
      await this.connect();
      if (!this.provider?.session) {
        throw new Error('Failed to establish wallet session. Please reconnect your wallet.');
      }
    }

    try {
      const params = {
        from: this.account,
        to: transaction.to,
        value: transaction.value
          ? ethers.utils.parseEther(transaction.value).toHexString()
          : '0x0',
        data: transaction.data || '0x',
        gas: transaction.gasLimit,
        gasPrice: transaction.gasPrice,
      };

      const chainIdDecimal = parseInt(this.chainId || '0xaa36a7', 16);
      const caip2Chain = 'eip155:' + chainIdDecimal;

      console.log('[WalletConnectService] Sending transaction request:', {
        from: params.from,
        to: params.to,
        value: params.value,
        chainId: this.chainId,
        chainDecimal: chainIdDecimal,
        caip2Format: caip2Chain,
        network: chainIdDecimal === 11155111 ? 'Sepolia Testnet' : chainIdDecimal === 1 ? 'Ethereum Mainnet' : 'Unknown',
        attempt: _retryCount + 1,
      });

      // Set the default chain on the provider before making the request
      // This avoids the "Missing or invalid chainId" validation bug in UniversalProvider
      await this.provider.setDefaultChain(caip2Chain);

      // Start the transaction request without explicit chain (uses default)
      const txPromise = this.provider.request(
        {
          method: 'eth_sendTransaction',
          params: [params],
        },
      );

      // Wait very briefly before opening MetaMask to allow request to be sent
      // This prevents corruption of the encryption state
      await new Promise(resolve => setTimeout(resolve, 200));

      console.log('[WalletConnectService] Opening MetaMask...');
      Linking.openURL('metamask://').catch(err =>
        console.error('[WalletConnectService] Failed to open MetaMask:', err)
      );

      // Wait for transaction approval
      const txHash = await txPromise;

      console.log('[WalletConnectService] Transaction approved:', txHash);
      return txHash as string;
    } catch (error: any) {
      console.error('[WalletConnectService] Transaction failed:', error);

      // Check if it's a user rejection
      if (error.message?.includes('User rejected') || error.code === 4001) {
        throw new Error('Transaction rejected by user');
      }

      // "Request expired" — stale relay state; reinitialize session and retry once
      if (error.message?.includes('Request expired') && _retryCount < 1) {
        console.log('[WalletConnectService] Request expired — reinitializing session and retrying...');
        try {
          // Force a fresh provider and session
          if (this.provider && this.provider.session) {
            await this.provider.disconnect();
          }
          this.provider = null;
          this.ethersProvider = null;
          this.readOnlyProvider = null;
          await this.clearOldSessions();
          await this.initializeProvider();

          // If session wasn't restored, do a full connect
          if (!this.provider?.session) {
            await this.connect();
          } else {
            this.ethersProvider = new ethers.providers.Web3Provider(this.provider as any);
          }

          // Retry the transaction
          return this.sendTransaction(transaction, _retryCount + 1);
        } catch (retryErr) {
          console.error('[WalletConnectService] Retry after session refresh failed:', retryErr);
          throw error; // throw original error
        }
      }

      // Check if it's a relay/encryption error
      if (error.message?.includes('onRelayMessage') || error.message?.includes('decrypt')) {
        console.log('[WalletConnectService] Relay error detected');
        throw new Error('MetaMask response delayed. Check your wallet activity to confirm the transaction status.');
      }

      throw error;
    }
  }

  async signMessage(message: string, _retryCount: number = 0): Promise<string> {
    console.log('[WalletConnectService] signMessage called, provider:', !!this.provider, 'account:', !!this.account, 'session:', !!this.provider?.session);
    if (!this.provider || !this.account) {
      throw new Error('Not connected to wallet');
    }

    if (!this.provider.session) {
      throw new Error('WalletConnect session expired. Please reconnect your wallet.');
    }

    try {
      // Set the default chain before making the request
      const chainIdDecimal = parseInt(this.chainId || '0xaa36a7', 16);
      const caip2Chain = 'eip155:' + chainIdDecimal;
      console.log('[WalletConnectService] Setting default chain to:', caip2Chain);
      await this.provider.setDefaultChain(caip2Chain);

      // Start the sign request (uses default chain)
      const signPromise = this.provider.request({
        method: 'personal_sign',
        params: [message, this.account],
      });

      // Brief delay to let the request reach the relay, then open MetaMask
      await new Promise(resolve => setTimeout(resolve, 200));
      console.log('[WalletConnectService] Opening MetaMask for signing...');
      Linking.openURL('metamask://').catch(err =>
        console.error('[WalletConnectService] Failed to open MetaMask:', err)
      );

      const signature = await signPromise;

      console.log('[WalletConnectService] Message signed');
      return signature as string;
    } catch (error: any) {
      console.error('[WalletConnectService] Failed to sign message:', error);

      // "Request expired" — stale session; reinitialize and retry once
      if (error.message?.includes('Request expired') && _retryCount < 1) {
        console.log('[WalletConnectService] Sign request expired — reinitializing session...');
        try {
          if (this.provider && this.provider.session) {
            await this.provider.disconnect();
          }
          this.provider = null;
          this.ethersProvider = null;
          this.readOnlyProvider = null;
          this.eventListenersAttached = false;
          await this.clearOldSessions();
          await this.initializeProvider();

          if (!this.provider?.session) {
            await this.connect();
          } else {
            this.ethersProvider = new ethers.providers.Web3Provider(this.provider as any);
          }

          return this.signMessage(message, _retryCount + 1);
        } catch (retryErr) {
          console.error('[WalletConnectService] Sign retry after session refresh failed:', retryErr);
          throw error;
        }
      }

      throw error;
    }
  }

  async switchNetwork(chainId: string): Promise<void> {
    if (!this.provider) {
      throw new Error('Not connected to wallet');
    }

    try {
      const switchPromise = this.provider.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId }],
      });

      // Brief delay then open MetaMask for approval
      await new Promise(resolve => setTimeout(resolve, 200));
      console.log('[WalletConnectService] Opening MetaMask for network switch...');
      Linking.openURL('metamask://').catch(err =>
        console.error('[WalletConnectService] Failed to open MetaMask:', err)
      );

      await switchPromise;

      this.chainId = chainId;

      // Clear cached RPC provider so it recreates for new chain
      this.readOnlyProvider = null;

      // Recreate ethers provider after network switch
      this.ethersProvider = new ethers.providers.Web3Provider(
        this.provider as any
      );
      console.log('✅ Switched to network:', chainId);
    } catch (error: any) {
      if (error.code === 4902) {
        console.log('[WalletConnectService] Network not found');
        throw new Error('Please add this network to your wallet first');
      }
      console.error('[WalletConnectService] Failed to switch network:', error);
      throw error;
    }
  }

  async addNetwork(networkConfig: {
    chainId: string;
    chainName: string;
    nativeCurrency: {
      name: string;
      symbol: string;
      decimals: number;
    };
    rpcUrls: string[];
    blockExplorerUrls?: string[];
  }): Promise<void> {
    if (!this.provider) {
      throw new Error('Not connected to wallet');
    }

    try {
      await this.provider.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: networkConfig.chainId,
            chainName: networkConfig.chainName,
            nativeCurrency: networkConfig.nativeCurrency,
            rpcUrls: networkConfig.rpcUrls,
            blockExplorerUrls: networkConfig.blockExplorerUrls,
          },
        ],
      });

      console.log('[WalletConnectService] Network added:', networkConfig.chainName);
    } catch (error) {
      console.error('[WalletConnectService] Failed to add network:', error);
      throw error;
    }
  }

  getAccount(): string | null {
    return this.account;
  }

  getChainId(): string | null {
    return this.chainId;
  }

  isConnected(): boolean {
    return !!this.account && !!this.provider && !!this.provider.session;
  }

  restoreConnectionState(account: string, chainId?: string): void {
    console.log('🔄 [WalletConnectService] restoreConnectionState called');
    this.account = account;
    if (chainId) {
      this.chainId = chainId;
    }
    this.notifyConnectionListeners(true);
    console.log('✅ [WalletConnectService] State restoration complete');
  }

  getProvider(): any {
    return this.provider;
  }

  getEthersProvider(): ethers.providers.Web3Provider | null {
    if (this.account && !this.ethersProvider && this.provider) {
      this.ethersProvider = new ethers.providers.Web3Provider(
        this.provider as any
      );
    }
    return this.ethersProvider;
  }

  onConnectionChange(listener: (connected: boolean) => void) {
    this.connectionListeners.add(listener);
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  private notifyConnectionListeners(connected: boolean) {
    this.connectionListeners.forEach(listener => listener(connected));
  }
}

export default WalletConnectService;
export type { WalletConnectConfig, TransactionRequest };
