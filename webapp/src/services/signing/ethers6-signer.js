/**
 * Ethers v6 Signer Adapter
 *
 * Wraps an ethers v6 Signer to implement the ISigner interface
 * used by the channel manager for EIP-712 typed data signing.
 */
export class Ethers6Signer {
  constructor(signer) {
    this._signer = signer;
  }

  async getAddress() {
    return this._signer.getAddress();
  }

  /**
   * Sign EIP-712 typed data.
   * ethers v6 exposes signTypedData directly on the Signer.
   */
  async signTypedData(domain, types, value) {
    return this._signer.signTypedData(domain, types, value);
  }
}
