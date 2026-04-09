import { useRef, useState } from 'react';
import { ethers } from 'ethers';
import * as stateProtocol from './useStateChannelProtocol';
import { initChannelManager, getChannelManager } from '../services/channel/index.js';
import { DisputeHandler } from '../services/disputes/dispute-handler.js';

/**
 * Low-level WebTorrent receiver hook
 * Compatible with mobile app's custom WebTorrent seeder
 * Based on test-torrent.html implementation
 *
 * Integrates state channel per-chunk payments over the same WebRTC data channel.
 */
export const useWebTorrentReceiver = () => {
  const [isReady, setIsReady] = useState(true);
  const [peerId] = useState(() => generatePeerId());
  const [activeTorrents, setActiveTorrents] = useState([]);

  // Refs for WebSocket and peer connections
  const wsRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const connectedPeersRef = useRef(new Set());

  // Current download state
  const currentDownloadRef = useRef(null);

  /**
   * Generate a peer ID (20 bytes) compatible with BitTorrent protocol
   */
  function generatePeerId() {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let id = '-VJ0001-';
    for (let i = 0; i < 12; i++) {
      id += chars[Math.floor(Math.random() * chars.length)];
    }
    console.log('🆔 ========================================');
    console.log('🆔 WEBAPP PEER ID GENERATED');
    console.log('🆔 ========================================');
    console.log('🆔 Peer ID:', id);
    console.log('🆔 Peer ID length:', id.length, 'bytes');
    console.log('🆔 Peer ID (hex):', Array.from(new TextEncoder().encode(id)).map(b => b.toString(16).padStart(2, '0')).join(''));
    console.log('🆔 ========================================');
    return id;
  }

  /**
   * Parse magnet URI to extract info hash, tracker, and file name
   */
  function parseMagnetUri(magnetUri) {
    const infoHashMatch = magnetUri.match(/xt=urn:btih:([a-f0-9]{40})/i);
    if (!infoHashMatch) throw new Error('Invalid magnet URI: missing info hash');

    // Parse all trackers from magnet URI + add fallbacks
    const trackerMatches = [...magnetUri.matchAll(/tr=([^&]+)/g)];
    if (trackerMatches.length === 0) throw new Error('Invalid magnet URI: no tracker found');
    const parsedTrackers = trackerMatches.map(m => decodeURIComponent(m[1]));

    // Always include fallback trackers in case primary is down
    const fallbackTrackers = [
      'wss://tracker.openwebtorrent.com',
      'wss://tracker.webtorrent.dev',
      'wss://tracker.btorrent.xyz',
    ];
    const trackers = [...new Set([...parsedTrackers, ...fallbackTrackers])];

    const nameMatch = magnetUri.match(/dn=([^&]+)/);
    const fileName = nameMatch ? decodeURIComponent(nameMatch[1]) : 'download';

    return {
      infoHash: infoHashMatch[1].toLowerCase(),
      tracker: trackers[0], // primary tracker (kept for compatibility)
      trackers,             // all trackers
      fileName
    };
  }

  /**
   * Convert hex string to Uint8Array
   */
  function hexToBytes(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
    }
    return bytes;
  }

  /**
   * Format bytes to human-readable string
   */
  function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Send BitTorrent handshake message
   */
  function sendHandshake(channel, infoHash, localPeerId) {
    const pstr = 'BitTorrent protocol';
    const handshake = new Uint8Array(68);
    handshake[0] = 19; // Protocol string length
    handshake.set(new TextEncoder().encode(pstr), 1);
    handshake.set(hexToBytes(infoHash), 28);
    handshake.set(new TextEncoder().encode(localPeerId), 48);
    channel.send(handshake.buffer);
    console.log('📤 ========================================');
    console.log('📤 SENT HANDSHAKE');
    console.log('📤 ========================================');
    console.log('📤 Protocol:', pstr);
    console.log('📤 Info Hash:', infoHash);
    console.log('📤 Our Peer ID:', localPeerId);
    console.log('📤 Handshake size:', handshake.length, 'bytes');
    console.log('📤 ========================================');
  }

  /**
   * Send piece request message
   */
  function sendPieceRequest(channel, pieceIndex, blockLength = 16384) {
    const request = new Uint8Array(17);
    // Length prefix (4 bytes) = 13
    request[0] = 0; request[1] = 0; request[2] = 0; request[3] = 13;
    // Message ID = 6 (REQUEST)
    request[4] = 6;
    // Piece index (4 bytes)
    request[5] = (pieceIndex >> 24) & 0xFF;
    request[6] = (pieceIndex >> 16) & 0xFF;
    request[7] = (pieceIndex >> 8) & 0xFF;
    request[8] = pieceIndex & 0xFF;
    // Offset (4 bytes) = 0
    request[9] = 0; request[10] = 0; request[11] = 0; request[12] = 0;
    // Block length (4 bytes)
    request[13] = (blockLength >> 24) & 0xFF;
    request[14] = (blockLength >> 16) & 0xFF;
    request[15] = (blockLength >> 8) & 0xFF;
    request[16] = blockLength & 0xFF;

    channel.send(request.buffer);
    console.log(`📤 Requested piece ${pieceIndex} (blockLength=${blockLength})`);
  }

  /**
   * Request next pieces (max 5 concurrent, with retry for stalled requests)
   */
  function requestNextPieces(downloadState) {
    const { activeChannel, requestedPieces, receivedPieces, maxPieceIndex } = downloadState;

    if (!activeChannel || downloadState.cancelRequested) return;

    // When state channels are active, request one piece at a time so
    // payment/ACK exchange completes before the next piece arrives.
    const maxConcurrent = (downloadState.channelManager || downloadState.channelService) ? 1 : 5;
    let requested = 0;

    const blockLength = 16384;

    // Count how many requests are currently outstanding (requested but not received)
    const outstandingRequests = new Set(
      [...requestedPieces].filter(i => !receivedPieces.has(i))
    );

    // First try to request new pieces
    for (let i = 0; i <= maxPieceIndex && requested + outstandingRequests.size < maxConcurrent; i++) {
      if (!requestedPieces.has(i) && !receivedPieces.has(i)) {
        sendPieceRequest(activeChannel, i, blockLength);
        requestedPieces.add(i);
        requested++;
      }
    }

    // If no new pieces to request but we have outstanding (possibly dropped) requests,
    // schedule a retry for stalled pieces
    if (requested === 0 && outstandingRequests.size > 0 && receivedPieces.size < maxPieceIndex + 1) {
      if (!downloadState.retryTimer) {
        console.log(`⏱️ Scheduling retry for ${outstandingRequests.size} stalled pieces in 3s`);
        downloadState.retryTimer = setTimeout(() => {
          downloadState.retryTimer = null;
          // Re-request all outstanding pieces
          for (const pieceIndex of outstandingRequests) {
            if (!receivedPieces.has(pieceIndex)) {
              console.log(`🔄 Retrying piece ${pieceIndex}`);
              requestedPieces.delete(pieceIndex); // Allow re-request
            }
          }
          requestNextPieces(downloadState);
        }, 3000);
      }
    }

    // If everything has been received, assemble
    if (requested === 0 && outstandingRequests.size === 0 && receivedPieces.size > 0) {
      assembleFinalFile(downloadState);
    }
  }

  /**
   * Assemble final file from pieces
   */
  async function assembleFinalFile(downloadState) {
    const { pieces, receivedPieces, maxPieceIndex, fileName, onComplete, isComplete } = downloadState;

    if (isComplete.current || downloadState.cancelRequested) return;

    console.log('🔧 ========================================');
    console.log('🔧 ASSEMBLING FILE');
    console.log('🔧 ========================================');
    console.log('🔧 Total pieces expected:', maxPieceIndex + 1);
    console.log('🔧 Pieces received:', receivedPieces.size);

    // Check if we have all pieces
    const sortedPieces = [];
    for (let i = 0; i <= maxPieceIndex; i++) {
      if (pieces.has(i)) {
        sortedPieces.push(pieces.get(i));
      } else {
        console.log(`⚠️ Missing piece ${i} - cannot assemble yet`);
        console.log('🔧 ========================================');
        return; // Don't assemble if missing pieces
      }
    }

    if (sortedPieces.length === maxPieceIndex + 1) {
      // Concatenate all pieces
      const totalLength = sortedPieces.reduce((sum, p) => sum + p.length, 0);
      const downloadedData = new Uint8Array(totalLength);

      let offset = 0;
      for (const piece of sortedPieces) {
        downloadedData.set(piece, offset);
        offset += piece.length;
      }

      console.log('✅ All pieces received!');
      console.log('✅ Total size:', formatBytes(totalLength));
      console.log('✅ Total pieces:', maxPieceIndex + 1);
      console.log('✅ File name:', fileName);
      console.log('🔧 ========================================');

      // Send conclude via ChannelManager (skip if seller already proposed and we accepted)
      if (downloadState.fmReady && downloadState.channelManager && downloadState.activeChannel
          && !downloadState.cooperativeCloseCompleted) {
        try {
          const manager = downloadState.channelManager;
          const signedConclude = await manager.initiateConclude();

          stateProtocol.sendProposeConclude(downloadState.activeChannel, downloadState.channelId, signedConclude, 'Transfer complete');
          console.log('[ForceMove] Propose conclude sent, turnNum:', signedConclude.state.turnNum);

          // Wait for seller's accept_conclude
          try {
            const acceptMsg = await stateProtocol.waitForFMMessage(
              downloadState.activeChannel,
              stateProtocol.FM_TYPES.ACCEPT_CONCLUDE,
              30000
            );
            const peerConclude = acceptMsg.payload?.signedState;
            if (peerConclude) {
              const result = await manager.onConcludeReceived(peerConclude);
              console.log('[ForceMove] Conclude finalized:', result.finalized, 'tx:', result.txHash);
            }
            downloadState.cooperativeCloseCompleted = true;
          } catch (ackErr) {
            console.warn('[ForceMove] Conclude ACK timeout:', ackErr.message);
          }
        } catch (err) {
          console.warn('[ForceMove] Failed to send conclude:', err.message);
        }
      } else if (downloadState.cooperativeCloseCompleted) {
        console.log('[ForceMove] Conclude already handled (seller proposed first), skipping buyer propose');
      }

      isComplete.current = true;

      // Clean up dispute handler
      if (downloadState.disputeHandler) {
        downloadState.disputeHandler = null;
      }

      // Close WebSocket
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      // Process and return data
      processDownloadedData(downloadedData, fileName, onComplete, downloadState);
    }
  }

  /**
   * Process downloaded data and determine type
   */
  async function processDownloadedData(data, fileName, onComplete, downloadState) {
    try {
      console.log('📦 ========================================');
      console.log('📦 PROCESSING DOWNLOADED DATA');
      console.log('📦 ========================================');
      console.log('📦 File name:', fileName);
      console.log('📦 Data size:', formatBytes(data.length));

      const blob = new Blob([data]);
      const fileExtension = fileName.split('.').pop().toLowerCase();
      console.log('📦 File extension:', fileExtension);

      // Try to read as text for JSON/text files
      if (fileExtension === 'json' || fileExtension === 'txt') {
        const text = new TextDecoder().decode(data);

        try {
          // Try to parse as JSON
          const jsonData = JSON.parse(text);
          console.log('✅ Successfully parsed as JSON');
          console.log('📦 JSON keys:', Object.keys(jsonData));
          console.log('📦 ========================================');
          onComplete({
            data: jsonData,
            fileName,
            size: data.length,
            type: 'json',
          });
        } catch {
          // If not JSON, treat as plain text
          console.log('📄 Treating as plain text');
          console.log('📄 Text preview:', text.substring(0, 100) + '...');
          console.log('📦 ========================================');
          onComplete({
            data: text,
            fileName,
            size: data.length,
            type: 'text',
          });
        }
      } else {
        // For other file types, return blob
        const blobUrl = URL.createObjectURL(blob);
        console.log('📁 Binary file detected');
        console.log('📁 Blob type:', blob.type || 'application/octet-stream');
        console.log('📁 Blob URL created:', blobUrl.substring(0, 50) + '...');
        console.log('📦 ========================================');
        onComplete({
          data: blobUrl,
          blob,
          fileName,
          size: data.length,
          type: blob.type || 'application/octet-stream',
        });
      }
    } catch (err) {
      console.error('❌ ========================================');
      console.error('❌ ERROR PROCESSING DOWNLOAD');
      console.error('❌ ========================================');
      console.error('❌ Error:', err);
      console.error('❌ ========================================');
      throw err;
    }
  }

  /**
   * Handle peer wire protocol messages
   */
  async function handlePeerMessage(downloadState, data) {
    const { messageBuffer, activeChannel, pieces, receivedPieces, requestedPieces, maxPieceIndex, onProgress } = downloadState;

    const newBytes = new Uint8Array(data);
    const combined = new Uint8Array(messageBuffer.current.length + newBytes.length);
    combined.set(messageBuffer.current);
    combined.set(newBytes, messageBuffer.current.length);
    messageBuffer.current = combined;

    while (messageBuffer.current.length > 0) {
      // Check for handshake (starts with 19)
      if (messageBuffer.current[0] === 19 && messageBuffer.current.length >= 68) {
        const handshake = messageBuffer.current.slice(0, 68);
        messageBuffer.current = messageBuffer.current.slice(68);

        // Parse handshake
        const pstrLen = handshake[0];
        const pstr = new TextDecoder().decode(handshake.slice(1, 1 + pstrLen));
        const infoHashBytes = handshake.slice(28, 48);
        const remotePeerIdBytes = handshake.slice(48, 68);
        const remoteInfoHash = Array.from(infoHashBytes).map(b => b.toString(16).padStart(2, '0')).join('');
        const remotePeerId = new TextDecoder().decode(remotePeerIdBytes);

        console.log('✅ ========================================');
        console.log('✅ HANDSHAKE RECEIVED FROM MOBILE');
        console.log('✅ ========================================');
        console.log('✅ Protocol:', pstr);
        console.log('✅ Remote Info Hash:', remoteInfoHash);
        console.log('✅ Remote Peer ID:', remotePeerId);
        console.log('✅ Remote Peer ID (hex):', Array.from(remotePeerIdBytes).map(b => b.toString(16).padStart(2, '0')).join(''));
        console.log('✅ Handshake size:', handshake.length, 'bytes');
        console.log('✅ ========================================');

        // Flag that we received the peer's handshake.
        // INTERESTED is sent after our own handshake to ensure the peer's
        // wire protocol has processed our handshake first.
        downloadState.peerHandshakeReceived = true;

        // Only send INTERESTED if we've already sent our handshake
        if (downloadState.handshakeSent) {
          const interested = new Uint8Array([0, 0, 0, 1, 2]);
          activeChannel.send(interested.buffer);
          console.log('📤 Sent INTERESTED message');
        } else {
          console.log('⏳ Deferring INTERESTED until after our handshake is sent');
        }

        continue;
      }

      // Need at least 4 bytes for length prefix
      if (messageBuffer.current.length < 4) break;

      // Read message length
      const length = (messageBuffer.current[0] << 24) |
        (messageBuffer.current[1] << 16) |
        (messageBuffer.current[2] << 8) |
        messageBuffer.current[3];

      // Keep-alive message
      if (length === 0) {
        messageBuffer.current = messageBuffer.current.slice(4);
        continue;
      }

      const totalLength = 4 + length;
      if (messageBuffer.current.length < totalLength) break;

      const message = messageBuffer.current.slice(0, totalLength);
      messageBuffer.current = messageBuffer.current.slice(totalLength);

      const messageId = message[4];

      // BITFIELD message (id=5)
      if (messageId === 5) {
        const bitfield = message.slice(5);
        let pieceCount = 0;
        for (let i = 0; i < bitfield.length; i++) {
          for (let bit = 7; bit >= 0; bit--) {
            if (bitfield[i] & (1 << bit)) pieceCount++;
          }
        }
        downloadState.maxPieceIndex = pieceCount - 1;
        const totalSize = pieceCount * 16384; // Estimate total size
        console.log('📊 ========================================');
        console.log('📊 BITFIELD RECEIVED');
        console.log('📊 ========================================');
        console.log('📊 Peer has', pieceCount, 'pieces');
        console.log('📊 Max piece index:', pieceCount - 1);
        console.log('📊 Estimated file size:', formatBytes(totalSize));
        console.log('📊 Bitfield length:', bitfield.length, 'bytes');
        console.log('📊 ========================================');

        // Trigger ForceMove channel setup now that we know piece count
        if (downloadState.signer && downloadState.sellerAddress && !downloadState.fmSetupStarted) {
          downloadState.fmSetupStarted = true;
          // Store the setup promise so UNCHOKE handler can wait for it
          downloadState.fmSetupPromise = performForceMoveSetup(downloadState, pieceCount);
        }
      }

      // UNCHOKE message (id=1)
      if (messageId === 1) {
        console.log('✅ ========================================');
        console.log('✅ UNCHOKED - STARTING DOWNLOAD');
        console.log('✅ ========================================');
        console.log('✅ Peer has given us permission to download');
        console.log('✅ ========================================');
        if (downloadState.onStatusUpdate) {
          downloadState.onStatusUpdate({ peerConnected: true });
        }

        // Wait for ForceMove setup to complete before requesting pieces
        // This ensures per-chunk payments are ready before data flows
        const startPieceRequests = async () => {
          if (downloadState.fmSetupPromise) {
            console.log('⏳ Waiting for ForceMove channel setup before requesting pieces...');
            try {
              await downloadState.fmSetupPromise;
              console.log('✅ ForceMove setup done, fmReady:', downloadState.fmReady);
            } catch (err) {
              console.error('❌ ForceMove setup failed — blocking transfer:', err.message);
              if (downloadState.rejectDownload) {
                downloadState.rejectDownload(new Error('Payment channel setup failed: ' + err.message));
              }
              return; // Do NOT request pieces without payment channel
            }
          }
          if (!downloadState.fmReady) {
            console.error('❌ ForceMove not ready — blocking transfer');
            if (downloadState.rejectDownload) {
              downloadState.rejectDownload(new Error('Payment channel not established'));
            }
            return;
          }
          if (activeChannel) requestNextPieces(downloadState);
        };
        startPieceRequests();
      }

      // PIECE message (id=7)
      if (messageId === 7) {
        const pieceIndex = (message[5] << 24) | (message[6] << 16) |
          (message[7] << 8) | message[8];
        const pieceData = message.slice(13);

        console.log(`📦 Piece ${pieceIndex} (${pieceData.length} bytes)`);

        pieces.set(pieceIndex, pieceData);
        receivedPieces.add(pieceIndex);

        // Update progress
        const progress = receivedPieces.size / (maxPieceIndex + 1);
        const downloaded = Array.from(pieces.values()).reduce((sum, p) => sum + p.length, 0);

        if (onProgress) {
          onProgress({
            progress,
            downloaded,
            numPeers: connectedPeersRef.current.size
          });
        }

        // ForceMove payment via ChannelManager
        // Flow: seller sends piece (BitTorrent), buyer creates ACK via ChannelManager
        if (downloadState.fmReady && downloadState.channelManager && downloadState.chunkPrice) {
          // Skip payment for duplicate pieces (same piece received twice)
          if (downloadState.acknowledgedPieces.has(pieceIndex)) {
            console.log(`[ForceMove] Duplicate piece ${pieceIndex} — skipping payment`);
          } else {
            try {
              const manager = downloadState.channelManager;
              const chunkHash = ethers.keccak256(pieceData);

              // Build the seller's implied GAME state for acknowledgeChunk.
              // Use the seller's original signed state from chunk_delivery.
              // The seller signs the state on mobile (ethers v5) — we must use
              // their exact state object so the signature matches on-chain.
              const cachedSeller = downloadState.sellerSignatures.get(pieceIndex);
              if (cachedSeller) downloadState.sellerSignatures.delete(pieceIndex);

              let sellerSignedState;
              if (cachedSeller?.state && cachedSeller?.signature) {
                // Use the seller's original state + signature directly
                sellerSignedState = { state: cachedSeller.state, signature: cachedSeller.signature };
              } else {
                // Fallback: reconstruct state locally (signature won't be valid for on-chain use)
                const prevState = manager.getLatestState()?.state || downloadState._initialSetupState;
                const pricePerChunk = BigInt(downloadState.chunkPrice);
                sellerSignedState = {
                  state: {
                    channelId: downloadState.channelId,
                    stateType: 1, // GAME
                    turnNum: prevState.turnNum + 1,
                    sellerBalance: BigInt(prevState.sellerBalance) + pricePerChunk,
                    buyerBalance: BigInt(prevState.buyerBalance) - pricePerChunk,
                    chunkHash,
                    chunkIndex: (prevState.chunkIndex || 0) + 1,
                    totalChunks: prevState.totalChunks,
                    pricePerChunk,
                    datasetId: prevState.datasetId,
                  },
                  signature: '',
                };
              }

              // ChannelManager validates transition, creates ACK, signs with EIP-712
              const signedAck = await manager.acknowledgeChunk(sellerSignedState);

              // Mark piece as acknowledged to prevent duplicate payments
              downloadState.acknowledgedPieces.add(pieceIndex);

              // Send ACK to seller
              stateProtocol.sendPaymentAck(activeChannel, downloadState.channelId, signedAck);
              console.log(`[ForceMove] Payment ACK sent for piece ${pieceIndex}, turnNum: ${signedAck.state.turnNum}`);

              // Track in history for dispute auto-response
              downloadState.fmStateHistory.push(sellerSignedState);
              downloadState.fmStateHistory.push(signedAck);
            } catch (err) {
              console.error(`[ForceMove] Payment failed for piece ${pieceIndex}:`, err.message);
            }
          }
        }

        // Request more pieces or finish
        if (activeChannel && receivedPieces.size < maxPieceIndex + 1) {
          requestNextPieces(downloadState);
        } else if (receivedPieces.size === maxPieceIndex + 1) {
          assembleFinalFile(downloadState);
        }
      }
    }
  }

  /**
   * Handle incoming propose_conclude from seller (ForceMove protocol).
   * Uses ChannelManager to counter-sign and submit on-chain.
   */
  async function handleIncomingProposeConclude(msg, channel, downloadState) {
    const payload = msg.payload;
    if (!payload?.signedState) {
      console.warn('[ForceMove] Incoming propose_conclude missing signedState');
      return;
    }

    if (downloadState.cooperativeCloseInProgress) {
      console.log('[ForceMove] Already concluding — accepting incoming proposal');
    }
    downloadState.cooperativeCloseInProgress = true;

    try {
      const manager = downloadState.channelManager;
      if (!manager) {
        console.warn('[ForceMove] No channel manager — cannot accept conclude');
        return;
      }

      // ChannelManager counter-signs and submits on-chain conclude
      const result = await manager.onConcludeReceived(payload.signedState);

      // Send our counter-signed conclude to seller
      const latestState = manager.getLatestState();
      if (latestState) {
        stateProtocol.sendAcceptConclude(channel, msg.channelId, latestState);
      }

      downloadState.cooperativeCloseCompleted = true;
      console.log('[ForceMove] Accept conclude sent, finalized:', result.finalized, 'tx:', result.txHash);
    } catch (err) {
      console.error('[ForceMove] Failed to accept conclude:', err.message);
      downloadState.cooperativeCloseInProgress = false;
    }
  }

  /**
   * Perform ForceMove channel setup after BITFIELD is received.
   *
   * New EIP-712 flow using ChannelManager:
   *   1. openChannel (buyer signs SETUP turnNum 1)
   *   2. propose_channel → seller
   *   3. accept_channel ← seller (SETUP turnNum 0)
   *   4. Exchange remaining SETUP states (turnNum 2, 3)
   *   5. fundChannel → on-chain deposit (MetaMask prompt)
   *   6. startTransferring
   */
  async function performForceMoveSetup(downloadState, pieceCount) {
    const { signer, totalPrice, activeChannel } = downloadState;
    if (!signer || !activeChannel) return;

    try {
      const totalPriceWei = BigInt(totalPrice);
      const pricePerChunk = totalPriceWei / BigInt(pieceCount);
      const datasetId = downloadState.datasetId || ethers.keccak256(ethers.toUtf8Bytes('unknown'));

      // Ensure ChannelManager singleton is initialised
      let instance = getChannelManager();
      if (!instance) {
        instance = await initChannelManager(signer);
      }
      const { manager, chainAdapter } = instance;
      downloadState.channelManager = manager;

      // Build channel config (totalChunks now known from BITFIELD)
      const channelConfig = {
        seller: downloadState.sellerAddress,
        buyer: downloadState.buyerAddress,
        channelNonce: downloadState.channelNonce || Date.now(),
        totalChunks: pieceCount,
        pricePerChunk,
        datasetId,
      };
      downloadState.fmChannel = channelConfig;

      // Step 1: Open channel as buyer (signs SETUP turnNum 1)
      const { channelId, signedState: buyerSetup, setupStates } = await manager.openChannel(channelConfig, 'buyer');
      downloadState.channelId = channelId;
      console.log('[ForceMove] Channel opened, channelId:', channelId);

      // Step 2: Send propose_channel to seller (include buyer's ephemeral address)
      const buyerEphemeralForProposal = manager._localSigner?.address || null;
      console.log('[ForceMove] Sending propose_channel, dataChannel state:', activeChannel.readyState);
      const sent = stateProtocol.sendProposeChannel(activeChannel, channelId, channelConfig, buyerSetup, buyerEphemeralForProposal);
      console.log('[ForceMove] propose_channel sent:', sent);
      downloadState.fmStateHistory.push(buyerSetup);

      // Step 3: Wait for seller's accept_channel (SETUP turnNum 0)
      // 60s timeout: seller signs via WalletConnect which requires MetaMask approval on their phone
      const acceptMsg = await stateProtocol.waitForFMMessage(activeChannel, stateProtocol.FM_TYPES.ACCEPT_CHANNEL, 60000);
      console.log('[ForceMove] Channel accepted by seller');

      const acceptPayload = acceptMsg.payload;
      const sellerSetup = acceptPayload?.signedState;
      downloadState.sellerEphemeralAddress = acceptPayload?.ephemeralAddress || null;
      if (sellerSetup) {
        downloadState.fmStateHistory.push(sellerSetup);
        // Store seller's turnNum 0 — we now have turnNum 0 and 1, which is
        // all fundChannel needs. Skip turnNum 2/3 to avoid a second MetaMask
        // round-trip on the seller side (WalletConnect can't queue signatures).
        await manager.onSetupStateReceived(sellerSetup, 'buyer');
        // Force phase to SETUP_AGREED so fundChannel can proceed
        manager.forceSetupAgreed();
      }

      // Step 4: Deposit on-chain with atomic delegation registration (MetaMask will prompt)
      // The ephemeral local signer was already set by initChannelManager (LocalSigner)
      const buyerEphemeral = manager._localSigner?.address;
      console.log('[ForceMove] Using ephemeral signer for off-chain payments:', buyerEphemeral);
      const sellerEphemeral = downloadState.sellerEphemeralAddress;
      const delegateExpiry = Math.floor(Date.now() / 1000) + 86400; // 24 hours

      console.log('[ForceMove] Depositing with delegation:', {
        buyerEphemeral,
        sellerEphemeral,
        delegateExpiry,
      });
      console.log('[ForceMove] Depositing', ethers.formatEther(totalPriceWei), 'ETH on-chain...');
      const depositTx = await manager.fundChannelWithDelegation(
        totalPriceWei,
        sellerEphemeral || '0x' + '0'.repeat(40),
        buyerEphemeral,
        delegateExpiry,
      );
      console.log('[ForceMove] Channel funded, tx:', depositTx);

      // Step 5: Start transferring
      await manager.startTransferring();

      // Store initial setup state as fallback (only used before first chunk)
      const latestState = manager.getLatestState();
      downloadState._initialSetupState = latestState ? latestState.state : setupStates[3];
      downloadState.fmReady = true;
      downloadState.chunkPrice = pricePerChunk.toString();
      console.log(`[ForceMove] chunkPrice: ${pricePerChunk} wei per piece (${pieceCount} pieces)`);

      // Start DisputeHandler for buyer-side protection
      try {
        const { disputeHandler } = instance;
        downloadState.disputeHandler = disputeHandler;

        // Wire challenge events from ChannelManager to UI
        manager.on('challengeDetected', (info) => {
          console.log('[DisputeHandler] Challenge detected:', info);
          if (downloadState.onStatusUpdate) {
            downloadState.onStatusUpdate({ disputeStatus: 'Challenge raised, auto-responding...' });
          }
        });
        manager.on('concluded', (info) => {
          console.log('[DisputeHandler] Channel concluded:', info);
          if (downloadState.onStatusUpdate) {
            downloadState.onStatusUpdate({ disputeStatus: 'Channel concluded' });
          }
        });

        console.log('[DisputeHandler] Started for buyer-side dispute protection');
      } catch (dhErr) {
        console.warn('[DisputeHandler] Failed to start (dispute protection unavailable):', dhErr.message);
      }

      console.log('[ForceMove] Channel setup complete, ready for data transfer');
    } catch (err) {
      console.error('[ForceMove] Channel setup failed:', err.message);
      downloadState.fmReady = false;
      downloadState.fmSetupFailed = true;
      throw err; // Block transfer — no free data without payment
    }
  }

  /**
   * Setup data channel event handlers
   */
  function setupDataChannel(channel, downloadState) {
    channel.binaryType = 'arraybuffer';

    channel.onopen = async () => {
      console.log('🎉 Data channel open!');
      downloadState.activeChannel = channel;

      // Send BitTorrent handshake immediately (no blocking state channel init)
      sendHandshake(channel, downloadState.infoHash, peerId);
      downloadState.handshakeSent = true;

      // If the peer's handshake arrived before ours was sent, send deferred INTERESTED
      if (downloadState.peerHandshakeReceived) {
        const interested = new Uint8Array([0, 0, 0, 1, 2]);
        channel.send(interested.buffer);
        console.log('📤 Sent deferred INTERESTED message');
      }
    };

    // Serialize message processing to prevent race conditions in the
    // async payment exchange (concurrent handlePeerMessage calls could
    // corrupt state when both read/write downloadState.fmState).
    downloadState._messageQueue = Promise.resolve();

    channel.onmessage = (event) => {
      // Check for JSON state channel messages (ForceMove or legacy)
      if (typeof event.data === 'string') {
        const msg = stateProtocol.parseMessage(event.data);
        if (msg) {
          // Cache seller's signed state from chunk_delivery (contains seller's signature)
          if (msg.type === stateProtocol.FM_TYPES.CHUNK_DELIVERY) {
            const signedState = msg.payload?.signedState;
            const chunkIndex = msg.payload?.chunkIndex;
            if (signedState?.signature && chunkIndex != null) {
              downloadState.sellerSignatures.set(chunkIndex, signedState);
            }
          }
          // Handle incoming propose_conclude from seller
          if (msg.type === stateProtocol.FM_TYPES.PROPOSE_CONCLUDE) {
            handleIncomingProposeConclude(msg, channel, downloadState);
          }
          // Legacy cooperative close (backward compatibility)
          if (msg.type === stateProtocol.MSG_TYPES.COOPERATIVE_CLOSE_PROPOSE) {
            handleIncomingProposeConclude(msg, channel, downloadState);
          }
        }
        // Other state channel JSON messages are handled by waitForFMMessage/waitForMessage listeners
        return;
      }
      downloadState._messageQueue = downloadState._messageQueue.then(
        () => handlePeerMessage(downloadState, event.data)
      );
    };

    channel.onerror = (error) => {
      console.error('❌ Data channel error:', error);
    };

    channel.onclose = () => {
      console.log('🔌 Data channel closed');
      const ds = currentDownloadRef.current;
      if (ds && ds.channelId && !ds.isComplete.current && !ds.cooperativeCloseCompleted && !ds.cooperativeCloseInProgress) {
        console.warn('[Dispute] Channel closed mid-transfer');

        // Submit forceMove on-chain (cooperative close impossible — channel is dead)
        if (ds.channelManager && ds.fmReady) {
          ds.cooperativeCloseInProgress = true;
          if (ds.onForceMove) {
            ds.onForceMove({ channelId: ds.channelId, reason: 'Channel closed' });
          }

          // Use cancelChannel with a no-op sendConclude (channel is dead, skip straight to forceMove)
          ds.channelManager.cancelChannel(
            async () => null, // no peer to send to
            ds.disputeHandler,
          ).then((result) => {
            console.log('[Dispute] cancelChannel after disconnect:', result.method, result.txHash);
            if (ds.onForceMove) {
              ds.onForceMove({
                channelId: ds.channelId,
                txHash: result.txHash,
                reason: 'Seller disconnected — dispute opened',
              });
            }
          }).catch((err) => {
            console.error('[Dispute] ForceMove failed after disconnect:', err.message);
            if (ds.onForceMove) {
              ds.onForceMove({ channelId: ds.channelId, reason: 'ForceMove failed: ' + err.message });
            }
          });
        } else if (ds.onForceMove) {
          ds.onForceMove({ channelId: ds.channelId, reason: 'Channel closed' });
        }
      }
    };
  }

  /**
   * Handle incoming offer from mobile seeder
   */
  async function handleIncomingOffer(msg, downloadState) {
    if (downloadState.isComplete.current) {
      return;
    }

    // Check if we already have a connection with this peer
    if (connectedPeersRef.current.has(msg.peer_id)) {
      console.log('⏭️ Already connected to peer:', msg.peer_id);
      return;
    }

    // Check if we're already processing an offer from this peer
    if (peerConnectionsRef.current.has(msg.peer_id)) {
      console.log('⏭️ Already processing offer from peer:', msg.peer_id);
      return;
    }

    if (!msg.offer || !msg.offer.type) {
      return;
    }

    console.log('📥 Received offer from peer:', msg.peer_id);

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
      ]
    });

    // Store immediately to prevent duplicate processing
    peerConnectionsRef.current.set(msg.peer_id, { pc });

    // Track connection state — remove stale peer entries on failure so
    // new offers from the same peer are accepted instead of being skipped.
    pc.onconnectionstatechange = () => {
      console.log('🔗 Connection state:', pc.connectionState);
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
        console.log('🧹 Cleaning up stale peer:', msg.peer_id, '(state:', pc.connectionState + ')');
        connectedPeersRef.current.delete(msg.peer_id);
        peerConnectionsRef.current.delete(msg.peer_id);
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log('🧊 ICE connection state:', pc.iceConnectionState);
      if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
        console.log('🧹 ICE failed/closed — cleaning up peer:', msg.peer_id);
        connectedPeersRef.current.delete(msg.peer_id);
        peerConnectionsRef.current.delete(msg.peer_id);
      }
    };

    pc.onicegatheringstatechange = () => {
      console.log('🧊 ICE gathering state:', pc.iceGatheringState);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('🧊 ICE candidate gathered:', event.candidate.type);
      }
    };

    pc.ondatachannel = (event) => {
      console.log('📡 Data channel received from peer:', msg.peer_id);
      console.log('📡 Channel label:', event.channel.label);
      console.log('📡 Channel state:', event.channel.readyState);
      connectedPeersRef.current.add(msg.peer_id);
      setupDataChannel(event.channel, downloadState);
    };

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(msg.offer));
      console.log('✅ Remote description set');

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      console.log('✅ Local description set');

      // Wait for ICE gathering to complete
      await new Promise((resolve) => {
        if (pc.iceGatheringState === 'complete') {
          resolve();
        } else {
          const timeout = setTimeout(() => {
            console.log('⏰ ICE gathering timeout, proceeding anyway');
            resolve();
          }, 5000);

          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === 'complete') {
              clearTimeout(timeout);
              resolve();
            }
          };
        }
      });

      // Send answer back through tracker
      wsRef.current.send(JSON.stringify({
        action: 'announce',
        info_hash: downloadState.infoHash,
        peer_id: peerId,
        to_peer_id: msg.peer_id,
        offer_id: msg.offer_id,
        answer: pc.localDescription
      }));

      console.log('📤 Answer sent to peer:', msg.peer_id);
    } catch (error) {
      console.error('❌ Error handling offer:', error);
      peerConnectionsRef.current.delete(msg.peer_id);
    }
  }

  /**
   * Connect to tracker and start download
   */
  async function connectToTracker(trackerUrl, infoHash, downloadState) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(trackerUrl);
      wsRef.current = ws;

      // Timeout if tracker doesn't connect within 5 seconds
      const connectTimeout = setTimeout(() => {
        console.warn('⏰ Tracker connection timeout:', trackerUrl);
        ws.close();
        reject(new Error('Connection timeout: ' + trackerUrl));
      }, 5000);

      ws.onopen = async () => {
        clearTimeout(connectTimeout);
        console.log('✅ Connected to tracker:', trackerUrl);

        if (downloadState.onStatusUpdate) {
          downloadState.onStatusUpdate({ trackerConnected: true });
        }

        // Create our own offer to send to tracker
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
          ]
        });

        // Log connection state changes
        pc.onconnectionstatechange = () => {
          console.log('🔗 Our connection state:', pc.connectionState);
        };

        pc.oniceconnectionstatechange = () => {
          console.log('🧊 Our ICE connection state:', pc.iceConnectionState);
        };

        pc.onicegatheringstatechange = () => {
          console.log('🧊 Our ICE gathering state:', pc.iceGatheringState);
        };

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            console.log('🧊 Our ICE candidate gathered:', event.candidate.type);
          }
        };

        const dataChannel = pc.createDataChannel('data', {
          ordered: true
        });
        console.log('📡 Created data channel:', dataChannel.label);
        setupDataChannel(dataChannel, downloadState);

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        console.log('✅ Our local description set');

        // Wait for ICE gathering
        await new Promise((res) => {
          if (pc.iceGatheringState === 'complete') {
            res();
          } else {
            const timeout = setTimeout(() => {
              console.log('⏰ Our ICE gathering timeout, proceeding anyway');
              res();
            }, 5000);

            pc.onicegatheringstatechange = () => {
              if (pc.iceGatheringState === 'complete') {
                clearTimeout(timeout);
                res();
              }
            };
          }
        });

        // Send announce with offer
        const announceMsg = {
          action: 'announce',
          info_hash: infoHash,
          peer_id: peerId,
          offers: [{ offer: pc.localDescription, offer_id: 'offer-' + Date.now() }],
          numwant: 50,
          left: 999999,
          downloaded: 0,
          uploaded: 0
        };

        console.log('📢 ========================================');
        console.log('📢 ANNOUNCING TO TRACKER');
        console.log('📢 ========================================');
        console.log('📢 Info Hash:', infoHash);
        console.log('📢 Our Peer ID:', peerId);
        console.log('📢 Number of offers:', announceMsg.offers.length);
        console.log('📢 Want peers:', announceMsg.numwant);
        console.log('📢 Left to download:', announceMsg.left);
        console.log('📢 ========================================');

        ws.send(JSON.stringify(announceMsg));

        console.log('✅ Announce message sent to tracker');
        peerConnectionsRef.current.set('seeder', { pc, dataChannel });
        resolve();
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.action === 'announce') {
            const totalPeers = (msg.complete || 0) + (msg.incomplete || 0);
            console.log(`📊 Tracker update: ${msg.complete || 0} seeders, ${msg.incomplete || 0} leechers`);

            if (downloadState.onStatusUpdate) {
              downloadState.onStatusUpdate({ peersFound: totalPeers });
            }

            // Handle incoming offer from seeder
            if (msg.offer) {
              await handleIncomingOffer(msg, downloadState);
            }

            // Handle answer from seeder (for our offer)
            if (msg.answer) {
              const conn = peerConnectionsRef.current.get('seeder');
              if (conn && conn.pc) {
                await conn.pc.setRemoteDescription(new RTCSessionDescription(msg.answer));
                console.log('✅ Answer received from seeder');

                if (downloadState.onStatusUpdate) {
                  downloadState.onStatusUpdate({ metadataReceived: true });
                }
              }
            }
          }
        } catch (error) {
          console.error('❌ Error handling tracker message:', error);
        }
      };

      ws.onerror = (error) => {
        clearTimeout(connectTimeout);
        console.error('❌ Tracker WebSocket error:', error);
        reject(error);
      };

      ws.onclose = () => {
        console.log('🔌 Tracker disconnected');
      };
    });
  }

  /**
   * Download data from magnet URI
   */
  const downloadFromMagnet = (magnetURI, onProgress, onStatusUpdate, channelOptions) => {
    return new Promise(async (resolve, reject) => {
      try {
        console.log('🚀 ========================================');
        console.log('🚀 STARTING DOWNLOAD');
        console.log('🚀 ========================================');

        // Parse magnet URI
        const { infoHash, trackers, fileName } = parseMagnetUri(magnetURI);
        console.log('📋 Info hash:', infoHash);
        console.log('📡 Trackers:', trackers);
        console.log('📄 File name:', fileName);
        console.log('🆔 WebApp Peer ID:', peerId);
        console.log('🆔 WebApp Peer ID (hex):', Array.from(new TextEncoder().encode(peerId)).map(b => b.toString(16).padStart(2, '0')).join(''));
        console.log('📦 Magnet URI length:', magnetURI.length, 'chars');
        console.log('🚀 ========================================');

        // Initialize download state
        const downloadState = {
          infoHash,
          fileName,
          pieces: new Map(),
          requestedPieces: new Set(),
          receivedPieces: new Set(),
          maxPieceIndex: 0,
          activeChannel: null,
          messageBuffer: { current: new Uint8Array(0) },
          isComplete: { current: false },
          onProgress,
          onStatusUpdate,
          onComplete: resolve,
          // ForceMove state channel options for per-chunk payments
          channelId: channelOptions?.channelId || null,
          totalPrice: channelOptions?.totalPrice || null,
          chunkPrice: channelOptions?.chunkPrice || null,
          onForceMove: channelOptions?.onForceMove || null,
          // New ForceMove fields (ethers v6 signer for ChannelManager)
          signer: channelOptions?.signer || null,
          datasetId: channelOptions?.datasetId || null,
          channelManager: null, // created in performForceMoveSetup
          disputeHandler: null,
          // ForceMove Channel object fields
          buyerAddress: channelOptions?.buyerAddress || null,
          sellerAddress: channelOptions?.sellerAddress || null,
          channelNonce: channelOptions?.channelNonce || null,
          // ForceMove state tracking
          fmChannel: null,
          _initialSetupState: null, // fallback for first chunk only (setup turnNum 3)
          fmReady: false,
          fmSetupStarted: false,
          fmSetupFailed: false,
          // State history for dispute auto-response (array of { state, signature })
          fmStateHistory: [],
          // Cache for seller's signed states from chunk_delivery messages (keyed by chunkIndex)
          sellerSignatures: new Map(),
          // Duplicate piece guard: skip payment ACK for already-acknowledged pieces
          acknowledgedPieces: new Set(),
        };

        currentDownloadRef.current = downloadState;

        // Store reject so cancelDownload() can abort this promise
        downloadState.rejectDownload = reject;

        // Try all trackers — connect to whichever responds first
        let connected = false;
        for (const trackerUrl of trackers) {
          try {
            console.log('📡 Trying tracker:', trackerUrl);
            await connectToTracker(trackerUrl, infoHash, downloadState);
            connected = true;
            console.log('✅ Connected to tracker:', trackerUrl);
            break;
          } catch (err) {
            console.warn('⚠️ Tracker failed:', trackerUrl, err.message || err);
          }
        }
        if (!connected) {
          throw new Error('All trackers failed: ' + trackers.join(', '));
        }

      } catch (error) {
        console.error('❌ Download error:', error);
        reject(error);
      }
    });
  };

  /**
   * Cancel an in-progress download — attempts cooperative close first, falls back to dispute.
   */
  const cancelDownload = async () => {
    const downloadState = currentDownloadRef.current;
    if (!downloadState) return;

    console.log('🛑 Cancelling download');

    // Immediately stop requesting new pieces and prevent file assembly
    // while the async cooperative close attempt runs
    downloadState.cancelRequested = true;

    const channelId = downloadState.channelId;
    const activeChannel = downloadState.activeChannel;
    const hasOpenChannel = activeChannel && activeChannel.readyState === 'open';

    // Use ChannelManager.cancelChannel for the cancel flow:
    // 1. Try cooperative conclude (5s timeout)
    // 2. If no response: submit forceMove on-chain, hand off to DisputeHandler
    let cancelResult = null;

    if (channelId && downloadState.channelManager && downloadState.fmReady && !downloadState.cooperativeCloseInProgress) {
      downloadState.cooperativeCloseInProgress = true;
      const manager = downloadState.channelManager;

      try {
        cancelResult = await manager.cancelChannel(
          // sendConcludeFn: send CONCLUDE to peer, wait 5s for response
          async (signedConclude) => {
            if (!hasOpenChannel) return null;

            const sent = stateProtocol.sendProposeConclude(
              activeChannel, channelId, signedConclude, 'Buyer cancelled transfer',
            );
            if (!sent) return null;

            console.log('[ForceMove] Waiting for seller accept_conclude (5s timeout)...');
            try {
              const acceptMsg = await stateProtocol.waitForFMMessage(
                activeChannel,
                stateProtocol.FM_TYPES.ACCEPT_CONCLUDE,
                5000,
              );
              return acceptMsg.payload?.signedState || null;
            } catch {
              return null; // Timeout — no response
            }
          },
          downloadState.disputeHandler,
        );

        if (cancelResult.method === 'conclude') {
          downloadState.cooperativeCloseCompleted = true;
          console.log('[ForceMove] Cooperative close succeeded:', cancelResult.txHash);
        } else if (cancelResult.method === 'forceMove') {
          console.log('[ForceMove] ForceMove submitted:', cancelResult.txHash);
          if (downloadState.onForceMove) {
            downloadState.onForceMove({
              channelId,
              txHash: cancelResult.txHash,
              reason: 'Buyer cancelled transfer — dispute opened',
            });
          }
        }
      } catch (err) {
        console.warn('[ForceMove] Cancel flow failed:', err.message);
        if (downloadState.onForceMove) {
          downloadState.onForceMove({ channelId, reason: 'Cancel failed: ' + err.message });
        }
      }
    }

    downloadState.isComplete.current = true;

    // Clean up dispute handler only if cooperative close succeeded (forceMove needs it running)
    if (downloadState.disputeHandler && downloadState.cooperativeCloseCompleted) {
      downloadState.disputeHandler = null;
    }

    // Close WebSocket
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    // Close all peer connections
    for (const [key, conn] of peerConnectionsRef.current) {
      try {
        if (conn.dataChannel) conn.dataChannel.close();
        if (conn.pc) conn.pc.close();
      } catch {}
    }
    peerConnectionsRef.current.clear();
    connectedPeersRef.current.clear();

    // Clear retry timer
    if (downloadState.retryTimer) {
      clearTimeout(downloadState.retryTimer);
      downloadState.retryTimer = null;
    }

    // Reject the download promise
    if (downloadState.rejectDownload) {
      downloadState.rejectDownload(new Error('CANCELLED'));
    }

    currentDownloadRef.current = null;
  };

  return {
    isReady,
    peerId,
    torrents: activeTorrents,
    downloadFromMagnet,
    cancelDownload,
    client: null
  };
};
