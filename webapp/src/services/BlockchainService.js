/**
 * Blockchain Service
 * Handles writing data to the Ethereum blockchain via RedatiumRegistry contract
 * Adapted from ../blockchain/src/write.js for browser/Vite environment
 */

import { ethers } from 'ethers';
import config, { REDATIUM_REGISTRY_ABI } from '../config/env';

/**
 * Store JSON data on the blockchain
 *
 * This function connects to the user's wallet, converts the JavaScript object
 * to a JSON string, and stores it on-chain via the RedatiumRegistry contract.
 *
 * @param {Object} jsonObject - JavaScript object to store (will be stringified)
 * @param {Object} options - Optional configuration
 * @param {Object} options.provider - Custom ethers provider (optional)
 * @param {Object} options.signer - Custom ethers signer (optional)
 * @param {number} options.gasLimit - Custom gas limit (optional)
 * @param {boolean} options.waitConfirmations - Number of confirmations to wait (default: 1)
 * @param {string} options.contractAddress - Custom contract address to use (optional, defaults to REDATIUM_CONTRACT_ADDRESS)
 *
 * @returns {Promise<Object>} Transaction result with details
 *
 * @throws {Error} If wallet connection fails
 * @throws {Error} If contract address is not configured
 * @throws {Error} If transaction fails
 * @throws {Error} If JSON is too large (>24KB)
 *
 * @example
 * // Basic usage with MetaMask
 * const data = {
 *   type: "data-request-ask",
 *   timestamp: Date.now(),
 *   requestorId: "user-123",
 *   datasetCount: 2,
 *   datasets: [...]
 * };
 *
 * const result = await BlockchainService.storeRedatiumData(data);
 * console.log("Stored at tx:", result.transactionHash);
 */
async function storeRedatiumData(jsonObject, options = {}) {
  try {
    // Determine which contract address to use
    const contractAddress = options.contractAddress || config.REDATIUM_CONTRACT_ADDRESS;

    // Check if contract address is set
    if (!contractAddress) {
      throw new Error(
        'Contract address not configured. Please set VITE_REDATIUM_CONTRACT_ADDRESS in .env file'
      );
    }

    // Step 1: Connect to wallet and get provider/signer
    let provider, signer;

    if (options.signer) {
      // Use provided signer
      signer = options.signer;
      provider = signer.provider;
    } else if (options.provider) {
      // Use provided provider and get signer from it
      provider = options.provider;
      signer = await provider.getSigner();
    } else {
      // Default: Connect to browser wallet (MetaMask)
      if (typeof window === 'undefined' || !window.ethereum) {
        throw new Error(
          'No Web3 wallet detected. Please install MetaMask or connect your wallet.'
        );
      }

      provider = new ethers.BrowserProvider(window.ethereum);

      // Request account access
      await provider.send("eth_requestAccounts", []);

      signer = await provider.getSigner();
    }

    // Step 2: Get user's address
    const senderAddress = await signer.getAddress();
    console.log('[BlockchainService] Connected wallet:', senderAddress);

    // Step 3: Validate and stringify JSON object
    if (typeof jsonObject !== 'object' || jsonObject === null) {
      throw new Error('Input must be a valid JavaScript object');
    }

    let jsonString;
    try {
      jsonString = JSON.stringify(jsonObject);
    } catch (error) {
      throw new Error(`Failed to stringify JSON: ${error.message}`);
    }

    // Check size (approximate gas limit check)
    const sizeInBytes = new TextEncoder().encode(jsonString).length;
    const sizeInKB = sizeInBytes / 1024;

    console.log(`[BlockchainService] JSON size: ${sizeInKB.toFixed(2)} KB (${sizeInBytes} bytes)`);

    if (sizeInBytes > 24 * 1024) {
      throw new Error(
        `JSON data too large (${sizeInKB.toFixed(2)} KB). Maximum is ~24 KB. Consider using IPFS for large data.`
      );
    }

    if (sizeInBytes > 10 * 1024) {
      console.warn(
        `[BlockchainService] ⚠️  Warning: Large JSON (${sizeInKB.toFixed(2)} KB) will consume significant gas.`
      );
    }

    // Step 4: Connect to contract
    const contract = new ethers.Contract(
      contractAddress,
      REDATIUM_REGISTRY_ABI,
      signer
    );

    // Step 5: Estimate gas
    let gasEstimate;
    try {
      gasEstimate = await contract.storeRedatium.estimateGas(jsonString);
      console.log(`[BlockchainService] Estimated gas: ${gasEstimate.toString()}`);
    } catch (error) {
      console.warn('[BlockchainService] Could not estimate gas:', error.message);
      gasEstimate = null;
    }

    // Step 6: Prepare transaction options
    const txOptions = {};
    if (options.gasLimit) {
      txOptions.gasLimit = options.gasLimit;
    } else if (gasEstimate) {
      // Add 20% buffer to gas estimate
      txOptions.gasLimit = (gasEstimate * 120n) / 100n;
    }

    // Step 7: Send transaction
    console.log('[BlockchainService] Sending transaction...');
    const tx = await contract.storeRedatium(jsonString, txOptions);
    console.log('[BlockchainService] Transaction sent:', tx.hash);

    // Step 8: Wait for confirmation
    const confirmations = options.waitConfirmations || 1;
    console.log(`[BlockchainService] Waiting for ${confirmations} confirmation(s)...`);
    const receipt = await tx.wait(confirmations);

    // Step 9: Parse event from receipt
    let eventData = null;
    if (receipt.logs && receipt.logs.length > 0) {
      try {
        // Find RedatiumStored event
        const eventLog = receipt.logs.find(log => {
          try {
            const parsed = contract.interface.parseLog({
              topics: [...log.topics],
              data: log.data
            });
            return parsed && parsed.name === 'RedatiumStored';
          } catch {
            return false;
          }
        });

        if (eventLog) {
          const parsed = contract.interface.parseLog({
            topics: [...eventLog.topics],
            data: eventLog.data
          });

          eventData = {
            sender: parsed.args.sender,
            timestamp: Number(parsed.args.timestamp),
            dataType: parsed.args.dataType,
            jsonData: parsed.args.jsonData
          };
        }
      } catch (error) {
        console.warn('[BlockchainService] Could not parse event:', error.message);
      }
    }

    // Step 10: Return result
    const result = {
      success: true,
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      senderAddress: senderAddress,
      timestamp: eventData ? eventData.timestamp : Math.floor(Date.now() / 1000),
      gasUsed: receipt.gasUsed.toString(),
      effectiveGasPrice: receipt.effectiveGasPrice ? receipt.effectiveGasPrice.toString() : null,
      event: eventData
    };

    console.log('[BlockchainService] ✅ Data stored successfully!');
    console.log('[BlockchainService] Transaction hash:', result.transactionHash);
    console.log('[BlockchainService] Block number:', result.blockNumber);
    console.log('[BlockchainService] Gas used:', result.gasUsed);

    return result;

  } catch (error) {
    // Enhanced error handling
    let errorMessage = error.message;
    let errorCode = error.code;

    // User rejected transaction
    if (errorCode === 'ACTION_REJECTED' || errorMessage.includes('user rejected')) {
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

    console.error('[BlockchainService] ❌ Error storing data:', errorMessage);

    return {
      success: false,
      error: errorMessage,
      errorCode: errorCode,
      details: error
    };
  }
}

/**
 * Helper function to estimate gas cost in ETH
 *
 * @param {Object} jsonObject - JavaScript object to estimate for
 * @param {Object} options - Optional configuration
 * @returns {Promise<Object>} Gas estimation details
 */
async function estimateStorageCost(jsonObject, options = {}) {
  try {
    if (!config.REDATIUM_CONTRACT_ADDRESS) {
      throw new Error('Contract address not configured');
    }

    // Get provider
    let provider;
    if (options.provider) {
      provider = options.provider;
    } else if (typeof window !== 'undefined' && window.ethereum) {
      provider = new ethers.BrowserProvider(window.ethereum);
    } else {
      throw new Error('No provider available');
    }

    // Stringify JSON
    const jsonString = JSON.stringify(jsonObject);
    const sizeInBytes = new TextEncoder().encode(jsonString).length;
    const sizeInKB = sizeInBytes / 1024;

    // Get signer for gas estimation
    const signer = await provider.getSigner();

    // Connect to contract
    const contract = new ethers.Contract(
      config.REDATIUM_CONTRACT_ADDRESS,
      REDATIUM_REGISTRY_ABI,
      signer
    );

    // Estimate gas
    const gasEstimate = await contract.storeRedatium.estimateGas(jsonString);

    // Get current gas price
    const feeData = await provider.getFeeData();
    const gasPrice = feeData.gasPrice;

    // Calculate cost in wei and ETH
    const costInWei = gasEstimate * gasPrice;
    const costInEth = ethers.formatEther(costInWei);

    return {
      sizeInBytes,
      sizeInKB: sizeInKB.toFixed(2),
      gasEstimate: gasEstimate.toString(),
      gasPrice: gasPrice.toString(),
      gasPriceGwei: ethers.formatUnits(gasPrice, 'gwei'),
      costInWei: costInWei.toString(),
      costInEth: costInEth,
      estimatedCostUSD: null // Would need ETH price feed
    };

  } catch (error) {
    throw new Error(`Failed to estimate cost: ${error.message}`);
  }
}

/**
 * Check if a user is registered on the blockchain
 *
 * @param {string} walletAddress - User's wallet address
 * @param {Object} options - Optional configuration
 * @returns {Promise<Object>} { isRegistered: boolean, error?: string }
 */
async function checkUserRegistration(walletAddress, options = {}) {
  try {
    if (!config.REGISTRATION_CONTRACT_ADDRESS) {
      console.warn('[BlockchainService] Registration contract address not configured');
      return { isRegistered: false, error: 'Registration contract not configured' };
    }

    // Get provider
    let provider;
    if (options.provider) {
      provider = options.provider;
    } else if (typeof window !== 'undefined' && window.ethereum) {
      provider = new ethers.BrowserProvider(window.ethereum);
    } else {
      throw new Error('No provider available');
    }

    console.log(`[BlockchainService] Checking registration for address: ${walletAddress}`);

    // Connect to registration contract
    const contract = new ethers.Contract(
      config.REGISTRATION_CONTRACT_ADDRESS,
      REDATIUM_REGISTRY_ABI,
      provider
    );

    // Query past RedatiumStored events
    const filter = contract.filters.RedatiumStored();

    // Query events from block 0 to latest
    console.log('[BlockchainService] Querying past events...');
    const events = await contract.queryFilter(filter, 0, 'latest');

    console.log(`[BlockchainService] Found ${events.length} total events`);

    // Check if any event contains registration for this address
    for (const event of events) {
      try {
        const jsonData = event.args.jsonData;
        const parsedData = JSON.parse(jsonData);

        if (parsedData.type === 'register' &&
            parsedData.address &&
            parsedData.address.toLowerCase() === walletAddress.toLowerCase()) {
          console.log('[BlockchainService] ✅ User is registered!');
          return { isRegistered: true };
        }
      } catch (parseError) {
        // Skip events that can't be parsed
        continue;
      }
    }

    console.log('[BlockchainService] ❌ User is NOT registered');
    return { isRegistered: false };

  } catch (error) {
    console.error('[BlockchainService] Error checking registration:', error);
    return {
      isRegistered: false,
      error: error.message || 'Failed to check registration'
    };
  }
}

/**
 * Register a user on the blockchain
 *
 * @param {string} walletAddress - User's wallet address to register
 * @param {Object} options - Optional configuration
 * @returns {Promise<Object>} Transaction result
 */
async function registerUser(walletAddress, options = {}) {
  try {
    if (!config.REGISTRATION_CONTRACT_ADDRESS) {
      throw new Error(
        'Registration contract address not configured. Please set VITE_REGISTRATION_CONTRACT_ADDRESS in .env file'
      );
    }

    console.log(`[BlockchainService] Registering user: ${walletAddress}`);

    // Create registration payload
    const registrationData = {
      type: 'register',
      address: walletAddress,
      timestamp: Math.floor(Date.now() / 1000)
    };

    // Get provider and signer
    let provider, signer;

    if (options.signer) {
      signer = options.signer;
      provider = signer.provider;
    } else if (options.provider) {
      provider = options.provider;
      signer = await provider.getSigner();
    } else {
      if (typeof window === 'undefined' || !window.ethereum) {
        throw new Error('No Web3 wallet detected. Please install MetaMask.');
      }
      provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      signer = await provider.getSigner();
    }

    // Stringify registration data
    const jsonString = JSON.stringify(registrationData);

    // Connect to registration contract
    const contract = new ethers.Contract(
      config.REGISTRATION_CONTRACT_ADDRESS,
      REDATIUM_REGISTRY_ABI,
      signer
    );

    // Estimate gas
    let gasEstimate;
    try {
      gasEstimate = await contract.storeRedatium.estimateGas(jsonString);
      console.log(`[BlockchainService] Estimated gas: ${gasEstimate.toString()}`);
    } catch (error) {
      console.warn('[BlockchainService] Could not estimate gas:', error.message);
      gasEstimate = null;
    }

    // Prepare transaction options
    const txOptions = {};
    if (options.gasLimit) {
      txOptions.gasLimit = options.gasLimit;
    } else if (gasEstimate) {
      txOptions.gasLimit = (gasEstimate * 120n) / 100n;
    }

    // Send transaction
    console.log('[BlockchainService] Sending registration transaction...');
    const tx = await contract.storeRedatium(jsonString, txOptions);
    console.log('[BlockchainService] Transaction sent:', tx.hash);

    // Wait for confirmation
    const confirmations = options.waitConfirmations || 1;
    console.log(`[BlockchainService] Waiting for ${confirmations} confirmation(s)...`);
    const receipt = await tx.wait(confirmations);

    console.log('[BlockchainService] ✅ User registered successfully!');
    console.log('[BlockchainService] Transaction hash:', receipt.hash);

    return {
      success: true,
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString()
    };

  } catch (error) {
    // Enhanced error handling
    let errorMessage = error.message;
    let errorCode = error.code;

    if (errorCode === 'ACTION_REJECTED' || errorMessage.includes('user rejected')) {
      errorMessage = 'Registration cancelled by user';
    } else if (errorMessage.includes('insufficient funds')) {
      errorMessage = 'Insufficient ETH balance for gas fees';
    } else if (errorMessage.includes('network')) {
      errorMessage = 'Network error. Please check your connection and try again.';
    }

    console.error('[BlockchainService] ❌ Registration failed:', errorMessage);

    return {
      success: false,
      error: errorMessage,
      errorCode: errorCode,
      details: error
    };
  }
}

// Blockchain Service singleton
class BlockchainService {
  /**
   * Store data on blockchain
   */
  async storeRedatiumData(jsonObject, options = {}) {
    return storeRedatiumData(jsonObject, options);
  }

  /**
   * Estimate storage cost
   */
  async estimateStorageCost(jsonObject, options = {}) {
    return estimateStorageCost(jsonObject, options);
  }

  /**
   * Check if user is registered on blockchain
   */
  async checkUserRegistration(walletAddress, options = {}) {
    return checkUserRegistration(walletAddress, options);
  }

  /**
   * Register user on blockchain
   */
  async registerUser(walletAddress, options = {}) {
    return registerUser(walletAddress, options);
  }
}

// Export singleton instance
export default new BlockchainService();
