/**
 * WebTorrent Seeding Service
 * Handles tracker connections, WebRTC peer management, and file chunk serving.
 *
 * Payment layer uses either:
 *   NEW: ChannelManager (EIP-712, ForceMove shared adjudicator)
 *   OLD: StateChannelEngine + ProtocolHandler (legacy, fallback)
 */

import { Buffer } from 'buffer';
import { Alert, Linking } from 'react-native';
import { ethers } from 'ethers';
import { mediaDevices, RTCPeerConnection, RTCSessionDescription, RTCIceCandidate } from 'react-native-webrtc';
import Protocol from 'bittorrent-protocol';
import {
  ProtocolHandler,
  deserializeMessage,
  serializeMessage,
  MessageType,
} from './StateChannelProtocol';
import stateChannelEngine, {
  StateChannelEngine,
} from './StateChannelEngine';
import type {
  Channel,
  ChannelState,
  ChunkData,
} from './StateChannelEngine';
import chainWatcher, { ChainWatcher } from './ChainWatcher';
import ephemeralKeyManager from './EphemeralKeyManager';
import { walletConnectService } from '../wallet/walletConnectServiceInstance';
import {
  ChannelManager,
  initChannelManager,
  ChainAdapter,
} from './channel/index';

interface TorrentFile {
  buffer: Buffer;
  name: string;
  size: number;
  pieceLength: number;
  pieces: Buffer; // Concatenated SHA1 hashes
  infoHash: string;
}

interface PeerConnection {
  id: string;
  pc: RTCPeerConnection;
  wire: any; // BitTorrent wire protocol
  channel: any; // WebRTC data channel
}

interface TrackerConnection {
  url: string;
  ws: WebSocket;
  reconnectAttempts: number;
  reconnectTimer: any;
  announceTimer: any;
}

/**
 * Configuration for the state channel engine integration.
 * Passed to configureEngine() before or after seeding starts.
 */
export interface EngineConfig {
  channel: Channel;
  role: 'buyer' | 'seller';
}

/** @deprecated Use EngineConfig instead. Kept for backward compatibility during migration. */
export interface PaymentConfig {
  channelId: string;
  chunkPrice: string;
  totalChunks: number;
  sellerAddress: string;
}

export class WebTorrentSeeder {
  private torrentFile: TorrentFile | null = null;
  private peers: Map<string, PeerConnection> = new Map();
  private trackers: Map<string, TrackerConnection> = new Map();
  private peerId: Buffer;
  private isSeeding: boolean = false;
  private readonly MAX_RECONNECT_ATTEMPTS = 5;
  private readonly ANNOUNCE_INTERVAL = 15000; // 15 seconds
  private lastReactiveOfferTime: number = 0;
  private readonly REACTIVE_OFFER_DELAY = 10000; // 10 seconds between reactive offers

  // State channel engine properties (ForceMove protocol)
  private engine: StateChannelEngine = stateChannelEngine;
  private protocolHandler: ProtocolHandler | null = null;
  private watcher: ChainWatcher = chainWatcher;
  private isPaymentActive: boolean = false; // true once first PAYMENT_ACK processed
  public cooperativeCloseCompleted: boolean = false;
  public cooperativeCloseInProgress: boolean = false;
  private activeDataChannel: any = null; // reference to the active WebRTC data channel
  private _pieceQueue: Promise<void> = Promise.resolve(); // serialize piece + chunk_delivery sends

  // New ChannelManager integration (EIP-712 ForceMove)
  private _channelManager: ChannelManager | null = null;
  private _chainAdapter: ChainAdapter | null = null;
  private _useNewProtocol: boolean = false;
  // Cached accept_channel to resend after background/reconnect
  private _pendingAccept: {
    channelId: string;
    sellerSetup: any;
    buyerSignedState: any;
    ephemeralAddress: string | null;
  } | null = null;
  /** @deprecated Backward-compat shim. Use engine.getChannelId() / engine.getCurrentState(). */
  public paymentConfig: PaymentConfig | null = null;
  public currentState: ChannelState | null = null;

  constructor() {
    // Generate a random peer ID (20 bytes)
    const crypto = require('crypto-browserify');
    this.peerId = Buffer.from('-RN0001-' + crypto.randomBytes(12).toString('hex').substring(0, 12));
    console.log('📡 WebTorrent Seeder initialized with peer ID:', this.peerId.toString('hex'));
  }

  /**
   * Configure the new ForceMove ChannelManager for seller-side payments.
   * Call this once the WalletConnect signer is available.
   *
   * When configured, the seeder uses EIP-712 signing (new DataTransferAdjudicator)
   * instead of the legacy StateChannelEngine.
   */
  async configureForceMove(signer: any, provider: any, wcProvider?: any): Promise<void> {
    // Always reinitialize with the fresh signer — the WalletConnect session
    // may have refreshed since the last call, making the old signer stale
    // (causes "unknown account #0" if we reuse a disconnected signer).
    const instance = await initChannelManager(signer, provider);
    this._channelManager = instance.manager;
    this._chainAdapter = instance.chainAdapter;
    this._useNewProtocol = true;
    console.log('[ForceMove] ChannelManager configured for seller');
  }

  /**
   * Start seeding a torrent file
   */
  async startSeeding(file: TorrentFile): Promise<void> {
    console.log('🌱 Starting to seed:', file.name);
    this.torrentFile = file;
    this.isSeeding = true;
    this.isPaymentActive = false; // Reset from any previous transfer
    this.paymentConfig = null;
    this.currentState = null;
    this.cooperativeCloseCompleted = false;
    this.cooperativeCloseInProgress = false;
    this.activeDataChannel = null;
    this._pieceQueue = Promise.resolve();
    this.lastReactiveOfferTime = 0; // Reset to allow immediate reactive offer

    // Clean up previous protocol handler
    if (this.protocolHandler) {
      this.protocolHandler.stopListening();
      this.protocolHandler.removeAllListeners();
      this.protocolHandler = null;
    }

    // Connect to trackers
    await this.connectToTrackers();
  }

  /**
   * Stop seeding
   */
  stopSeeding(): void {
    console.log('🛑 Stopping seeding');
    this.isSeeding = false;
    this._pendingAccept = null;

    // Clean up protocol handler
    if (this.protocolHandler) {
      this.protocolHandler.stopListening();
      this.protocolHandler.removeAllListeners();
      this.protocolHandler = null;
    }

    // Stop chain watcher for this channel
    const channelId = this.engine.getChannelId();
    if (channelId) {
      this.watcher.unwatchChannel(channelId);
    }

    // Close all peer connections
    this.peers.forEach((peer) => {
      peer.channel?.close();
      peer.pc?.close();
    });
    this.peers.clear();

    // Close tracker connections and clear timers
    this.trackers.forEach((tracker) => {
      if (tracker.reconnectTimer) {
        clearTimeout(tracker.reconnectTimer);
      }
      if (tracker.announceTimer) {
        clearInterval(tracker.announceTimer);
      }
      if (tracker.ws && tracker.ws.readyState === WebSocket.OPEN) {
        tracker.ws.close();
      }
    });
    this.trackers.clear();

    this.torrentFile = null;
    this.paymentConfig = null;
    this.currentState = null;
    this.isPaymentActive = false;
  }

  /**
   * Connect to WebSocket trackers and announce the torrent
   */
  private async connectToTrackers(): Promise<void> {
    if (!this.torrentFile) return;

    const trackerUrls = [
      'wss://tracker.openwebtorrent.com',
    ];

    console.log('📡 Connecting to trackers:', trackerUrls);

    for (const trackerUrl of trackerUrls) {
      this.connectToTracker(trackerUrl, 0);
    }
  }

  /**
   * Connect to a single tracker with retry logic
   */
  private connectToTracker(trackerUrl: string, attemptNumber: number): void {
    if (!this.isSeeding || !this.torrentFile) return;

    if (attemptNumber >= this.MAX_RECONNECT_ATTEMPTS) {
      console.log(`❌ Max reconnect attempts reached for ${trackerUrl}`);
      return;
    }

    try {
      console.log(`📡 Connecting to ${trackerUrl} (attempt ${attemptNumber + 1}/${this.MAX_RECONNECT_ATTEMPTS})`);

      const ws = new WebSocket(trackerUrl);

      const tracker: TrackerConnection = {
        url: trackerUrl,
        ws: ws,
        reconnectAttempts: attemptNumber,
        reconnectTimer: null,
        announceTimer: null,
      };

      ws.onopen = () => {
        console.log('✅ Connected to tracker:', trackerUrl);
        console.log('🔍 WebSocket ready state:', ws.readyState);
        console.log('🔍 WebSocket protocol:', ws.protocol);
        console.log('🔍 WebSocket extensions:', ws.extensions);
        tracker.reconnectAttempts = 0; // Reset on successful connection

        // Send initial announce WITH offer to populate tracker's offer pool
        console.log('🎯 Sending initial announce with offer...');
        this.announceToTracker(tracker, true);

        // Set up periodic re-announce to keep connection alive
        tracker.announceTimer = setInterval(() => {
          if (this.isSeeding && ws.readyState === WebSocket.OPEN) {
            console.log('🔄 Re-announcing to tracker:', trackerUrl);

            // Once payment is active (PAYMENT_ACK received), stop creating new offers
            // to avoid multiple competing connections
            if (this.isPaymentActive) {
              console.log('💰 Payment active — re-announcing without offer (keep-alive only)');
              this.announceToTracker(tracker, false);
              return;
            }

            const connectedPeersCount = this.getConnectedPeersCount();
            const hasPending = this.hasPendingPeerConnections();

            // Only clean up stale peers when there are NO active connections
            if (connectedPeersCount === 0 && !hasPending) {
              this.cleanupStalePeers();
            }

            // Create new offer if no active or pending connections
            const shouldIncludeOffer = connectedPeersCount === 0 && !hasPending;

            if (shouldIncludeOffer) {
              console.log('📢 Re-announcing with fresh offer (no active or pending connections)');
            } else if (connectedPeersCount > 0) {
              console.log('ℹ️ Re-announcing without offer (' + connectedPeersCount + ' active peer(s))');
            } else {
              console.log('⏳ Re-announcing without offer (pending peer connections waiting)');
            }

            this.announceToTracker(tracker, shouldIncludeOffer);
          }
        }, this.ANNOUNCE_INTERVAL);
      };

      ws.onmessage = (event) => {
        console.log('📥 RAW WebSocket message received:', typeof event.data);
        console.log('📥 Message length:', event.data?.length);
        console.log('📥 Message content:', event.data);
        this.handleTrackerMessage(tracker, event.data);
      };

      ws.onerror = (error: any) => {
        console.error('❌ Tracker WebSocket error:', trackerUrl);
        console.error('Error details:', JSON.stringify({
          message: error.message,
          type: error.type,
          isTrusted: error.isTrusted,
          target: error.target?.url,
          readyState: ws.readyState,
        }));
        console.error('WebSocket readyState:', ws.readyState,
          '(0=CONNECTING, 1=OPEN, 2=CLOSING, 3=CLOSED)');
      };

      ws.onclose = (event: any) => {
        console.log('🔌 Tracker disconnected:', trackerUrl);
        console.log('Close details:', JSON.stringify({
          code: event.code,
          reason: event.reason,
          wasClean: event.wasClean,
        }));

        // Clear timers
        if (tracker.announceTimer) {
          clearInterval(tracker.announceTimer);
          tracker.announceTimer = null;
        }

        // Remove from map
        this.trackers.delete(trackerUrl);

        // Try to reconnect with exponential backoff
        if (this.isSeeding) {
          const backoffDelay = Math.min(1000 * Math.pow(2, attemptNumber), 30000); // Max 30 seconds
          console.log(`🔄 Will reconnect to ${trackerUrl} in ${backoffDelay}ms`);

          tracker.reconnectTimer = setTimeout(() => {
            this.connectToTracker(trackerUrl, attemptNumber + 1);
          }, backoffDelay);
        }
      };

      this.trackers.set(trackerUrl, tracker);
    } catch (error) {
      console.error('❌ Failed to create WebSocket for tracker:', trackerUrl, error);
    }
  }

  /**
   * Announce torrent to tracker
   */
  private async announceToTracker(tracker: TrackerConnection, includeOffer: boolean = false): Promise<void> {
    if (!this.torrentFile) return;

    const ws = tracker.ws;
    if (ws.readyState !== WebSocket.OPEN) {
      console.warn('⚠️ WebSocket not open, cannot announce to', tracker.url);
      return;
    }

    // WebTorrent announce format
    const announceMessage: any = {
      action: 'announce',
      info_hash: this.torrentFile.infoHash,
      peer_id: this.peerId.toString('hex'),
      offers: [], // Will be filled if includeOffer is true
      numwant: 50, // Number of peers we want to receive
      left: 0, // We have the complete file (seeder)
      downloaded: this.torrentFile.size, // We have everything
      uploaded: 0, // Track uploads (could be updated later)
    };

    // If we should include an offer, create it BEFORE sending announce
    if (includeOffer) {
      console.log('🔗 Creating offer before announce...');
      const offer = await this.createOfferForPeers();
      if (offer) {
        announceMessage.offers = [offer];
        console.log('✅ Offer created and added to announce message');
      } else {
        console.warn('⚠️ Failed to create offer, sending announce without offers');
      }
    }

    const messageString = JSON.stringify(announceMessage);

    console.log('📢 Announcing to tracker:', tracker.url, includeOffer ? '(with offer)' : '');
    console.log('📤 RAW message being sent:');
    console.log('📤 Message type:', typeof messageString);
    console.log('📤 Message length:', messageString.length);
    console.log('📤 Message content:', messageString);
    console.log('📤 WebSocket state before send:', ws.readyState, '(1=OPEN)');

    try {
      ws.send(messageString);
      console.log('✅ Announce sent successfully to', tracker.url);
      console.log('📤 WebSocket state after send:', ws.readyState);
    } catch (error) {
      console.error('❌ Failed to send announce to', tracker.url, error);
      console.error('❌ WebSocket state on error:', ws.readyState);
    }
  }

  /**
   * Force immediate re-announce (for manual refresh)
   */
  forceAnnounce(): void {
    console.log('🔄 Force re-announce requested');
    this.trackers.forEach((tracker) => {
      if (tracker.ws.readyState === WebSocket.OPEN) {
        this.announceToTracker(tracker, true); // Include offer attempt
      }
    });
  }

  /**
   * Handle messages from tracker
   */
  private handleTrackerMessage(tracker: TrackerConnection, data: any): void {
    const timestamp = new Date().toISOString();
    console.log('⏰ Timestamp:', timestamp);

    try {
      const message = JSON.parse(data);
      console.log('📨 Tracker message from', tracker.url + ':');
      console.log('📨 Message type:', message.action);
      console.log('📨 Parsed message:', JSON.stringify(message, null, 2));

      // Handle different message types
      if (message['failure reason']) {
        console.error('❌ Tracker failure:', message['failure reason']);
        return;
      }

      // Check if message is for our torrent (convert binary info_hash to hex)
      if (message.info_hash) {
        let trackerHash = message.info_hash;

        // Tracker sends info_hash as 20 raw bytes, convert to 40-char hex string
        if (typeof trackerHash === 'string' && trackerHash.length === 20) {
          trackerHash = Buffer.from(trackerHash, 'binary').toString('hex');
          console.log('🔍 Converted binary info_hash to hex:', trackerHash);
        }

        console.log('🔍 Comparing - Tracker:', trackerHash, 'vs Our:', this.torrentFile?.infoHash);

        if (trackerHash !== this.torrentFile?.infoHash) {
          console.log('ℹ️ Message for different torrent, ignoring');
          return; // Not for our torrent
        }
      }

      // Handle announce response
      if (message.complete !== undefined || message.incomplete !== undefined) {
        console.log('✅ Announce response - Seeders:', message.complete, 'Leechers:', message.incomplete);

        // If there are leechers waiting, send offer (but not if payment is already active)
        if (message.incomplete > 0 && !this.isPaymentActive) {
          const connectedPeers = this.getConnectedPeersCount();
          const timeSinceLastReactiveOffer = Date.now() - this.lastReactiveOfferTime;

          // Send immediately if no connected peers, otherwise respect delay
          if (connectedPeers === 0 || timeSinceLastReactiveOffer > this.REACTIVE_OFFER_DELAY) {
            console.log('👥 Found', message.incomplete, 'leechers waiting. Sending offer (last sent', Math.round(timeSinceLastReactiveOffer / 1000), 's ago)...');
            this.announceToTracker(tracker, true);
            this.lastReactiveOfferTime = Date.now();
          } else {
            const waitTime = Math.round((this.REACTIVE_OFFER_DELAY - timeSinceLastReactiveOffer) / 1000);
            console.log('ℹ️ Leechers waiting:', message.incomplete, '- will send next offer in', waitTime, 'seconds');
          }
        } else {
          console.log('ℹ️ No leechers detected yet. Waiting for peers to request this torrent...');
        }
      }

      if (message.offer) {
        // A peer wants to connect to us (peer sent offer first)
        console.log('🤝🤝🤝 RECEIVED OFFER FROM PEER!', message.peer_id);
        console.log('📥 Offer details:', message.offer);
        this.handlePeerOffer(tracker, message);
      } else if (message.answer) {
        // Response to our offer (we sent offer first)
        console.log('🤝🤝🤝 RECEIVED ANSWER FROM PEER!', message.offer_id);
        console.log('📥 Answer details:', message.answer);
        this.handlePeerAnswer(tracker, message);
      }
    } catch (error) {
      console.error('❌ Failed to parse tracker message:', error);
      console.error('Raw data:', data);
    }
  }

  /**
   * Create a WebRTC offer to send to waiting peers through tracker
   * Returns the offer object to be included in an announce message
   */
  private async createOfferForPeers(): Promise<any | null> {
    if (!this.torrentFile) return null;

    try {
      console.log('🔗 Creating WebRTC offer for peers...');

      // Create RTCPeerConnection
        const pc = new RTCPeerConnection({
            iceServers: [
                {urls: 'stun:stun.l.google.com:19302'},
                {urls: 'stun:global.stun.twilio.com:3478'},
                {
                    urls: 'turn:openrelay.metered.ca:80',
                    username: 'openrelayproject',
                    credential: 'openrelayproject',
                },
                {
                    urls: 'turn:openrelay.metered.ca:443',
                    username: 'openrelayproject',
                    credential: 'openrelayproject',
                },
            ],
      });

      const peerId = 'peer-' + Date.now();

      // Create data channel (as initiator)
      const channel = pc.createDataChannel('data', {
        ordered: true,
        maxRetransmits: 3,
      });

      // Set up BitTorrent wire protocol
      const wire = new Protocol();

      channel.addEventListener('open', () => {
        console.log('✅✅✅ DATA CHANNEL OPENED - PEER CONNECTED! (we initiated)');
        console.log('🎉 P2P connection established! Ready to transfer data.');
        this.setupWireProtocol(wire, channel, peerId);
      });

      channel.addEventListener('close', async () => {
        console.log('🔌 Data channel closed (we initiated)');
        this.peers.delete(peerId);

        // Auto-challenge via ForceMove if transfer was in progress and not finalized
        // Skip if cooperative close was completed or is in progress
        await this._handleDataChannelDisconnect();
      });

      channel.addEventListener('error', (error) => {
        console.error('❌ Data channel error:', error);
      });

      // Wait for ICE gathering to COMPLETE so all candidates are in the SDP
      const waitForIceGathering = new Promise<void>((resolve) => {
        let candidateCount = 0;

        (pc as any).onicecandidate = (event: any) => {
          if (event.candidate) {
            candidateCount++;
            console.log('🧊 ICE candidate generated:', event.candidate.candidate);
          } else {
            console.log('✅ ICE gathering complete -', candidateCount, 'candidates collected');
            resolve();
          }
        };

        // Timeout after 10 seconds if gathering never completes
        setTimeout(() => {
          console.warn('⚠️ ICE gathering timeout (10s), proceeding with', candidateCount, 'candidates');
          resolve();
        }, 10000);
      });

      // Create offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      console.log('📤 Offer created, waiting for ICE gathering to complete...');

      // Wait for ICE gathering to complete
      await waitForIceGathering;

      // Handle connection state changes
      (pc as any).onconnectionstatechange = () => {
        console.log('🔄 Connection state:', pc.connectionState);
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          console.log('⚠️ Removing failed peer connection:', peerId);
          this.peers.delete(peerId);
        }
      };

      (pc as any).onicecandidateerror = (event: any) => {
        console.error('❌ ICE candidate error:', event);
      };

      // Store peer connection
      this.peers.set(peerId, { id: peerId, pc, wire, channel });
      console.log('✅ Peer connection stored');
      console.log('📤 Offer ready - all ICE candidates are now in the SDP');

      // Log SDP for debugging
      const candidateLines = (pc.localDescription.sdp.match(/a=candidate:/g) || []).length;
      console.log('📊 SDP contains', candidateLines, 'ICE candidate lines');

      // Return offer object to be included in caller's announce message
      return {
        offer: {
          type: pc.localDescription.type,
          sdp: pc.localDescription.sdp,
        },
        offer_id: peerId,
      };

    } catch (error) {
      console.error('❌ Failed to create offer:', error);
      return null;
    }
  }

  /**
   * Handle incoming peer offer (peer wants to download from us)
   */
  private async handlePeerOffer(tracker: TrackerConnection, message: any): Promise<void> {
    if (!this.torrentFile) return;

    const peerId = message.peer_id || message.peer?.id;
    if (!peerId) {
      console.error('❌ No peer ID in offer');
      return;
    }

    console.log('🔗 Creating answer for peer:', peerId);

    try {
      // Create RTCPeerConnection
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:global.stun.twilio.com:3478' },
          {
            urls: 'turn:openrelay.metered.ca:80',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
          {
            urls: 'turn:openrelay.metered.ca:443',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
        ],
      });

      // Set up BitTorrent wire protocol (will be wired when remote data channel arrives)
      const wire = new Protocol();
      let channel: any = null;

      // Receive the data channel the offerer (webapp) already created — do NOT create our own
      (pc as any).ondatachannel = (event: any) => {
        channel = event.channel;
        console.log('✅✅✅ DATA CHANNEL RECEIVED FROM PEER!', peerId);
        console.log('🎉 P2P connection established! Ready to transfer data.');
        console.log('📡 Channel label:', channel.label, 'State:', channel.readyState);

        channel.addEventListener('close', async () => {
          console.log('🔌 Data channel closed for peer:', peerId);
          this.peers.delete(peerId);

          // Auto-challenge via ForceMove if transfer was in progress and not finalized
          await this._handleDataChannelDisconnect();
        });

        channel.addEventListener('error', (error: any) => {
          console.error('❌ Data channel error:', error);
        });

        // Update stored peer with actual channel
        const peer = this.peers.get(peerId);
        if (peer) peer.channel = channel;

        // Channel may already be open or open shortly
        if (channel.readyState === 'open') {
          this.setupWireProtocol(wire, channel, peerId);
        } else {
          channel.addEventListener('open', () => {
            this.setupWireProtocol(wire, channel, peerId);
          });
        }
      };

      // Handle ICE candidates (set before remote description)
      (pc as any).onicecandidate = (event: any) => {
        if (event.candidate) {
          console.log('🧊 ICE candidate generated (answering)');
        }
      };

      // Handle connection state changes
      (pc as any).onconnectionstatechange = () => {
        console.log('🔄 Connection state (answering):', pc.connectionState);
      };

      (pc as any).onicecandidateerror = (event: any) => {
        console.error('❌ ICE candidate error (answering):', event);
      };

      // Store peer connection
      this.peers.set(peerId, { id: peerId, pc, wire, channel });

      // Set remote description from offer
      await pc.setRemoteDescription(new RTCSessionDescription(message.offer));

      // Create answer
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      // Wait for ICE gathering to complete so all candidates are in the SDP
      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === 'complete') {
          resolve();
        } else {
          const timeout = setTimeout(() => {
            console.warn('⚠️ ICE gathering timeout (answering), proceeding');
            resolve();
          }, 5000);
          (pc as any).onicegatheringstatechange = () => {
            if (pc.iceGatheringState === 'complete') {
              clearTimeout(timeout);
              resolve();
            }
          };
        }
      });

      // Send answer back through tracker
      const answerMessage = {
        action: 'announce',
        info_hash: this.torrentFile.infoHash,
        peer_id: this.peerId.toString('hex'),
        to_peer_id: peerId,
        offer_id: message.offer_id,
        answer: {
          type: pc.localDescription.type,
          sdp: pc.localDescription.sdp,
        },
        numwant: 1,
        left: 0,
        downloaded: this.torrentFile.size,
        uploaded: 0,
      };

      console.log('📤 Sending answer to tracker for peer:', peerId);
      tracker.ws.send(JSON.stringify(answerMessage));
    } catch (error) {
      console.error('❌ Failed to handle peer offer:', error);
    }
  }

  /**
   * Handle peer answer (response to our offer)
   */
  private async handlePeerAnswer(tracker: TrackerConnection, message: any): Promise<void> {
    try {
      const offerId = message.offer_id;
      const peer = this.peers.get(offerId);

      if (!peer) {
        console.warn('⚠️ Received answer for unknown peer:', offerId);
        return;
      }

      console.log('✅ Processing answer from peer');

      // Set remote description
      const answer = new RTCSessionDescription(message.answer);
      await peer.pc.setRemoteDescription(answer);

      console.log('✅ Remote description set, WebRTC connection should establish soon');
    } catch (error) {
      console.error('❌ Failed to handle peer answer:', error);
    }
  }

  /**
   * Send a cached accept_channel on the current data channel.
   * Called after signing completes (data channel may have died during MetaMask)
   * or when a new data channel opens after reconnection.
   */
  /**
   * Wait for the data channel to be open, polling every 200ms up to the timeout.
   * Returns true if the channel is open, false if timed out.
   */
  private _waitForDataChannel(timeoutMs: number = 15000): Promise<boolean> {
    return new Promise(resolve => {
      if (this.activeDataChannel?.readyState === 'open') {
        return resolve(true);
      }
      const start = Date.now();
      const interval = setInterval(() => {
        if (this.activeDataChannel?.readyState === 'open') {
          clearInterval(interval);
          resolve(true);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(interval);
          resolve(false);
        }
      }, 200);
    });
  }

  private _sendPendingAccept(): void {
    if (!this._pendingAccept) return;
    const { channelId, sellerSetup, ephemeralAddress } = this._pendingAccept;
    const msg = {
      channelId,
      type: MessageType.ACCEPT_CHANNEL as string,
      payload: { signedState: sellerSetup, ephemeralAddress },
      timestamp: Date.now(),
    };
    if (this.activeDataChannel?.readyState === 'open') {
      this.activeDataChannel.send(JSON.stringify(msg, (_: string, v: unknown) => typeof v === 'bigint' ? v.toString() : v));
      console.log('[ForceMove] accept_channel sent on data channel');
      this._pendingAccept = null; // clear after successful send
    } else {
      console.log('[ForceMove] Data channel not open, accept_channel cached for reconnect');
    }
  }

  /**
   * Set up BitTorrent wire protocol for a peer
   */
  private setupWireProtocol(wire: any, channel: any, peerId: string): void {
    if (!this.torrentFile) return;

    console.log('⚙️ Setting up wire protocol for peer:', peerId);
    this.activeDataChannel = channel;

    // If we signed accept_channel while in MetaMask background, send it now
    if (this._pendingAccept) {
      console.log('[ForceMove] New data channel opened — flushing cached accept_channel');
      // Small delay to let the buyer's protocol handler initialize
      setTimeout(() => this._sendPendingAccept(), 500);
    }

    // Set up the ForceMove protocol handler on this data channel
    this._setupProtocolHandler(channel);

    const file = this.torrentFile;
    const numPieces = Math.ceil(file.size / file.pieceLength);

    // Listen to wire's 'data' event for outgoing encoded BitTorrent messages
    wire.on('data', (data: Buffer) => {
      try {
        if (channel.readyState === 'open') {
          // Send as ArrayBuffer for better compatibility
          const arrayBuffer = data.buffer.slice(
            data.byteOffset,
            data.byteOffset + data.byteLength
          );
          console.log('📤 Sending', data.length, 'bytes to peer');
          channel.send(arrayBuffer);
        } else {
          console.warn('⚠️ Data channel not open, cannot send');
        }
      } catch (error) {
        console.error('❌ Error sending data to channel:', error);
      }
    });

    // Handle incoming data from channel - feed to wire's parser
    channel.addEventListener('message', (event: any) => {
      try {
        let data = event.data;

        // Reduced diagnostic logging
        const isAB = data instanceof ArrayBuffer;
        const isBuf = Buffer.isBuffer(data);
        const len = data?.length || data?.byteLength || 0;
        const firstByte = (isAB || isBuf) ? (isBuf ? data[0] : new Uint8Array(data)[0]) : (typeof data === 'string' ? data.charCodeAt(0) : -1);
        // Only log state channel messages and piece requests, not every binary chunk
        if (firstByte === 0x7b || typeof data === 'string') {
          console.log(`[WTS-MSG] type=${typeof data} len=${len} first=0x${firstByte?.toString(16)} paymentCfg=${!!this.paymentConfig}`);
        }

        // Check for JSON state channel protocol message first.
        // The ProtocolHandler handles CHUNK_DELIVERY, PAYMENT_ACK, PROPOSE_CONCLUDE, etc.
        // In React Native WebRTC, string messages may arrive as ArrayBuffer,
        // so also try decoding ArrayBuffers that look like JSON.
        if (typeof data === 'string') {
          const protoMsg = deserializeMessage(data);
          if (protoMsg) {
            console.log('[StateChannel] Protocol message (string):', protoMsg.type);
            // Forward to ProtocolHandler explicitly (RN WebRTC may not support multiple addEventListener).
            if (this.protocolHandler) {
              this.protocolHandler.handleMessage(data);
            }
            return;
          }
        } else if (data instanceof ArrayBuffer || Buffer.isBuffer(data)) {
          const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
          // Quick check: if it starts with '{' it's likely JSON, not BitTorrent
          if (buf.length > 0 && buf[0] === 0x7b) {
            const str = buf.toString('utf8');
            const protoMsg = deserializeMessage(str);
            if (protoMsg) {
              console.log('[StateChannel] Protocol message (binary->JSON):', protoMsg.type);
              if (this.protocolHandler) {
                this.protocolHandler.handleMessage(str);
              }
              return;
            }
          }
        }

        let buffer: Buffer;

        if (typeof data === 'string') {
          // String data - convert to Buffer
          buffer = Buffer.from(data, 'binary');
        } else if (data instanceof ArrayBuffer) {
          // ArrayBuffer - convert to Buffer
          buffer = Buffer.from(data);
        } else if (Buffer.isBuffer(data)) {
          // Already a Buffer
          buffer = data;
        } else {
          console.warn('⚠️ Unknown data type:', typeof data);
          return;
        }

        console.log('📩 Received', buffer.length, 'bytes from peer');

        // Feed data to wire protocol's parser
        wire.write(buffer);
      } catch (error) {
        console.error('❌ Error handling channel message:', error);
      }
    });

    // Handle handshake
    wire.on('handshake', (infoHash: Buffer, remotePeerId: Buffer) => {
      console.log('🤝 Handshake received from peer:', remotePeerId.toString('hex'));

      // Send bitfield (we have all pieces)
      const bitfield = Buffer.alloc(Math.ceil(numPieces / 8));
      for (let i = 0; i < numPieces; i++) {
        const byteIndex = Math.floor(i / 8);
        const bitIndex = 7 - (i % 8);
        bitfield[byteIndex] |= (1 << bitIndex);
      }
      wire.bitfield(bitfield);
      console.log('📊 Sent bitfield with', numPieces, 'pieces');

      // We're always unchoked (ready to send)
      wire.unchoke();
      console.log('🔓 Unchoked peer');
    });

    // Handle piece requests — serialized via _pieceQueue to prevent concurrent
    // state channel mutations (sendNextChunk advances turnNum).
    wire.on('request', (index: number, offset: number, length: number) => {
      console.log(`📦 Peer requested piece ${index}, offset ${offset}, length ${length}`);

      this._pieceQueue = this._pieceQueue.then(async () => {
        // Gate: don't send data unless payment channel is funded
        if (this._channelManager && this._useNewProtocol) {
          const phase = this._channelManager.getPhase();
          if (phase !== 'TRANSFERRING' && phase !== 'CONCLUDING') {
            console.warn(`[ForceMove] Rejecting piece ${index} — channel not in TRANSFERRING phase (${phase})`);
            return;
          }
        }

        // Send a signed CHUNK_DELIVERY JSON message BEFORE the binary piece so the
        // buyer has the seller's signature cached when it processes the piece data.
        // This is needed for on-chain dispute (forceMove) if the buyer cancels.
        if (this.protocolHandler && this.torrentFile) {
          try {
            const file = this.torrentFile;
            const pieceStart = index * file.pieceLength;
            const pieceEnd = Math.min(pieceStart + file.pieceLength, file.size);
            const chunk = file.buffer.slice(pieceStart, pieceEnd);
            await this.sendChunkDelivery(index, new Uint8Array(chunk));
          } catch (err: any) {
            console.warn(`[StateChannel] Failed to send chunk_delivery for piece ${index}:`, err.message);
          }
        }
        this.sendPiece(wire, index, offset, length);
      });
    });

    // Handle interested/not interested
    wire.on('interested', () => {
      console.log('👀 Peer is interested');
      wire.unchoke();
    });

    wire.on('uninterested', () => {
      console.log('😐 Peer is not interested');
    });

    // Handle errors
    wire.on('error', (error: Error) => {
      console.error('❌ Wire protocol error:', error);
    });

    // Initialize handshake
    try {
      const infoHashBuffer = Buffer.from(file.infoHash, 'hex');
      wire.handshake(infoHashBuffer, this.peerId);
      console.log('🤝 Sent handshake to peer');
    } catch (error) {
      console.error('❌ Failed to send handshake:', error);
    }
  }

  /**
   * Send a piece to a peer
   */
  private sendPiece(wire: any, index: number, offset: number, length: number): void {
    if (!this.torrentFile) return;

    try {
      const file = this.torrentFile;
      const pieceStart = index * file.pieceLength;
      const pieceEnd = Math.min(pieceStart + file.pieceLength, file.size);
      const chunkStart = pieceStart + offset;
      const chunkEnd = Math.min(chunkStart + length, pieceEnd);

      if (chunkStart >= file.size) {
        console.error('❌ Invalid chunk request: start beyond file size');
        return;
      }

      const chunk = file.buffer.slice(chunkStart, chunkEnd);

      console.log(`📤📤📤 SENDING PIECE ${index}, offset ${offset}, length ${chunk.length}`);
      console.log('🚀 Uploading data to peer!');
      wire.piece(index, offset, chunk);
    } catch (error) {
      console.error('❌ Failed to send piece:', error);
    }
  }

  /**
   * Configure the StateChannelEngine for per-chunk payments.
   * Called before or after seeding starts, once the channel info is known.
   *
   * The engine handles all signing via EphemeralKeyManager (no session key derivation).
   */
  async configureEngine(config: EngineConfig): Promise<void> {
    const channelId = this.engine.initChannel(config.channel, config.role);

    // Create ephemeral key for instant signing (no MetaMask popups during transfer)
    try {
      const isValid = await ephemeralKeyManager.isValid(channelId);
      if (!isValid) {
        console.log('[StateChannel] Creating ephemeral key for channel:', channelId);
        await ephemeralKeyManager.createEphemeralKey(
          (message) => walletConnectService.signMessage(message),
          channelId,
        );
      }
    } catch (err: any) {
      console.warn('[StateChannel] Ephemeral key creation failed (will use wallet signing):', err.message);
    }

    // Backward-compat shim for code that reads paymentConfig
    this.paymentConfig = {
      channelId,
      chunkPrice: this.engine.getChunkPrice().toString(),
      totalChunks: config.channel.totalChunks,
      sellerAddress: config.channel.seller,
    };

    console.log('[StateChannel] Engine configured:', {
      channelId,
      role: config.role,
      totalChunks: config.channel.totalChunks,
      totalPrice: config.channel.totalPrice,
    });
  }

  /**
   * @deprecated Use configureEngine() instead. Kept for backward compatibility.
   */
  async configurePayments(config: PaymentConfig, _initialState: any, _preSignedWalletSig?: string): Promise<void> {
    console.warn('[StateChannel] configurePayments() is deprecated. Use configureEngine() instead.');
    this.paymentConfig = config;
  }

  /**
   * Set up the ProtocolHandler on the active data channel.
   * Wires up event listeners for the ForceMove state channel protocol:
   *   - channelProposed / channelAccepted / fundingConfirmed (setup phase)
   *   - chunkDelivered / paymentAcked (game phase)
   *   - concludeProposed / concludeAccepted (close phase)
   *
   * Called from setupWireProtocol once the data channel is open.
   */
  private _setupProtocolHandler(channel: any): void {
    // Clean up previous handler if any
    if (this.protocolHandler) {
      this.protocolHandler.stopListening();
      this.protocolHandler.removeAllListeners();
    }

    this.protocolHandler = new ProtocolHandler(this.engine, channel);

    // --- Seller-side events ---

    // When buyer proposes a channel, auto-accept (seller side)
    this.protocolHandler.on('channelProposed', async ({ channel: ch, signedState }: any) => {
      console.log('[ForceMove] Channel proposed by buyer');
      try {
        if (!this._channelManager) {
          throw new Error('ChannelManager not configured — call configureForceMove first');
        }

        // Get seller's ephemeral key address
        const ephemeralAddress = this._channelManager.getLocalSignerAddress();

        // If we already signed for this channel (reconnect), resend
        if (this._pendingAccept) {
          const proposedChannelId = signedState?.state?.channelId;
          if (proposedChannelId && proposedChannelId === this._pendingAccept.channelId) {
            console.log('[ForceMove] Resending cached accept_channel after reconnect');
            this._sendPendingAccept();
            return;
          }
          this._pendingAccept = null;
        }

        // Sign SETUP turnNum 0 — opens MetaMask once via WalletConnect
        const openChannelPromise = this._channelManager.openChannel(ch, 'seller');
        await new Promise(resolve => setTimeout(resolve, 200));
        Linking.openURL('metamask://').catch(err =>
          console.warn('[ForceMove] Failed to open MetaMask:', err),
        );
        const { channelId, signedState: sellerSetup } = await openChannelPromise;
        console.log('[ForceMove] openChannel returned, channelId:', channelId);

        // Cache accept in case data channel dies during MetaMask
        this._pendingAccept = { channelId, sellerSetup, buyerSignedState: signedState, ephemeralAddress };

        // Wait for data channel
        const dcReady = await this._waitForDataChannel(15000);
        console.log('[ForceMove] Data channel ready:', dcReady);

        // Send accept_channel with ephemeral address
        this._sendPendingAccept();
        console.log('[ForceMove] Channel accepted');

        // Transition to TRANSFERRING
        this._channelManager.forceSetupAgreed();
        await this._channelManager.onFundingConfirmed();
        await this._channelManager.startTransferring();

        // Local signer already set by initChannelManager — no need to create here
        console.log('[ForceMove] Seller ready to serve pieces (TRANSFERRING)');
      } catch (err: any) {
        console.error('[ForceMove] Failed to accept channel:', err.message);
      }
    });

    // When funding is confirmed
    this.protocolHandler.on('fundingConfirmed', async ({ signedState }: any) => {
      if (this._channelManager && this._useNewProtocol) {
        // Process any remaining setup state from buyer
        try {
          await this._channelManager.onSetupStateReceived(signedState, 'seller');
        } catch { /* may already be complete */ }

        // Detect on-chain funding and start transferring
        await this._channelManager.onFundingConfirmed();
        await this._channelManager.startTransferring();
        console.log('[ForceMove] Funding confirmed, ready to transfer');
      }

      const channelId = this._channelManager?.getChannelId() || this.engine.getChannelId();
      console.log('[StateChannel] Funding confirmed for channel:', channelId);
      if (channelId && !this._useNewProtocol) {
        this.watcher.watchChannel(channelId);
        if (!this.watcher.isRunning()) {
          this.watcher.start().catch(err => {
            console.warn('[ChainWatcher] Failed to start:', err.message);
          });
        }
      }
    });

    // When a chunk is delivered (buyer side: auto-handled by ProtocolHandler)
    this.protocolHandler.on('chunkDelivered', ({ chunk, signedState }: any) => {
      console.log('[StateChannel] Chunk delivered, index:', chunk.index);
      this.isPaymentActive = true;
      this.currentState = signedState.state;

      // Cancel and restart the chunk delivery inactivity timer
      const channelId = this.engine.getChannelId();
      if (channelId) {
        this.watcher.cancelChunkDeliveryTimer(channelId);
        // Start a new timer for the next expected chunk
        this.watcher.startChunkDeliveryTimer(channelId);
      }
    });

    // When a payment ACK is received (seller side)
    this.protocolHandler.on('paymentAcked', async ({ signedState, valid }: any) => {
      console.log('[StateChannel] Payment ACK received, valid:', valid);
      this.isPaymentActive = true;
      this.currentState = signedState.state;

      if (this._channelManager && this._useNewProtocol) {
        // Validate buyer's ACK via ChannelManager
        try {
          await this._channelManager.onGameStateReceived(signedState);
        } catch (err: any) {
          console.warn('[ForceMove] Invalid payment ACK:', err.message);
        }

        // Check if transfer complete
        const latestState = this._channelManager.getLatestState()?.state;
        if (latestState && latestState.chunkIndex >= latestState.totalChunks) {
          console.log('[ForceMove] All chunks delivered. Proposing conclude...');
          try {
            await this.proposeCooperativeClose();
          } catch (err: any) {
            console.warn('[ForceMove] Auto-conclude failed:', err.message);
          }
        }
      } else {
        // Legacy flow
        const channelId = this.engine.getChannelId();
        if (channelId) {
          this.watcher.cancelPaymentAckTimer(channelId);
        }

        const channel = this.engine.getChannel();
        if (channel && signedState.state.chunkIndex >= channel.totalChunks) {
          console.log('[StateChannel] All chunks delivered. Proposing conclude...');
          try {
            await this.proposeCooperativeClose();
          } catch (err: any) {
            console.warn('[StateChannel] Auto-conclude failed:', err.message);
          }
        }
      }
    });

    // When counterparty proposes concluding
    this.protocolHandler.on('concludeProposed', async ({ signedState, reason }: any) => {
      console.log('[ForceMove] Conclude proposed by counterparty, reason:', reason);

      if (this.cooperativeCloseCompleted) {
        console.log('[ForceMove] Conclude already processed, ignoring duplicate');
        return;
      }
      this.cooperativeCloseCompleted = true;

      try {
        // Sign CONCLUDE with ephemeral key — instant, no MetaMask popup
        const result = await this._channelManager!.onConcludeReceived(signedState);

        // Send accept_conclude back to buyer
        const latestState = this._channelManager!.getLatestState();
        if (latestState && this.activeDataChannel?.readyState === 'open') {
          const channelId = this._channelManager!.getChannelId();
          const msg = {
            channelId,
            type: MessageType.ACCEPT_CONCLUDE as string,
            payload: { signedState: latestState },
            timestamp: Date.now(),
          };
          this.activeDataChannel.send(JSON.stringify(msg, (_, v) => typeof v === 'bigint' ? v.toString() : v));
        }

        console.log('[ForceMove] Conclude accepted (ephemeral signature), finalized:', result.finalized);

        // Poll for on-chain finalization and auto-withdraw seller funds
        const chId = this._channelManager!.getChannelId();
        console.log('[ForceMove] Withdraw check: finalized=', result.finalized, 'chainAdapter=', !!this._chainAdapter, 'chId=', chId);
        if (result.finalized && this._chainAdapter && chId) {
          console.log('[ForceMove] Starting finalize-and-withdraw polling for', chId);
          this._awaitFinalizeAndWithdraw(chId).catch((err: any) =>
            console.warn('[ForceMove] Auto-withdraw failed:', err.message),
          );
        } else {
          console.warn('[ForceMove] Skipping auto-withdraw: conditions not met');
        }
      } catch (err: any) {
        console.error('[ForceMove] Failed to accept conclude:', err.message);
      }
    });

    // When conclude is accepted (counterparty accepted our propose)
    this.protocolHandler.on('concludeAccepted', async ({ signedState }: any) => {
      console.log('[ForceMove] Conclude accepted by counterparty');
      if (this.cooperativeCloseCompleted) {
        console.log('[ForceMove] Conclude already completed, ignoring duplicate');
        return;
      }
      this.cooperativeCloseCompleted = true;

      // Poll for on-chain finalization and auto-withdraw seller funds
      const chId = this._channelManager?.getChannelId();
      if (this._chainAdapter && chId) {
        this._awaitFinalizeAndWithdraw(chId).catch((err: any) =>
          console.warn('[ForceMove] Auto-withdraw failed:', err.message),
        );
      }
    });

    // Protocol errors (suppress channelId mismatch from legacy handler — cosmetic)
    this.protocolHandler.on('protocolError', ({ type, error }: any) => {
      const msg = error?.toString?.() || '';
      if (msg.includes('channelId mismatch')) return; // legacy handler vs new ChannelManager
      console.error('[StateChannel] Protocol error in', type, ':', error);
    });

    // NOTE: We do NOT call startListening() here because the data channel's
    // message handler in setupWireProtocol() explicitly forwards protocol
    // messages via handleMessage(). Using both would cause duplicate processing.
    console.log('[StateChannel] ProtocolHandler set up (messages forwarded by wire handler)');
  }

  /**
   * Poll the chain until the channel is finalized, then withdraw seller funds.
   * Called fire-and-forget after the seller co-signs conclude.
   */
  private async _awaitFinalizeAndWithdraw(channelId: string): Promise<void> {
    console.log('[ForceMove] _awaitFinalizeAndWithdraw called for', channelId);
    if (!this._chainAdapter) {
      console.warn('[ForceMove] _awaitFinalizeAndWithdraw: no chainAdapter');
      return;
    }

    const maxAttempts = 30;  // ~60 seconds at 2s intervals
    const intervalMs = 2000;

    for (let i = 0; i < maxAttempts; i++) {
      console.log('[ForceMove] Polling attempt', i + 1, '/', maxAttempts);
      try {
        const channel = await this._chainAdapter!.getChannel(channelId);
        console.log('[ForceMove] Poll result: finalized=', channel.finalized);
        if (channel.finalized) {
          console.log('[ForceMove] Channel finalized on-chain, withdrawing seller funds...');
          // Ensure MetaMask is on Sepolia before the write operation
          if (walletConnectService.getChainId() !== '0xaa36a7') {
            await walletConnectService.switchNetwork('0xaa36a7');
          }
          const txHash = await this._chainAdapter!.withdraw(channelId);
          console.log('[ForceMove] Seller withdraw tx:', txHash);
          Alert.alert(
            'Payment Received',
            'Your funds have been withdrawn from the payment channel. Please check your MetaMask wallet to confirm the transaction.',
          );
          return;
        }
      } catch (pollErr: any) {
        console.warn('[ForceMove] Poll error:', pollErr.message);
      }
      await new Promise((r) => setTimeout(r, intervalMs));
    }

    console.warn('[ForceMove] Channel not finalized after polling — seller must withdraw manually');
  }

  /**
   * Seller: send the next chunk over the data channel.
   * Uses the StateChannelEngine to create a signed GAME state and sends CHUNK_DELIVERY.
   */
  async sendChunkDelivery(chunkIndex: number, chunkData: Uint8Array): Promise<boolean> {
    const chunkHash = ethers.utils.keccak256(chunkData);

    if (this._channelManager && this._useNewProtocol) {
      // New ChannelManager flow: deliverChunk creates and signs a GAME state
      try {
        const signedState = await this._channelManager.deliverChunk(chunkHash);
        const channelId = this._channelManager.getChannelId();

        // Send chunk_delivery message with signed state
        const msg = {
          channelId,
          type: MessageType.CHUNK_DELIVERY as string,
          payload: {
            chunkIndex,
            chunkHash,
            signedState,
          },
          timestamp: Date.now(),
        };

        if (this.activeDataChannel?.readyState === 'open') {
          this.activeDataChannel.send(JSON.stringify(msg, (_, v) => typeof v === 'bigint' ? v.toString() : v));
          console.log(`[ForceMove] Chunk ${chunkIndex} delivery sent, turnNum: ${signedState.state.turnNum}`);
          return true;
        }
        return false;
      } catch (err: any) {
        console.error('[ForceMove] Failed to deliver chunk:', err.message);
        return false;
      }
    }

    // Legacy flow
    if (!this.protocolHandler) {
      console.warn('[StateChannel] No protocol handler — cannot send chunk');
      return false;
    }

    const chunk: ChunkData = {
      index: chunkIndex,
      data: chunkData,
      hash: chunkHash,
    };

    try {
      const sent = await this.protocolHandler.sendChunkDelivery(chunk);

      if (sent) {
        const channelId = this.engine.getChannelId();
        if (channelId) {
          this.watcher.startPaymentAckTimer(channelId);
        }
      }

      return sent;
    } catch (err: any) {
      console.error('[StateChannel] Failed to send chunk delivery:', err.message);
      return false;
    }
  }

  /**
   * Propose cooperative close from the seller side.
   * Uses the ForceMove conclude protocol: PROPOSE_CONCLUDE -> ACCEPT_CONCLUDE -> on-chain conclude.
   * Falls back to forceMove on timeout.
   * @returns {Promise<boolean>} true if cooperative close succeeded
   */
  async proposeCooperativeClose(): Promise<boolean> {
    if (this.cooperativeCloseInProgress || this.cooperativeCloseCompleted) {
      console.log('[CooperativeClose] Already in progress or completed');
      return this.cooperativeCloseCompleted;
    }

    this.cooperativeCloseInProgress = true;

    if (this._channelManager && this._useNewProtocol) {
      // New ChannelManager flow
      try {
        const signedConclude = await this._channelManager.initiateConclude();
        const channelId = this._channelManager.getChannelId();

        // Send propose_conclude
        const msg = {
          channelId,
          type: MessageType.PROPOSE_CONCLUDE as string,
          payload: { signedState: signedConclude, reason: 'Transfer complete' },
          timestamp: Date.now(),
        };

        if (this.activeDataChannel?.readyState !== 'open') {
          throw new Error('Data channel not open');
        }
        this.activeDataChannel.send(JSON.stringify(msg, (_, v) => typeof v === 'bigint' ? v.toString() : v));
        console.log('[ForceMove] Propose conclude sent');

        // Wait for accept_conclude (60s timeout)
        const peerConclude = await new Promise<any>((resolve, reject) => {
          const timer = setTimeout(() => {
            cleanup();
            reject(new Error('Timeout waiting for ACCEPT_CONCLUDE'));
          }, 60000);

          const handler = (event: any) => {
            try {
              const raw = typeof event === 'object' && event.data !== undefined ? event.data : event;
              const parsed = deserializeMessage(raw);
              if (parsed?.type === MessageType.ACCEPT_CONCLUDE) {
                cleanup();
                resolve(parsed.payload?.signedState);
              }
            } catch { /* ignore parse errors */ }
          };

          const cleanup = () => {
            clearTimeout(timer);
            this.activeDataChannel?.removeEventListener?.('message', handler);
          };

          this.activeDataChannel.addEventListener('message', handler);
        });

        if (peerConclude) {
          const result = await this._channelManager.onConcludeReceived(peerConclude);
          console.log('[ForceMove] Conclude finalized:', result.finalized, 'tx:', result.txHash);
        }

        this.cooperativeCloseCompleted = true;
        this.cooperativeCloseInProgress = false;

        return true;
      } catch (err: any) {
        console.warn('[ForceMove] Cooperative close failed:', err.message);
        this.cooperativeCloseInProgress = false;

        return false;
      }
    }

    // Legacy flow
    const channelId = this.engine.getChannelId();
    if (!channelId || !this.protocolHandler) {
      console.warn('[CooperativeClose] Cannot propose — missing channel info or protocol handler');
      this.cooperativeCloseInProgress = false;
      return false;
    }

    try {
      console.log('[CooperativeClose] Proposing conclude...');
      const sent = await this.protocolHandler.sendProposeConclude('Transfer complete');
      if (!sent) throw new Error('Data channel not open');

      console.log('[CooperativeClose] Waiting for counterparty to accept conclude (60s timeout)...');
      const acceptPromise = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          cleanup();
          reject(new Error('Timeout waiting for ACCEPT_CONCLUDE'));
        }, 60000);
        const onAccepted = () => { cleanup(); resolve(); };
        const cleanup = () => {
          clearTimeout(timer);
          this.protocolHandler?.removeListener('concludeAccepted', onAccepted);
        };
        this.protocolHandler!.once('concludeAccepted', onAccepted);
      });

      await acceptPromise;
      this.cooperativeCloseCompleted = true;
      console.log('[CooperativeClose] Cooperative close completed successfully');
      return true;
    } catch (err: any) {
      console.warn('[CooperativeClose] Failed, falling back to forceMove:', err.message);
      this.cooperativeCloseInProgress = false;
      try {
        await this.engine.initiateForceMove();
        console.log('[CooperativeClose] Fallback forceMove initiated');
      } catch (disputeErr: any) {
        console.error('[CooperativeClose] Fallback forceMove also failed:', disputeErr.message);
      }
      return false;
    }
  }

  /**
   * Handle data channel disconnect: trigger forceMove if transfer was in progress.
   * Uses ChainWatcher inactivity detection instead of direct challenge.
   */
  private async _handleDataChannelDisconnect(): Promise<void> {
    const channelId = this.engine.getChannelId();
    const currentState = this.engine.getCurrentState();

    if (!channelId || !this.isPaymentActive || !currentState) {
      return; // No active transfer to protect
    }

    if (this.cooperativeCloseCompleted || this.cooperativeCloseInProgress) {
      console.log('[Dispute] Skipping auto-challenge — cooperative close in progress/completed');
      return;
    }

    // Check if the state is in CONCLUDE phase (already finalized)
    if (currentState.stateType === 3 /* CONCLUDE */) {
      console.log('[Dispute] Skipping auto-challenge — channel already in CONCLUDE state');
      return;
    }

    console.warn('[Dispute] Data channel disconnected during active transfer');
    console.log('[Dispute] Initiating forceMove for channel:', channelId);

    try {
      const txHash = await this.engine.initiateForceMove();
      console.log('[Dispute] ForceMove initiated, tx:', txHash);
    } catch (err: any) {
      console.error('[Dispute] ForceMove failed:', err.message);
    }
  }

  /**
   * Clean up stale peer connections that never established
   */
  private cleanupStalePeers(): void {
    const now = Date.now();
    const STALE_TIMEOUT = 120000; // 120 seconds - give WebRTC time on mobile networks

    this.peers.forEach((peer, peerId) => {
      const isConnected = peer.channel && peer.channel.readyState === 'open';
      const connectionState = peer.pc.connectionState;

      // Extract timestamp from peer ID (format: "peer-1761410655121")
      const timestamp = parseInt(peerId.split('-')[1]);
      const age = now - timestamp;

      if (!isConnected && age > STALE_TIMEOUT) {
        console.log('🗑️ Removing stale peer connection:', peerId,
          'State:', connectionState, 'Age:', Math.round(age / 1000) + 's');
        peer.pc.close();
        this.peers.delete(peerId);
      }
    });
  }

  /**
   * Get count of peers with active data channel connections
   */
  private getConnectedPeersCount(): number {
    let count = 0;
    this.peers.forEach((peer) => {
      if (peer.channel && peer.channel.readyState === 'open') {
        count++;
      }
    });
    return count;
  }

  /**
   * Check if we have any pending (not connected, not stale) peer connections
   */
  private hasPendingPeerConnections(): boolean {
    const now = Date.now();
    let hasPending = false;
    this.peers.forEach((peer, peerId) => {
      const pcState = peer.pc.connectionState;
      const isConnected = peer.channel && peer.channel.readyState === 'open';
      // Extract timestamp from peer ID (format: "peer-1761410655121")
      const timestamp = parseInt(peerId.split('-')[1]);
      const age = now - timestamp;
      // Consider a peer "pending" only if:
      // 1. Not connected yet
      // 2. Actively connecting (not failed/closed/new that's been sitting idle)
      // 3. Less than 30 seconds old (older peers with no answer are dead)
      const isActivelyConnecting = pcState === 'connecting' || pcState === 'connected';
      const isRecentNew = pcState === 'new' && age < 30000;
      if (!isConnected && (isActivelyConnecting || isRecentNew)) {
        hasPending = true;
      }
    });
    return hasPending;
  }

  /**
   * Get seeding status
   */
  getStatus() {
    const connectedTrackerUrls = Array.from(this.trackers.values())
      .filter(tracker => tracker.ws.readyState === WebSocket.OPEN)
      .map(tracker => tracker.url);

    return {
      isSeeding: this.isSeeding,
      peerId: this.peerId.toString('hex'),
      numPeers: this.peers.size,
      numTrackers: connectedTrackerUrls.length,
      connectedTrackers: connectedTrackerUrls,
    };
  }
}

// Singleton instance
let seederInstance: WebTorrentSeeder | null = null;

export function getWebTorrentSeeder(): WebTorrentSeeder {
  if (!seederInstance) {
    seederInstance = new WebTorrentSeeder();
  }
  return seederInstance;
}
