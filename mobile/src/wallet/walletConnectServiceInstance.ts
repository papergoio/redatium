/**
 * Shared reference to the active WalletConnectService instance.
 * Set by useMetaMask hook when it initializes, used by services like EscrowService.
 */

import WalletConnectService from './WalletConnectService';

let activeInstance: WalletConnectService | null = null;

export function setActiveWalletConnectService(instance: WalletConnectService) {
  activeInstance = instance;
}

export function getActiveWalletConnectService(): WalletConnectService {
  if (!activeInstance) {
    throw new Error('Not connected to wallet');
  }
  return activeInstance;
}

// For backwards compatibility — returns the active instance or throws
export const walletConnectService = new Proxy({} as WalletConnectService, {
  get(_target, prop) {
    const instance = getActiveWalletConnectService();
    const value = (instance as any)[prop];
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
