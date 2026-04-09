/**
 * EphemeralKeyManager
 *
 * Manages ephemeral signing keys for state channel operations.
 * Ephemeral keys allow instant off-chain state signing without MetaMask popups.
 * The main wallet signs a delegation that is registered on-chain, authorizing
 * the ephemeral key to sign states on behalf of the participant.
 *
 * Delegation signature matches DataTransferAdjudicator.registerDelegation():
 *   keccak256(abi.encodePacked("DataTransferDelegation", channelId, ephemeralAddress, expiry))
 *   then toEthSignedMessageHash() + ECDSA.recover()
 */

import { ethers } from 'ethers';
import AsyncStorage from '@react-native-async-storage/async-storage';

const EPHEMERAL_KEY_PREFIX = '@redatium:ephemeral_key:';
const DELEGATION_PREFIX = '@redatium:delegation:';

/** Default delegation validity: 7 days */
const DEFAULT_DELEGATION_DURATION_SECONDS = 7 * 24 * 60 * 60;

export interface SignedDelegation {
  channelId: string;
  ephemeralAddress: string;
  expiry: number;
  signature: string;
}

export interface EphemeralKeyInfo {
  privateKey: string;
  address: string;
  channelId: string;
  createdAt: number;
}

class EphemeralKeyManager {
  /** In-memory cache: channelId -> ethers.Wallet */
  private ephemeralWallets: Map<string, ethers.Wallet> = new Map();

  /** In-memory cache: channelId -> SignedDelegation */
  private delegations: Map<string, SignedDelegation> = new Map();

  /**
   * Create a new ephemeral key for a channel.
   * Generates a random wallet and produces a delegation signature from the main wallet.
   *
   * @param mainWalletSignMessage - function that signs a message with the main wallet (WalletConnect popup)
   * @param channelId - the state channel ID (bytes32 hex string)
   * @param durationSeconds - how long the delegation is valid (default: 7 days)
   * @returns The signed delegation ready for on-chain registration
   */
  async createEphemeralKey(
    mainWalletSignMessage: (message: string | Uint8Array) => Promise<string>,
    channelId: string,
    durationSeconds: number = DEFAULT_DELEGATION_DURATION_SECONDS,
  ): Promise<SignedDelegation> {
    // Generate a random ephemeral wallet
    const ephemeralWallet = ethers.Wallet.createRandom();
    console.log('[EphemeralKeyManager] Created ephemeral key:', ephemeralWallet.address, 'for channel:', channelId);

    // Calculate expiry timestamp
    const expiry = Math.floor(Date.now() / 1000) + durationSeconds;

    // Build the delegation hash matching the Solidity contract:
    //   keccak256(abi.encodePacked("DataTransferDelegation", channelId, ephemeralAddress, expiry))
    const delegationHash = ethers.utils.solidityKeccak256(
      ['string', 'bytes32', 'address', 'uint256'],
      ['DataTransferDelegation', channelId, ephemeralWallet.address, expiry],
    );

    // Sign with main wallet via WalletConnect (MetaMask popup).
    // The contract uses toEthSignedMessageHash + recover, so we pass the raw hash bytes
    // and let the wallet prepend the EIP-191 prefix.
    const hashBytes = ethers.utils.arrayify(delegationHash);
    const signature = await mainWalletSignMessage(hashBytes);

    const delegation: SignedDelegation = {
      channelId,
      ephemeralAddress: ephemeralWallet.address,
      expiry,
      signature,
    };

    // Cache in memory
    this.ephemeralWallets.set(channelId, ephemeralWallet);
    this.delegations.set(channelId, delegation);

    // Persist to AsyncStorage
    await this._persistEphemeralKey(channelId, ephemeralWallet);
    await this._persistDelegation(channelId, delegation);

    console.log('[EphemeralKeyManager] Delegation created, expiry:', new Date(expiry * 1000).toISOString());
    return delegation;
  }

  /**
   * Sign a state hash with the ephemeral key (no popup, instant).
   *
   * @param channelId - the channel this state belongs to
   * @param stateHash - the keccak256 hash of the encoded state (bytes32)
   * @returns EIP-191 signature (65 bytes, hex-encoded)
   */
  async signState(channelId: string, stateHash: string): Promise<string> {
    const wallet = await this._getEphemeralWallet(channelId);
    if (!wallet) {
      throw new Error(`No ephemeral key for channel ${channelId}. Call createEphemeralKey first.`);
    }

    // Sign the state hash bytes. ethers Wallet.signMessage prepends EIP-191 prefix,
    // which matches the contract's toEthSignedMessageHash() + recover().
    const messageBytes = ethers.utils.arrayify(stateHash);
    const signature = await wallet.signMessage(messageBytes);
    return signature;
  }

  /**
   * Get the delegation for a channel (for on-chain registerDelegation call).
   */
  async getDelegation(channelId: string): Promise<SignedDelegation | null> {
    // Try memory cache first
    const cached = this.delegations.get(channelId);
    if (cached) return cached;

    // Try AsyncStorage
    return this._loadDelegation(channelId);
  }

  /**
   * Get the ephemeral address for a channel.
   */
  async getEphemeralAddress(channelId: string): Promise<string | null> {
    const wallet = await this._getEphemeralWallet(channelId);
    return wallet?.address ?? null;
  }

  /**
   * Check if an ephemeral key exists and its delegation is still valid.
   */
  async isValid(channelId: string): Promise<boolean> {
    const delegation = await this.getDelegation(channelId);
    if (!delegation) return false;

    const now = Math.floor(Date.now() / 1000);
    return delegation.expiry > now;
  }

  /**
   * Remove ephemeral key and delegation for a channel (e.g., after channel closes).
   */
  async removeKey(channelId: string): Promise<void> {
    this.ephemeralWallets.delete(channelId);
    this.delegations.delete(channelId);
    await AsyncStorage.multiRemove([
      `${EPHEMERAL_KEY_PREFIX}${channelId}`,
      `${DELEGATION_PREFIX}${channelId}`,
    ]);
    console.log('[EphemeralKeyManager] Removed ephemeral key for channel:', channelId);
  }

  // =========================================================
  // PRIVATE HELPERS
  // =========================================================

  private async _getEphemeralWallet(channelId: string): Promise<ethers.Wallet | null> {
    // Memory cache
    const cached = this.ephemeralWallets.get(channelId);
    if (cached) return cached;

    // Try loading from AsyncStorage
    const keyInfo = await this._loadEphemeralKey(channelId);
    if (!keyInfo) return null;

    const wallet = new ethers.Wallet(keyInfo.privateKey);
    this.ephemeralWallets.set(channelId, wallet);
    return wallet;
  }

  private async _persistEphemeralKey(channelId: string, wallet: ethers.Wallet): Promise<void> {
    try {
      const info: EphemeralKeyInfo = {
        privateKey: wallet.privateKey,
        address: wallet.address,
        channelId,
        createdAt: Date.now(),
      };
      await AsyncStorage.setItem(`${EPHEMERAL_KEY_PREFIX}${channelId}`, JSON.stringify(info));
    } catch (err) {
      console.warn('[EphemeralKeyManager] Failed to persist ephemeral key:', err);
    }
  }

  private async _loadEphemeralKey(channelId: string): Promise<EphemeralKeyInfo | null> {
    try {
      const data = await AsyncStorage.getItem(`${EPHEMERAL_KEY_PREFIX}${channelId}`);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      console.warn('[EphemeralKeyManager] Failed to load ephemeral key:', err);
      return null;
    }
  }

  private async _persistDelegation(channelId: string, delegation: SignedDelegation): Promise<void> {
    try {
      await AsyncStorage.setItem(`${DELEGATION_PREFIX}${channelId}`, JSON.stringify(delegation));
    } catch (err) {
      console.warn('[EphemeralKeyManager] Failed to persist delegation:', err);
    }
  }

  private async _loadDelegation(channelId: string): Promise<SignedDelegation | null> {
    try {
      const data = await AsyncStorage.getItem(`${DELEGATION_PREFIX}${channelId}`);
      if (!data) return null;
      const delegation: SignedDelegation = JSON.parse(data);
      // Cache for next time
      this.delegations.set(channelId, delegation);
      return delegation;
    } catch (err) {
      console.warn('[EphemeralKeyManager] Failed to load delegation:', err);
      return null;
    }
  }
}

export default new EphemeralKeyManager();
