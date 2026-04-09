/**
 * Ethers v5 Signer Adapter
 *
 * Wraps an ethers v5 Signer to implement the ISigner interface
 * used by the channel manager for EIP-712 typed data signing.
 */
import { Signer } from 'ethers';

export interface ISigner {
  getAddress(): Promise<string>;
  signTypedData(
    domain: Record<string, unknown>,
    types: Record<string, Array<{ name: string; type: string }>>,
    value: Record<string, unknown>,
  ): Promise<string>;
}

export class Ethers5Signer implements ISigner {
  constructor(private signer: Signer) {}

  async getAddress(): Promise<string> {
    return this.signer.getAddress();
  }

  /**
   * Sign EIP-712 typed data.
   * ethers v5 uses _signTypedData (underscore prefix).
   */
  async signTypedData(domain: any, types: any, value: any): Promise<string> {
    return (this.signer as any)._signTypedData(domain, types, value);
  }
}
