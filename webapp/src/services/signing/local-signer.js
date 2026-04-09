/**
 * Ephemeral local signer for off-chain state signing.
 * Creates a random wallet — no MetaMask interaction needed.
 * Used for GAME and CONCLUDE phase EIP-712 signing.
 */
import { ethers } from 'ethers';

export class LocalSigner {
  constructor() {
    this._wallet = ethers.Wallet.createRandom();
    this.address = this._wallet.address;
    console.log('[LocalSigner] Created ephemeral key:', this.address);
  }

  async getAddress() {
    return this.address;
  }

  async signTypedData(domain, types, value) {
    return this._wallet.signTypedData(domain, types, value);
  }
}
