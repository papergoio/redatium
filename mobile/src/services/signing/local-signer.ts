/**
 * Local Signer — signs EIP-712 typed data using an ephemeral in-memory wallet.
 * Used for game-phase (per-chunk) signing so we don't hit MetaMask every time.
 */
import { ethers } from 'ethers';
import type { ISigner } from './ethers5-signer';

export class LocalSigner implements ISigner {
  private wallet: ethers.Wallet;

  constructor() {
    this.wallet = ethers.Wallet.createRandom();
    console.log('[LocalSigner] Created ephemeral key:', this.wallet.address);
  }

  get address(): string {
    return this.wallet.address;
  }

  async getAddress(): Promise<string> {
    return this.wallet.address;
  }

  async signTypedData(domain: any, types: any, value: any): Promise<string> {
    return (this.wallet as any)._signTypedData(domain, types, value);
  }
}
