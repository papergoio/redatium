import { HubConnectionBuilder, HubConnection, LogLevel } from '@microsoft/signalr';
import { REACT_APP_API_BASE_URL } from '@env';

type UserRegisteredCallback = (data: {
  walletAddress: string;
  userId: string;
  transactionHash: string;
  blockNumber: number;
  timestamp: number;
}) => void;

type StateProposedCallback = (data: {
  channelId: string;
  turnNum: number;
  allocations: string[];
  appDataJson: string;
}) => void;

type PurchaseRoutedCallback = (data: {
  purchaseId: string;
  datasetId: string;
  price: string;
  buyerAddress: string;
}) => void;

type ChallengeDetectedCallback = (data: {
  channelId: string;
  challenger: string;
  turnNum: number;
  expiry: number;
}) => void;

type ChannelFinalizedCallback = (data: {
  channelId: string;
  turnNum: number;
  allocation0: string;
  allocation1: string;
}) => void;

class SignalRService {
  private connection: HubConnection | null = null;
  private registeredCallbacks: UserRegisteredCallback[] = [];
  private stateProposedCallbacks: StateProposedCallback[] = [];
  private purchaseRoutedCallbacks: PurchaseRoutedCallback[] = [];
  private challengeDetectedCallbacks: ChallengeDetectedCallback[] = [];
  private channelFinalizedCallbacks: ChannelFinalizedCallback[] = [];
  private walletAddress: string | null = null;

  /**
   * Connect to the blockchain SignalR hub and subscribe to events for a wallet address.
   */
  async connect(walletAddress: string): Promise<void> {
    if (this.connection) {
      console.log('[SignalR] Already connected, disconnecting first...');
      await this.disconnect();
    }

    const baseUrl = REACT_APP_API_BASE_URL || '';
    const hubUrl = `${baseUrl}/hubs/blockchain`;

    console.log('[SignalR] Connecting to:', hubUrl);

    this.connection = new HubConnectionBuilder()
      .withUrl(hubUrl)
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(LogLevel.Warning)
      .build();

    // Listen for UserRegistered events
    this.connection.on('UserRegistered', (data) => {
      console.log('[SignalR] UserRegistered event received:', data);
      this.registeredCallbacks.forEach(cb => cb(data));
    });

    // Listen for state channel events
    this.connection.on('StateCountersigned', (data) => {
      console.log('[SignalR] StateProposed event received:', data);
      this.stateProposedCallbacks.forEach(cb => cb(data));
    });

    this.connection.on('PurchaseRouted', (data) => {
      console.log('[SignalR] PurchaseRouted event received:', data);
      this.purchaseRoutedCallbacks.forEach(cb => cb(data));
    });

    this.connection.on('ChallengeDetected', (data) => {
      console.log('[SignalR] ChallengeDetected event received:', data);
      this.challengeDetectedCallbacks.forEach(cb => cb(data));
    });

    this.connection.on('ChannelFinalized', (data) => {
      console.log('[SignalR] ChannelFinalized event received:', data);
      this.channelFinalizedCallbacks.forEach(cb => cb(data));
    });

    this.connection.onreconnected(() => {
      console.log('[SignalR] Reconnected, re-subscribing to wallet...');
      if (this.walletAddress) {
        this.connection?.invoke('SubscribeToWallet', this.walletAddress).catch(err =>
          console.warn('[SignalR] Re-subscribe failed:', err),
        );
      }
    });

    try {
      await this.connection.start();
      console.log('[SignalR] Connected successfully');

      // Subscribe to wallet events
      this.walletAddress = walletAddress.toLowerCase();
      await this.connection.invoke('SubscribeToWallet', this.walletAddress);
      console.log('[SignalR] Subscribed to wallet:', this.walletAddress);
    } catch (err) {
      console.error('[SignalR] Connection failed:', err);
      this.connection = null;
      throw err;
    }
  }

  /**
   * Register a callback for UserRegistered events.
   * Returns an unsubscribe function.
   */
  onUserRegistered(callback: UserRegisteredCallback): () => void {
    this.registeredCallbacks.push(callback);
    return () => {
      this.registeredCallbacks = this.registeredCallbacks.filter(cb => cb !== callback);
    };
  }

  /**
   * Register a callback for StateProposed events (hub proposes state to seller).
   */
  onStateProposed(callback: StateProposedCallback): () => void {
    this.stateProposedCallbacks.push(callback);
    return () => {
      this.stateProposedCallbacks = this.stateProposedCallbacks.filter(cb => cb !== callback);
    };
  }

  /**
   * Register a callback for PurchaseRouted events (purchase routed to seller).
   */
  onPurchaseRouted(callback: PurchaseRoutedCallback): () => void {
    this.purchaseRoutedCallbacks.push(callback);
    return () => {
      this.purchaseRoutedCallbacks = this.purchaseRoutedCallbacks.filter(cb => cb !== callback);
    };
  }

  /**
   * Register a callback for ChallengeDetected events.
   */
  onChallengeDetected(callback: ChallengeDetectedCallback): () => void {
    this.challengeDetectedCallbacks.push(callback);
    return () => {
      this.challengeDetectedCallbacks = this.challengeDetectedCallbacks.filter(cb => cb !== callback);
    };
  }

  /**
   * Register a callback for ChannelFinalized events.
   */
  onChannelFinalized(callback: ChannelFinalizedCallback): () => void {
    this.channelFinalizedCallbacks.push(callback);
    return () => {
      this.channelFinalizedCallbacks = this.channelFinalizedCallbacks.filter(cb => cb !== callback);
    };
  }

  /**
   * Send a countersigned state to the hub.
   */
  async countersignState(channelId: string, signedStateJson: string): Promise<void> {
    if (!this.connection) throw new Error('Not connected to SignalR');
    await this.connection.invoke('ProposeState', channelId, signedStateJson);
  }

  /**
   * Reveal a secret preimage to claim payment.
   */
  async revealSecret(purchaseId: string, secretPreimage: string): Promise<void> {
    if (!this.connection) throw new Error('Not connected to SignalR');
    await this.connection.invoke('RevealSecret', purchaseId, secretPreimage);
  }

  /**
   * Disconnect from the SignalR hub.
   */
  async disconnect(): Promise<void> {
    if (this.connection) {
      try {
        if (this.walletAddress) {
          await this.connection.invoke('UnsubscribeFromWallet', this.walletAddress);
        }
        await this.connection.stop();
      } catch (err) {
        console.warn('[SignalR] Disconnect error:', err);
      }
      this.connection = null;
      this.walletAddress = null;
      this.registeredCallbacks = [];
      this.stateProposedCallbacks = [];
      this.purchaseRoutedCallbacks = [];
      this.challengeDetectedCallbacks = [];
      this.channelFinalizedCallbacks = [];
      console.log('[SignalR] Disconnected');
    }
  }

  /**
   * Check if currently connected.
   */
  isConnected(): boolean {
    return this.connection?.state === 'Connected';
  }
}

export default new SignalRService();
