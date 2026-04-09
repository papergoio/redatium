/**
 * ChannelService
 *
 * Thin orchestration layer over StateChannelEngine, EphemeralKeyManager,
 * and ChainWatcher. Ties together:
 *   - Engine operations (state signing, validation, transitions)
 *   - Backend API calls (recording purchases, listing channels)
 *   - ChainWatcher setup (dispute monitoring)
 *   - EphemeralKeyManager lifecycle (key creation, delegation)
 *
 * The heavy lifting (signing, encoding, state validation) is done by
 * StateChannelEngine. This service just orchestrates the workflows.
 */

import { ethers } from 'ethers';
import { REACT_APP_API_BASE_URL } from '@env';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { walletConnectService } from '../wallet/walletConnectServiceInstance';
import stateChannelEngine, {
  StateChannelEngine,
  Channel,
  ChannelState,
  SignedState,
  StateType,
  computeChannelId,
  hashState,
  recoverSigner,
} from './StateChannelEngine';
import ephemeralKeyManager from './EphemeralKeyManager';
import chainWatcher from './ChainWatcher';
import StateStorageService, { ChannelStore } from './StateStorageService';

// =========================================================
// TYPES (exported for callers)
// =========================================================

export interface ChannelInfo {
  id: string;
  channelId: string;
  participant0: string;
  participant1: string;
  allocation0: string;
  allocation1: string;
  latestTurnNum: number;
  status: string;
  channelType: string;
  created: string;
}

export interface BuyDatasetParams {
  seller: string;
  totalPrice: string;       // wei string
  totalChunks: number;
  channelNonce?: number;
}

export interface AcceptPurchaseParams {
  purchaseId: string;
  hashLock: string;
  magnetUri: string;
  proposal: SignedState;
  channel: Channel;
}

// Re-export engine types for callers that imported ChannelState from here
export type { ChannelState, SignedState, Channel };

// =========================================================
// CHANNEL SERVICE
// =========================================================

class ChannelService {
  private engine: StateChannelEngine;

  constructor() {
    this.engine = stateChannelEngine;
  }

  // =========================================================
  // BUYER WORKFLOW
  // =========================================================

  /**
   * Buyer: Full workflow to initiate a dataset purchase.
   *
   * 1. Initialize the engine with channel parameters
   * 2. Create ephemeral key + register delegation
   * 3. Propose the channel (sign PRE_FUND_SETUP turnNum=0)
   * 4. Fund the channel on-chain (deposit)
   * 5. Start ChainWatcher for dispute monitoring
   *
   * Returns the proposal signed state and channelId.
   */
  async buyDataset(params: BuyDatasetParams): Promise<{
    channelId: string;
    proposal: SignedState;
    fundingTxHash: string;
  }> {
    const buyer = walletConnectService.getAccount();
    if (!buyer) throw new Error('No wallet connected');

    const channel: Channel = {
      buyer,
      seller: params.seller,
      channelNonce: params.channelNonce ?? Date.now(),
      totalPrice: params.totalPrice,
      totalChunks: params.totalChunks,
    };

    // Step 1: Initialize engine
    const channelId = this.engine.initChannel(channel, 'buyer');
    console.log('[ChannelService] buyDataset: channel initialized:', channelId);

    // Step 2: Create ephemeral key and register delegation
    await this.engine.registerDelegation();
    console.log('[ChannelService] buyDataset: delegation registered');

    // Step 3: Propose channel (PRE_FUND_SETUP turnNum=0)
    const proposal = await this.engine.proposeChannel();
    console.log('[ChannelService] buyDataset: channel proposed');

    // Step 4: Fund channel on-chain
    const fundingTxHash = await this.engine.fundChannel();
    console.log('[ChannelService] buyDataset: channel funded, tx:', fundingTxHash);

    // Step 5: Persist to ChannelStore
    const delegation = await ephemeralKeyManager.getDelegation(channelId);
    await StateStorageService.saveChannelStore({
      channelId,
      channel,
      role: 'buyer',
      ephemeralKey: '',  // managed by EphemeralKeyManager
      delegation: delegation!,
      stateHistory: this.engine.getStateHistory(),
      receivedChunks: [],
      status: 'funding',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // Step 6: Start ChainWatcher
    chainWatcher.watchChannel(channelId);
    if (!chainWatcher.isRunning()) {
      await chainWatcher.start();
    }

    return { channelId, proposal, fundingTxHash };
  }

  /**
   * Buyer: Confirm funding after seller has also acknowledged.
   * Signs POST_FUND_SETUP at turnNum=2.
   */
  async confirmFundingAsBuyer(): Promise<SignedState> {
    const confirmState = await this.engine.confirmFunding();
    const channelId = this.engine.getChannelId()!;
    await StateStorageService.updateChannelStore(channelId, {
      stateHistory: this.engine.getStateHistory(),
      status: 'funded',
    });
    return confirmState;
  }

  // =========================================================
  // SELLER WORKFLOW
  // =========================================================

  /**
   * Seller: Accept a channel proposal from the buyer.
   *
   * Supports two call patterns:
   *   - New: acceptPurchase(AcceptPurchaseParams) -- full engine workflow
   *   - Legacy: acceptPurchase(purchaseId, hashLock, magnetUri) -- backend-only
   *
   * New workflow:
   * 1. Initialize engine with channel parameters
   * 2. Accept the channel (sign PRE_FUND_SETUP turnNum=1)
   * 3. Create ephemeral key + register delegation
   * 4. Start ChainWatcher
   *
   * Also records acceptance with the backend API.
   */
  async acceptPurchase(params: AcceptPurchaseParams): Promise<{ channelId: string; acceptState: SignedState }>;
  async acceptPurchase(purchaseId: string, hashLock: string, magnetUri: string): Promise<any>;
  async acceptPurchase(
    paramsOrPurchaseId: AcceptPurchaseParams | string,
    hashLock?: string,
    magnetUri?: string,
  ): Promise<any> {
    // Legacy 3-arg form: acceptPurchase(purchaseId, hashLock, magnetUri)
    if (typeof paramsOrPurchaseId === 'string') {
      return this.acceptPurchaseLegacy(paramsOrPurchaseId, hashLock!, magnetUri!);
    }

    const params = paramsOrPurchaseId;
    const { purchaseId, hashLock: hl, magnetUri: mu, proposal, channel } = params;

    // Step 1: Initialize engine
    const channelId = this.engine.initChannel(channel, 'seller');
    console.log('[ChannelService] acceptPurchase: channel initialized:', channelId);

    // Step 2: Accept channel (PRE_FUND_SETUP turnNum=1)
    const acceptState = await this.engine.acceptChannel(proposal);
    console.log('[ChannelService] acceptPurchase: channel accepted');

    // Step 3: Create ephemeral key and register delegation
    await this.engine.registerDelegation();
    console.log('[ChannelService] acceptPurchase: delegation registered');

    // Step 4: Record acceptance with backend
    await this._apiAcceptPurchase(purchaseId, hl, mu);

    // Step 5: Persist to ChannelStore
    const delegation = await ephemeralKeyManager.getDelegation(channelId);
    await StateStorageService.saveChannelStore({
      channelId,
      channel,
      role: 'seller',
      ephemeralKey: '',
      delegation: delegation!,
      stateHistory: this.engine.getStateHistory(),
      receivedChunks: [],
      status: 'accepted',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // Step 6: Start ChainWatcher
    chainWatcher.watchChannel(channelId);
    if (!chainWatcher.isRunning()) {
      await chainWatcher.start();
    }

    return { channelId, acceptState };
  }

  /**
   * Seller: Confirm funding after buyer has deposited on-chain.
   * Signs POST_FUND_SETUP at turnNum=3.
   */
  async confirmFundingAsSeller(): Promise<SignedState> {
    const confirmState = await this.engine.confirmFunding();
    const channelId = this.engine.getChannelId()!;
    await StateStorageService.updateChannelStore(channelId, {
      stateHistory: this.engine.getStateHistory(),
      status: 'funded',
    });
    return confirmState;
  }

  // =========================================================
  // BACKEND API QUERIES
  // =========================================================

  /**
   * Get all channels for the current user from the backend.
   */
  async getMyChannels(): Promise<ChannelInfo[]> {
    const account = walletConnectService.getAccount();
    if (!account) throw new Error('No wallet connected');

    const baseUrl = REACT_APP_API_BASE_URL || '';
    const response = await fetch(`${baseUrl}/api/statechannel/user/${account}`);
    if (!response.ok) throw new Error('Failed to fetch channels');
    const data = await response.json();
    return data.payload || [];
  }

  /**
   * Get a single channel by ID from the backend.
   */
  async getChannel(channelId: string): Promise<ChannelInfo | null> {
    const baseUrl = REACT_APP_API_BASE_URL || '';
    const response = await fetch(`${baseUrl}/api/statechannel/${channelId}`);
    if (!response.ok) return null;
    const data = await response.json();
    return data.payload || null;
  }

  /**
   * Get purchases for the seller (current wallet) from the backend.
   */
  async getMyPurchases(): Promise<any[]> {
    const account = walletConnectService.getAccount();
    if (!account) throw new Error('No wallet connected');

    const baseUrl = REACT_APP_API_BASE_URL || '';
    const response = await fetch(`${baseUrl}/api/statechannel/purchases/seller/${account}`);
    if (!response.ok) throw new Error('Failed to fetch purchases');
    const data = await response.json();
    return data.payload || [];
  }

  /**
   * Get a single purchase by ID from the backend.
   */
  async getPurchaseById(purchaseId: string): Promise<any> {
    const baseUrl = REACT_APP_API_BASE_URL || '';
    const response = await fetch(`${baseUrl}/api/statechannel/purchase/${purchaseId}`);
    if (!response.ok) throw new Error('Failed to fetch purchase');
    const data = await response.json();
    return data.payload;
  }

  /**
   * Get signed states for a channel from the backend.
   * Also persists the latest state locally.
   */
  async getChannelStates(channelId: string): Promise<any[]> {
    const baseUrl = REACT_APP_API_BASE_URL || '';
    const response = await fetch(`${baseUrl}/api/statechannel/${channelId}/states`);
    if (!response.ok) throw new Error('Failed to fetch states');
    const data = await response.json();
    const states = data.payload || [];

    // Persist the latest fully-signed state locally (legacy format for backward compat)
    if (states.length > 0) {
      const latest = states[states.length - 1];
      if (latest.signature0 && latest.signature1) {
        await StateStorageService.saveLatestState(channelId, {
          channelId: latest.channelId,
          turnNum: latest.turnNum,
          allocation0: latest.allocation0,
          allocation1: latest.allocation1,
          isFinal: latest.isFinal,
          appDataJson: latest.appDataJson,
          signature0: latest.signature0,
          signature1: latest.signature1,
          savedAt: Date.now(),
        });
      }
    }

    return states;
  }

  /**
   * Submit a co-signed state to the backend for persistence.
   * Retries up to 2 times on failure with exponential backoff.
   */
  async submitSignedState(params: {
    channelId: string;
    turnNum: number;
    allocation0: string;
    allocation1: string;
    isFinal: boolean;
    signature0: string;
    signature1: string;
  }): Promise<void> {
    const baseUrl = REACT_APP_API_BASE_URL || '';
    const maxRetries = 2;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(
          `${baseUrl}/api/statechannel/${params.channelId}/states`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ payload: params }),
          },
        );

        if (!response.ok) {
          const text = await response.text();
          throw new Error(`HTTP ${response.status}: ${text}`);
        }

        console.log('[ChannelService] Signed state persisted to backend, turnNum:', params.turnNum);
        return;
      } catch (err: any) {
        console.warn(
          `[ChannelService] submitSignedState attempt ${attempt + 1}/${maxRetries + 1} failed:`,
          err.message,
        );
        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
        }
      }
    }

    console.warn(
      '[ChannelService] submitSignedState failed after all retries for turnNum:',
      params.turnNum,
      '(state is still saved locally)',
    );
  }

  // =========================================================
  // COOPERATIVE CLOSE (delegates to engine)
  // =========================================================

  /**
   * Request cooperative close via the backend.
   */
  async requestClose(channelId: string, finalAllocations?: [string, string]): Promise<void> {
    let alloc0: string;
    let alloc1: string;

    if (finalAllocations) {
      alloc0 = finalAllocations[0];
      alloc1 = finalAllocations[1];
    } else {
      // Use engine's current state
      const currentState = this.engine.getCurrentState();
      if (currentState) {
        alloc0 = currentState.buyerBalance;
        alloc1 = currentState.sellerBalance;
      } else {
        // Fall back to legacy local state
        const localState = await StateStorageService.getLatestState(channelId);
        if (localState) {
          alloc0 = localState.allocation0;
          alloc1 = localState.allocation1;
        } else {
          throw new Error('No state available for close');
        }
      }
    }

    // Create and submit conclude states via engine
    const concludeState = await this.engine.createConcludeState();

    const baseUrl = REACT_APP_API_BASE_URL || '';
    const response = await fetch(`${baseUrl}/api/statechannel/close`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payload: {
          channelId,
          finalAllocation0: alloc0,
          finalAllocation1: alloc1,
        },
      }),
    });

    if (!response.ok) throw new Error('Failed to close channel');

    await StateStorageService.updateChannelStore(channelId, { status: 'concluding' });
    console.log('[ChannelService] Close requested for channel:', channelId);
  }

  /**
   * Submit cooperative close on-chain with both conclude states.
   * Delegates to engine.concludeChannel().
   */
  async cooperativeCloseDirect(
    channelId: string,
    finalAllocations: [string, string],
    buyerWalletSignature: string,
  ): Promise<string> {
    // If engine has conclusion proof, use it; otherwise create conclude states
    const history = this.engine.getStateHistory();
    let concludeState1: SignedState | undefined;
    let concludeState2: SignedState | undefined;

    // Look for existing consecutive CONCLUDE states
    for (let i = history.length - 1; i >= 1; i--) {
      if (
        history[i - 1].state.stateType === StateType.CONCLUDE &&
        history[i].state.stateType === StateType.CONCLUDE &&
        history[i].state.turnNum === history[i - 1].state.turnNum + 1
      ) {
        concludeState1 = history[i - 1];
        concludeState2 = history[i];
        break;
      }
    }

    if (!concludeState1 || !concludeState2) {
      // Create conclude states
      concludeState1 = await this.engine.createConcludeState();
      // The counterparty would need to co-sign; for now, use what we have
      concludeState2 = concludeState1;
    }

    const txHash = await this.engine.concludeChannel(concludeState1, concludeState2);
    await StateStorageService.updateChannelStore(channelId, { status: 'concluded' });
    console.log('[ChannelService] Cooperative close tx:', txHash);
    return txHash;
  }

  // =========================================================
  // ON-CHAIN DISPUTE (delegates to engine)
  // =========================================================

  /**
   * Raise an on-chain challenge (force move).
   * Delegates to engine.initiateForceMove().
   */
  async raiseDirectChallenge(channelId: string): Promise<string> {
    const txHash = await this.engine.initiateForceMove();
    await StateStorageService.updateChannelStore(channelId, { status: 'disputed' });
    console.log('[ChannelService] Direct challenge raised:', txHash);
    return txHash;
  }

  /**
   * Refute an on-chain challenge by submitting a higher-turnNum state.
   * Delegates to engine + ChainWatcher auto-response logic.
   */
  async refuteWithHigherStateDirect(channelId: string, challengeTurnNum: number): Promise<string> {
    // Find a state with higher turnNum from engine history
    const history = this.engine.getStateHistory();
    let refutationState: SignedState | null = null;

    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].state.turnNum > challengeTurnNum) {
        refutationState = history[i];
        break;
      }
    }

    if (!refutationState) {
      throw new Error(`No state with turnNum > ${challengeTurnNum} available for refutation`);
    }

    const txHash = await this.engine.refuteChallenge(refutationState);
    console.log('[ChannelService] Refute tx:', txHash);
    return txHash;
  }

  /**
   * Withdraw funds from a finalized channel.
   * Delegates to engine.withdraw().
   */
  async withdrawDirect(channelId: string): Promise<string> {
    const txHash = await this.engine.withdraw();
    await StateStorageService.updateChannelStore(channelId, { status: 'withdrawn' });
    console.log('[ChannelService] Withdraw tx:', txHash);
    return txHash;
  }

  /**
   * Call timeout to finalize a channel after challenge period expires.
   * Delegates to engine.timeout().
   */
  async timeoutDirect(channelId: string): Promise<string> {
    const txHash = await this.engine.timeout();
    console.log('[ChannelService] Timeout tx:', txHash);
    return txHash;
  }

  /**
   * Raise a challenge via the backend (fallback).
   */
  async raiseChallenge(channelId: string): Promise<any> {
    let turnNum = 0;
    let signature0 = '';
    let signature1 = '';

    // Try engine state first
    const currentState = this.engine.getCurrentState();
    if (currentState) {
      turnNum = currentState.turnNum;
    }

    // Also check legacy local state
    const localState = await StateStorageService.getLatestState(channelId);
    if (localState) {
      if (!signature0 && localState.signature0) signature0 = localState.signature0;
      if (!signature1 && localState.signature1) signature1 = localState.signature1;
      if (localState.turnNum > turnNum) turnNum = localState.turnNum;
    }

    const baseUrl = REACT_APP_API_BASE_URL || '';
    const response = await fetch(`${baseUrl}/api/statechannel/challenge/raise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payload: { channelId, turnNum, stateHash: '', signature0, signature1 },
      }),
    });

    if (!response.ok) throw new Error('Failed to raise challenge');
    const data = await response.json();
    if (data?.exception) throw new Error(data.exception.description || 'Challenge failed');
    console.log('[ChannelService] Challenge raised for channel:', channelId);
    return data.payload;
  }

  // =========================================================
  // LEGACY COMPATIBILITY METHODS
  // =========================================================

  // These methods are used by WebTorrentSeeder and other callers
  // that haven't been migrated to the engine yet. They delegate
  // to the engine where possible.

  /**
   * @deprecated Use engine directly. Kept for WebTorrentSeeder compatibility.
   * Hash a state using the old 5-field encoding.
   */
  hashState(state: { channelId: string; turnNum: number; allocations: [string, string]; isFinal: boolean }): string {
    const abiCoder = ethers.utils.defaultAbiCoder;
    const encoded = abiCoder.encode(
      ['bytes32', 'uint48', 'uint256', 'uint256', 'bool'],
      [state.channelId, state.turnNum, state.allocations[0], state.allocations[1], state.isFinal],
    );
    return ethers.utils.keccak256(encoded);
  }

  /**
   * @deprecated Use engine's ephemeral key signing. Kept for WebTorrentSeeder.
   * Get or create a session wallet derived from a one-time MetaMask signature.
   */
  private sessionWallet: ethers.Wallet | null = null;

  async getSessionWallet(): Promise<ethers.Wallet> {
    if (this.sessionWallet) return this.sessionWallet;

    const SESSION_KEY_STORAGE = '@redatium:session_signing_key';
    const account = walletConnectService.getAccount();
    const storageKey = `${SESSION_KEY_STORAGE}:${account}`;

    const storedKey = await AsyncStorage.getItem(storageKey);
    if (storedKey) {
      this.sessionWallet = new ethers.Wallet(storedKey);
      return this.sessionWallet;
    }

    const message = 'Redatium State Channel Session Key';
    const signature = await walletConnectService.signMessage(message);
    const derivedKey = ethers.utils.keccak256(signature);
    const wallet = new ethers.Wallet(derivedKey);
    await AsyncStorage.setItem(storageKey, wallet.privateKey);
    this.sessionWallet = wallet;
    return wallet;
  }

  /**
   * @deprecated Use engine's _signState. Kept for WebTorrentSeeder.
   * Sign a state locally using the session key.
   */
  async signState(state: { channelId: string; turnNum: number; allocations: [string, string]; isFinal: boolean }): Promise<string> {
    const wallet = await this.getSessionWallet();
    const stateHash = this.hashState(state);
    const messageBytes = ethers.utils.arrayify(stateHash);
    return wallet.signMessage(messageBytes);
  }

  /**
   * @deprecated Use engine's _signStateWithWallet. Kept for WebTorrentSeeder.
   * Sign a state hash with the actual wallet via WalletConnect.
   */
  async signStateWithWallet(state: { channelId: string; turnNum: number; allocations: [string, string]; isFinal: boolean }): Promise<string> {
    const stateHash = this.hashState(state);
    return walletConnectService.signMessage(stateHash);
  }

  /**
   * @deprecated Kept for WebTorrentSeeder.
   * Sign the cooperative close hash with the actual wallet.
   */
  async signCloseHashWithWallet(channelId: string, allocation0: string, allocation1: string): Promise<string> {
    const closeHash = ethers.utils.solidityKeccak256(
      ['bytes32', 'uint256', 'uint256', 'string'],
      [channelId, allocation0, allocation1, 'cooperativeClose'],
    );
    return walletConnectService.signMessage(closeHash);
  }

  /**
   * @deprecated Use engine validation. Kept for WebTorrentSeeder.
   * Validate a proposed payment state from the buyer.
   */
  validatePaymentState(
    currentState: { channelId: string; turnNum: number; allocations: [string, string]; isFinal: boolean },
    proposedState: { channelId: string; turnNum: number; allocations: [string, string]; isFinal: boolean },
    chunkPrice: string,
  ): { valid: boolean; reason?: string } {
    if (proposedState.channelId !== currentState.channelId) {
      return { valid: false, reason: 'channelId mismatch' };
    }
    if (proposedState.turnNum !== currentState.turnNum + 1) {
      return { valid: false, reason: `turnNum should be ${currentState.turnNum + 1}, got ${proposedState.turnNum}` };
    }

    const curBuyer = ethers.BigNumber.from(currentState.allocations[0]);
    const curSeller = ethers.BigNumber.from(currentState.allocations[1]);
    const propBuyer = ethers.BigNumber.from(proposedState.allocations[0]);
    const propSeller = ethers.BigNumber.from(proposedState.allocations[1]);
    const price = ethers.BigNumber.from(chunkPrice);

    const curTotal = curBuyer.add(curSeller);
    const propTotal = propBuyer.add(propSeller);
    if (!curTotal.eq(propTotal)) {
      return { valid: false, reason: 'Fund conservation violated' };
    }
    if (!curBuyer.sub(propBuyer).eq(price)) {
      return { valid: false, reason: 'Buyer allocation did not decrease by chunkPrice' };
    }
    if (!propSeller.sub(curSeller).eq(price)) {
      return { valid: false, reason: 'Seller allocation did not increase by chunkPrice' };
    }
    if (propBuyer.lt(0)) {
      return { valid: false, reason: 'Buyer allocation would be negative' };
    }

    return { valid: true };
  }

  /**
   * @deprecated Use acceptPurchase with AcceptPurchaseParams. Kept for RequestsScreen.
   * Accept a purchase with hashLock and magnetUri via the backend only (3-arg legacy form).
   */
  async acceptPurchaseLegacy(purchaseId: string, hashLock: string, magnetUri: string): Promise<any> {
    const result = await this._apiAcceptPurchase(purchaseId, hashLock, magnetUri);

    // After accept, refresh and persist latest channel state
    if (result?.channelId) {
      try {
        await this.getChannelStates(result.channelId);
      } catch {
        // Non-critical
      }
    }

    return result;
  }

  // Overload: 3-arg legacy form (purchaseId, hashLock, magnetUri)
  // Called as ChannelService.acceptPurchase(id, hash, uri) by RequestsScreen
  // TypeScript doesn't support runtime overloads, so we detect the pattern in acceptPurchase.

  // =========================================================
  // ENGINE ACCESS
  // =========================================================

  /**
   * Get the underlying StateChannelEngine instance.
   * For advanced callers that need direct engine access.
   */
  getEngine(): StateChannelEngine {
    return this.engine;
  }

  /**
   * Get the ChainWatcher instance.
   */
  getChainWatcher() {
    return chainWatcher;
  }

  // =========================================================
  // PRIVATE HELPERS
  // =========================================================

  /**
   * Call the backend API to accept a purchase.
   */
  private async _apiAcceptPurchase(purchaseId: string, hashLock: string, magnetUri: string): Promise<any> {
    const baseUrl = REACT_APP_API_BASE_URL || '';
    const response = await fetch(`${baseUrl}/api/statechannel/purchase/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload: { purchaseId, hashLock, magnetUri } }),
    });
    if (!response.ok) throw new Error('Failed to accept purchase');
    const data = await response.json();
    if (data.exception) throw new Error(data.exception.description);
    return data.payload;
  }
}

export default new ChannelService();
