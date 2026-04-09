// DEPRECATED (state channel methods): Being replaced by v2 channel-manager.
// New code should use: import { initChannelManager } from './channel/index';
// Non-state-channel methods (wallet connection, etc.) remain active.

/**
 * Blockchain Service
 * Handles writing data to the Ethereum blockchain via RedatiumRegistry contract
 * Adapted from webapp for React Native with ethers v5
 */

import {ethers} from 'ethers';
import {REDATIUM_REGISTRY_ABI, CONTRACTS} from '../config/contracts';
import {ALCHEMY_API_KEY} from '@env';
import type WalletConnectService from '../wallet/WalletConnectService';

/**
 * Options for blockchain operations
 */
interface BlockchainOptions {
  metaMaskService?: WalletConnectService;
  provider?: ethers.providers.Web3Provider;
  signer?: ethers.Signer;
  gasLimit?: string | number;
  waitConfirmations?: number;
  contractAddress?: string;
  skipWait?: boolean; // If true, return immediately after sending tx (don't wait for confirmation)
}

/**
 * Result of a successful blockchain transaction
 */
interface BlockchainResult {
  success: true;
  transactionHash: string;
  blockNumber: number;
  senderAddress: string;
  timestamp: number;
  gasUsed: string;
  effectiveGasPrice: string | null;
  event?: {
    sender: string;
    timestamp: number;
    dataType: string;
    jsonData: string;
  };
}

/**
 * Result of a failed blockchain transaction
 */
interface BlockchainError {
  success: false;
  error: string;
  errorCode?: string;
  details?: any;
}

/**
 * Gas cost estimation result
 */
interface GasEstimation {
  sizeInBytes: number;
  sizeInKB: string;
  gasEstimate: string;
  gasPrice: string;
  gasPriceGwei: string;
  costInWei: string;
  costInEth: string;
}

/**
 * Store JSON data on the blockchain
 *
 * This function connects to the user's wallet, converts the JavaScript object
 * to a JSON string, and stores it on-chain via the RedatiumRegistry contract.
 *
 * @param jsonObject - JavaScript object to store (will be stringified)
 * @param options - Optional configuration
 * @returns Transaction result with details
 *
 * @example
 * // Basic usage with MetaMaskService
 * const data = {
 *   type: "data-approve-accepted",
 *   timestamp: Math.floor(Date.now() / 1000),
 *   requestId: "req-123",
 *   ownerId: "0x1234...",
 * };
 *
 * const result = await BlockchainService.storeRedatiumData(data, {
 *   metaMaskService: metaMaskServiceInstance
 * });
 *
 * if (result.success) {
 *   console.log("Stored at tx:", result.transactionHash);
 * } else {
 *   console.error("Error:", result.error);
 * }
 */
async function storeRedatiumData(
  jsonObject: any,
  options: BlockchainOptions = {},
): Promise<BlockchainResult | BlockchainError> {
  try {
    // Determine which contract address to use
    const contractAddress =
      options.contractAddress || CONTRACTS.REDATIUM_CONTRACT_ADDRESS;

    // Check if contract address is set
    if (!contractAddress) {
      throw new Error(
        'Contract address not configured. Please set REDATIUM_CONTRACT_ADDRESS in contracts.ts',
      );
    }

    // Step 1: Get provider and signer
    let provider: ethers.providers.Web3Provider;
    let signer: ethers.Signer;

    if (options.signer) {
      // Use provided signer
      signer = options.signer;
      provider = signer.provider as ethers.providers.Web3Provider;
    } else if (options.provider) {
      // Use provided provider and get signer from it
      provider = options.provider;
      signer = provider.getSigner();
    } else if (options.metaMaskService) {
      // Use MetaMaskService
      let ethersProvider = options.metaMaskService.getEthersProvider();

      // If provider is null but we're using MetaMaskService, try to reconnect
      if (!ethersProvider) {
        console.log('[BlockchainService] Provider not available, attempting to reconnect...');
        try {
          await options.metaMaskService.connect();
          ethersProvider = options.metaMaskService.getEthersProvider();

          if (!ethersProvider) {
            throw new Error(
              'Failed to reconnect MetaMask. Please try connecting your wallet again.',
            );
          }
        } catch (reconnectError: any) {
          console.error('[BlockchainService] Reconnection failed:', reconnectError);
          throw new Error(
            'MetaMask reconnection failed. Please connect your wallet manually.',
          );
        }
      }

      provider = ethersProvider;
      // Use known account address to avoid eth_accounts RPC call
      // (WalletConnect sessions may not include eth_accounts in approved methods)
      const knownAccount = options.metaMaskService.getAccount();
      signer = knownAccount ? provider.getSigner(knownAccount) : provider.getSigner();
    } else {
      throw new Error(
        'No provider or MetaMaskService provided. Please provide one in options.',
      );
    }

    // Step 2: Get user's address and verify network
    const senderAddress = await signer.getAddress();
    console.log('[BlockchainService] Connected wallet:', senderAddress);

    // CRITICAL: Check we're on Sepolia testnet (chainId: 0xaa36a7 / 11155111)
    // Use the chain ID from WalletConnectService if available (avoids RPC call that
    // can fail with "could not detect network" on WalletConnect sessions)
    let currentChainId: string;
    if (options.metaMaskService) {
      const wcChainId = options.metaMaskService.getChainId();
      currentChainId = wcChainId || '0xaa36a7';
      console.log('[BlockchainService] Current network (from WalletConnect):', {
        chainId: currentChainId,
        chainDecimal: parseInt(currentChainId, 16),
      });
    } else {
      const network = await provider.getNetwork();
      currentChainId = '0x' + network.chainId.toString(16);
      console.log('[BlockchainService] Current network (from provider):', {
        chainId: currentChainId,
        chainDecimal: network.chainId,
        name: network.name,
      });
    }

    // Enforce Sepolia only - prevent accidental mainnet transactions
    const SEPOLIA_CHAIN_ID = '0xaa36a7'; // 11155111 in decimal
    if (currentChainId !== SEPOLIA_CHAIN_ID) {
      console.error('[BlockchainService] ❌ Wrong network! Expected Sepolia, got:', currentChainId);

      // If using WalletConnect service, try to switch network
      if (options.metaMaskService) {
        console.log('[BlockchainService] Attempting to switch to Sepolia...');
        try {
          await options.metaMaskService.switchNetwork(SEPOLIA_CHAIN_ID);
          console.log('[BlockchainService] ✅ Switched to Sepolia');

          // Verify the switch worked
          const newNetwork = await provider.getNetwork();
          const newChainId = '0x' + newNetwork.chainId.toString(16);
          if (newChainId !== SEPOLIA_CHAIN_ID) {
            throw new Error(
              `Network switch failed. Still on chain ${newChainId}. Please manually switch to Sepolia in MetaMask.`
            );
          }
        } catch (switchError: any) {
          throw new Error(
            `Wrong network (${currentChainId}). This app only works on Sepolia testnet. Please switch to Sepolia in MetaMask.`
          );
        }
      } else {
        throw new Error(
          `Wrong network (${currentChainId}). This app only works on Sepolia testnet (${SEPOLIA_CHAIN_ID}). Please switch in your wallet.`
        );
      }
    }

    console.log('[BlockchainService] ✅ Correct network: Sepolia Testnet');

    // Step 3: Validate and stringify JSON object
    if (typeof jsonObject !== 'object' || jsonObject === null) {
      throw new Error('Input must be a valid JavaScript object');
    }

    let jsonString: string;
    try {
      jsonString = JSON.stringify(jsonObject);
    } catch (error: any) {
      throw new Error(`Failed to stringify JSON: ${error.message}`);
    }

    // Check size (approximate gas limit check)
    const sizeInBytes = new TextEncoder().encode(jsonString).length;
    const sizeInKB = sizeInBytes / 1024;

    console.log(
      `[BlockchainService] JSON size: ${sizeInKB.toFixed(2)} KB (${sizeInBytes} bytes)`,
    );

    if (sizeInBytes > 24 * 1024) {
      throw new Error(
        `JSON data too large (${sizeInKB.toFixed(2)} KB). Maximum is ~24 KB. Consider using IPFS for large data.`,
      );
    }

    if (sizeInBytes > 10 * 1024) {
      console.warn(
        `[BlockchainService] ⚠️  Warning: Large JSON (${sizeInKB.toFixed(2)} KB) will consume significant gas.`,
      );
    }

    // Step 4: Encode contract function call
    console.log('[BlockchainService] Encoding contract function call...');
    const contractInterface = new ethers.utils.Interface(REDATIUM_REGISTRY_ABI);
    const encodedData = contractInterface.encodeFunctionData('storeRedatium', [
      jsonString,
    ]);
    console.log('[BlockchainService] Function call encoded');

    // Step 5: Prepare transaction parameters — estimate gas if not provided
    let gasLimitStr: string | undefined;
    if (options.gasLimit) {
      gasLimitStr = options.gasLimit.toString();
    } else {
      // Estimate gas via direct RPC to avoid MetaMask's "gas limit high" warning.
      // Using Alchemy RPC directly so we don't depend on the WalletConnect session.
      try {
        const rpcUrl = `https://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;
        const rpcProvider = new ethers.providers.JsonRpcProvider(rpcUrl);
        const estimateContract = new ethers.Contract(
          contractAddress,
          REDATIUM_REGISTRY_ABI,
          rpcProvider,
        );
        const estimated = await estimateContract.estimateGas.storeRedatium(
          jsonString,
          { from: senderAddress },
        );
        // Add 20% buffer for safety
        const buffered = estimated.mul(120).div(100);
        gasLimitStr = '0x' + buffered.toNumber().toString(16);
        console.log(`[BlockchainService] Gas estimated: ${estimated.toString()}, with buffer: ${buffered.toString()}`);
      } catch (estErr: any) {
        console.warn('[BlockchainService] Gas estimation failed, letting wallet estimate:', estErr.message);
      }
    }

    // Step 6: Send transaction via MetaMaskService
    // This bypasses ethers.js Contract which was hanging with WalletConnect
    if (!options.metaMaskService) {
      throw new Error('MetaMaskService is required for sending transactions');
    }

    console.log('[BlockchainService] Sending transaction via wallet...');
    const txHash = await options.metaMaskService.sendTransaction({
      to: contractAddress,
      data: encodedData,
      value: '0',
      gasLimit: gasLimitStr,
    });
    console.log('[BlockchainService] Transaction sent:', txHash);

    // Step 7: Check if we should skip waiting for confirmation
    if (options.skipWait) {
      console.log('[BlockchainService] ⚡ skipWait enabled - returning immediately');
      // Return immediately after sending transaction (don't wait for confirmation)
      const result: BlockchainResult = {
        success: true,
        transactionHash: txHash,
        blockNumber: 0, // Not yet mined
        senderAddress: senderAddress,
        timestamp: Math.floor(Date.now() / 1000),
        gasUsed: '0', // Not yet known
        effectiveGasPrice: null,
        event: undefined,
      };

      console.log('[BlockchainService] ✅ Transaction submitted (not yet confirmed)');
      console.log('[BlockchainService] Transaction hash:', result.transactionHash);

      return result;
    }

    // Step 8: Wait for confirmation (normal flow)
    const confirmations = options.waitConfirmations || 1;
    console.log(
      `[BlockchainService] Waiting for ${confirmations} confirmation(s)...`,
    );
    const receipt = await provider.waitForTransaction(txHash, confirmations);

    // Step 9: Parse event from receipt
    let eventData: any = null;
    if (receipt.logs && receipt.logs.length > 0) {
      try {
        // Find RedatiumStored event
        const eventLog = receipt.logs.find((log: any) => {
          try {
            const parsed = contractInterface.parseLog(log);
            return parsed && parsed.name === 'RedatiumStored';
          } catch {
            return false;
          }
        });

        if (eventLog) {
          const parsed = contractInterface.parseLog(eventLog);

          eventData = {
            sender: parsed.args.sender,
            timestamp: Number(parsed.args.timestamp),
            dataType: parsed.args.dataType,
            jsonData: parsed.args.jsonData,
          };
        }
      } catch (error: any) {
        console.warn(
          '[BlockchainService] Could not parse event:',
          error.message,
        );
      }
    }

    // Step 10: Return result
    const result: BlockchainResult = {
      success: true,
      transactionHash: receipt.transactionHash,
      blockNumber: receipt.blockNumber,
      senderAddress: senderAddress,
      timestamp: eventData
        ? eventData.timestamp
        : Math.floor(Date.now() / 1000),
      gasUsed: receipt.gasUsed.toString(),
      effectiveGasPrice: receipt.effectiveGasPrice
        ? receipt.effectiveGasPrice.toString()
        : null,
      event: eventData,
    };

    console.log('[BlockchainService] ✅ Data stored successfully!');
    console.log('[BlockchainService] Transaction hash:', result.transactionHash);
    console.log('[BlockchainService] Block number:', result.blockNumber);
    console.log('[BlockchainService] Gas used:', result.gasUsed);

    return result;
  } catch (error: any) {
    // Enhanced error handling
    let errorMessage = error.message || 'Unknown error occurred';
    let errorCode = error.code;

    // User rejected transaction
    if (
      errorCode === 'ACTION_REJECTED' ||
      errorMessage.includes('user rejected')
    ) {
      errorMessage = 'Transaction was rejected by user';
    }
    // Insufficient funds
    else if (errorMessage.includes('insufficient funds')) {
      errorMessage = 'Insufficient ETH balance for gas fees';
    }
    // Network error
    else if (errorMessage.includes('network')) {
      errorMessage = 'Network error. Please check your connection and try again.';
    }

    console.error('[BlockchainService] ❌ Error storing data:', errorMessage, '| Original:', error.message);

    return {
      success: false,
      error: errorMessage,
      errorCode: errorCode,
      details: error,
    };
  }
}

/**
 * Helper function to estimate gas cost in ETH
 *
 * @param jsonObject - JavaScript object to estimate for
 * @param options - Optional configuration
 * @returns Gas estimation details
 */
async function estimateStorageCost(
  jsonObject: any,
  options: BlockchainOptions = {},
): Promise<GasEstimation> {
  try {
    const contractAddress =
      options.contractAddress || CONTRACTS.REDATIUM_CONTRACT_ADDRESS;

    if (!contractAddress) {
      throw new Error('Contract address not configured');
    }

    // Get provider
    let provider: ethers.providers.Web3Provider;
    if (options.provider) {
      provider = options.provider;
    } else if (options.metaMaskService) {
      const ethersProvider = options.metaMaskService.getEthersProvider();
      if (!ethersProvider) {
        throw new Error('MetaMask not connected');
      }
      provider = ethersProvider;
    } else {
      throw new Error('No provider available');
    }

    // Stringify JSON
    const jsonString = JSON.stringify(jsonObject);
    const sizeInBytes = new TextEncoder().encode(jsonString).length;
    const sizeInKB = sizeInBytes / 1024;

    // Get signer for gas estimation (use known account if available)
    const knownAccount = options.metaMaskService?.getAccount();
    const signer = knownAccount ? provider.getSigner(knownAccount) : provider.getSigner();

    // Connect to contract
    const contract = new ethers.Contract(
      contractAddress,
      REDATIUM_REGISTRY_ABI,
      signer,
    );

    // Estimate gas
    const gasEstimate = await contract.estimateGas.storeRedatium(jsonString);

    // Get current gas price
    const gasPrice = await provider.getGasPrice();

    // Calculate cost in wei and ETH
    const costInWei = gasEstimate.mul(gasPrice);
    const costInEth = ethers.utils.formatEther(costInWei);

    return {
      sizeInBytes,
      sizeInKB: sizeInKB.toFixed(2),
      gasEstimate: gasEstimate.toString(),
      gasPrice: gasPrice.toString(),
      gasPriceGwei: ethers.utils.formatUnits(gasPrice, 'gwei'),
      costInWei: costInWei.toString(),
      costInEth: costInEth,
    };
  } catch (error: any) {
    throw new Error(`Failed to estimate cost: ${error.message}`);
  }
}

/**
 * Check if a user is already registered on the blockchain
 *
 * This function queries the blockchain for past RedatiumStored events
 * and checks if any contain a registration event for the given wallet address.
 *
 * @param walletAddress - The wallet address to check
 * @param options - Optional configuration
 * @returns Object with isRegistered boolean
 *
 * @example
 * const result = await BlockchainService.checkUserRegistration(
 *   '0x1234...',
 *   { metaMaskService: metaMaskServiceInstance }
 * );
 *
 * if (result.isRegistered) {
 *   console.log('User is already registered');
 * }
 */
async function checkUserRegistration(
  walletAddress: string,
  options: BlockchainOptions = {},
): Promise<{isRegistered: boolean; error?: string}> {
  try {
    const contractAddress =
      options.contractAddress || CONTRACTS.REGISTRATION_CONTRACT_ADDRESS;

    if (!contractAddress) {
      throw new Error(
        'Registration contract address not configured. Please set REGISTRATION_CONTRACT_ADDRESS in .env',
      );
    }

    // Get provider
    let provider: ethers.providers.Web3Provider | ethers.providers.JsonRpcProvider;
    if (options.provider) {
      provider = options.provider;
    } else if (options.metaMaskService) {
      const ethersProvider = options.metaMaskService.getEthersProvider();
      if (!ethersProvider) {
        throw new Error('MetaMask not connected');
      }
      provider = ethersProvider;
    } else {
      throw new Error('No provider available');
    }

    console.log('[BlockchainService] Checking registration for:', walletAddress);

    // Connect to registration contract
    const contract = new ethers.Contract(
      contractAddress,
      REDATIUM_REGISTRY_ABI,
      provider,
    );

    // Query past RedatiumStored events
    const filter = contract.filters.RedatiumStored();
    const events = await contract.queryFilter(filter, 0, 'latest');

    console.log(`[BlockchainService] Found ${events.length} total events`);

    // Check if any event contains registration for this address
    for (const event of events) {
      try {
        const jsonData = event.args?.jsonData;
        if (!jsonData) continue;

        const parsedData = JSON.parse(jsonData);

        if (
          parsedData.type === 'register' &&
          parsedData.address?.toLowerCase() === walletAddress.toLowerCase()
        ) {
          console.log('[BlockchainService] ✅ User is already registered');
          return {isRegistered: true};
        }
      } catch (parseError) {
        // Skip events that can't be parsed
        continue;
      }
    }

    console.log('[BlockchainService] ℹ️  User is not registered');
    return {isRegistered: false};
  } catch (error: any) {
    console.error('[BlockchainService] ❌ Error checking registration:', error.message);
    return {
      isRegistered: false,
      error: error.message || 'Unknown error occurred',
    };
  }
}

/**
 * Register a new user on the blockchain
 *
 * This function creates a registration transaction that stores user data
 * on the blockchain via the registration contract.
 *
 * @param walletAddress - The wallet address to register
 * @param options - Optional configuration
 * @returns Transaction result or error
 *
 * @example
 * const result = await BlockchainService.registerUser(
 *   '0x1234...',
 *   { metaMaskService: metaMaskServiceInstance }
 * );
 *
 * if (result.success) {
 *   console.log('User registered at tx:', result.transactionHash);
 * }
 */
async function registerUser(
  walletAddress: string,
  options: BlockchainOptions = {},
): Promise<BlockchainResult | BlockchainError> {
  try {
    const contractAddress =
      options.contractAddress || CONTRACTS.REGISTRATION_CONTRACT_ADDRESS;

    if (!contractAddress) {
      throw new Error(
        'Registration contract address not configured. Please set REGISTRATION_CONTRACT_ADDRESS in .env',
      );
    }

    console.log('[BlockchainService] Registering user:', walletAddress);

    // Create registration payload
    const registrationData = {
      type: 'register',
      address: walletAddress,
      timestamp: Math.floor(Date.now() / 1000),
    };

    // Use the existing storeRedatiumData function with registration contract
    // IMPORTANT: Use skipWait to return immediately - backend will verify registration
    const result = await storeRedatiumData(registrationData, {
      ...options,
      contractAddress: contractAddress,
      skipWait: true, // Don't wait for blockchain confirmation
    });

    if (result.success) {
      console.log('[BlockchainService] ✅ User registered successfully!');
      console.log('[BlockchainService] Transaction hash:', result.transactionHash);
    }

    return result;
  } catch (error: any) {
    console.error('[BlockchainService] ❌ Error registering user:', error.message);
    return {
      success: false,
      error: error.message || 'Unknown error occurred',
      details: error,
    };
  }
}

/**
 * Blockchain Service singleton
 */
class BlockchainService {
  /**
   * Store data on blockchain
   */
  async storeRedatiumData(
    jsonObject: any,
    options: BlockchainOptions = {},
  ): Promise<BlockchainResult | BlockchainError> {
    return storeRedatiumData(jsonObject, options);
  }

  /**
   * Estimate storage cost
   */
  async estimateStorageCost(
    jsonObject: any,
    options: BlockchainOptions = {},
  ): Promise<GasEstimation> {
    return estimateStorageCost(jsonObject, options);
  }

  /**
   * Check if user is registered on blockchain
   */
  async checkUserRegistration(
    walletAddress: string,
    options: BlockchainOptions = {},
  ): Promise<{isRegistered: boolean; error?: string}> {
    return checkUserRegistration(walletAddress, options);
  }

  /**
   * Register user on blockchain
   */
  async registerUser(
    walletAddress: string,
    options: BlockchainOptions = {},
  ): Promise<BlockchainResult | BlockchainError> {
    return registerUser(walletAddress, options);
  }
}

// Export singleton instance
export default new BlockchainService();
export type {BlockchainOptions, BlockchainResult, BlockchainError, GasEstimation};
