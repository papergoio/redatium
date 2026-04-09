import * as signalR from '@microsoft/signalr';
import config from '../config/env';

/**
 * SignalRService
 * Manages real-time WebSocket connection to the blockchain hub for state channel events.
 */
class SignalRService {
  constructor() {
    this.connection = null;
    this.walletAddress = null;
    this.callbacks = {
      stateCountersigned: [],
      purchaseRouted: [],
      secretRevealed: [],
      challengeDetected: [],
      channelFinalized: [],
    };
  }

  /**
   * Connect to the blockchain SignalR hub
   * @param {string} walletAddress - The user's wallet address
   */
  async connect(walletAddress) {
    if (this.connection) {
      await this.disconnect();
    }

    const hubUrl = `${config.API_BASE_URL.replace('/api', '')}/hubs/blockchain`;
    console.log('[SignalR] Connecting to:', hubUrl);

    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl)
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    // Register event handlers
    this.connection.on('StateCountersigned', (data) => {
      console.log('[SignalR] StateCountersigned:', data);
      this.callbacks.stateCountersigned.forEach(cb => cb(data));
    });

    this.connection.on('PurchaseRouted', (data) => {
      console.log('[SignalR] PurchaseRouted:', data);
      this.callbacks.purchaseRouted.forEach(cb => cb(data));
    });

    this.connection.on('SecretRevealed', (data) => {
      console.log('[SignalR] SecretRevealed:', data);
      this.callbacks.secretRevealed.forEach(cb => cb(data));
    });

    this.connection.on('ChallengeDetected', (data) => {
      console.log('[SignalR] ChallengeDetected:', data);
      this.callbacks.challengeDetected.forEach(cb => cb(data));
    });

    this.connection.on('ChannelFinalized', (data) => {
      console.log('[SignalR] ChannelFinalized:', data);
      this.callbacks.channelFinalized.forEach(cb => cb(data));
    });

    this.connection.onreconnected(() => {
      console.log('[SignalR] Reconnected, re-subscribing...');
      if (this.walletAddress) {
        this.connection.invoke('SubscribeToWallet', this.walletAddress).catch(err =>
          console.warn('[SignalR] Re-subscribe failed:', err)
        );
      }
    });

    try {
      await this.connection.start();
      console.log('[SignalR] Connected');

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
   * Disconnect from the hub
   */
  async disconnect() {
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
      console.log('[SignalR] Disconnected');
    }
  }

  /**
   * Send a state proposal to the hub for countersigning
   * @param {string} channelId
   * @param {string} signedStateJson - JSON string of the signed state
   */
  async proposeState(channelId, signedStateJson) {
    if (!this.connection) throw new Error('Not connected to SignalR');
    await this.connection.invoke('ProposeState', channelId, signedStateJson);
  }

  /**
   * Register callback for StateCountersigned events. Returns unsubscribe function.
   */
  onStateCountersigned(callback) {
    this.callbacks.stateCountersigned.push(callback);
    return () => {
      this.callbacks.stateCountersigned = this.callbacks.stateCountersigned.filter(cb => cb !== callback);
    };
  }

  /**
   * Register callback for PurchaseRouted events. Returns unsubscribe function.
   */
  onPurchaseRouted(callback) {
    this.callbacks.purchaseRouted.push(callback);
    return () => {
      this.callbacks.purchaseRouted = this.callbacks.purchaseRouted.filter(cb => cb !== callback);
    };
  }

  /**
   * Register callback for SecretRevealed events. Returns unsubscribe function.
   */
  onSecretRevealed(callback) {
    this.callbacks.secretRevealed.push(callback);
    return () => {
      this.callbacks.secretRevealed = this.callbacks.secretRevealed.filter(cb => cb !== callback);
    };
  }

  /**
   * Register callback for ChallengeDetected events. Returns unsubscribe function.
   */
  onChallengeDetected(callback) {
    this.callbacks.challengeDetected.push(callback);
    return () => {
      this.callbacks.challengeDetected = this.callbacks.challengeDetected.filter(cb => cb !== callback);
    };
  }

  /**
   * Register callback for ChannelFinalized events. Returns unsubscribe function.
   */
  onChannelFinalized(callback) {
    this.callbacks.channelFinalized.push(callback);
    return () => {
      this.callbacks.channelFinalized = this.callbacks.channelFinalized.filter(cb => cb !== callback);
    };
  }

  /**
   * Check if currently connected
   */
  isConnected() {
    return this.connection?.state === signalR.HubConnectionState.Connected;
  }
}

// Export singleton instance
export default new SignalRService();
