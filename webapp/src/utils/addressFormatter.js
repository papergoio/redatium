/**
 * Format wallet address for display
 * Converts: 0x742d35Cc6634C0532925a3b844Bc9e7595f0B123
 * To: 0x742d...0B123 (shortened version)
 */
export function formatWalletAddressShort(address) {
  if (!address) return '';

  // Format as 0x1234...5678
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
