/**
 * Redatium Write Interface
 *
 * This module provides functionality to store JSON data on-chain
 * using the RedatiumRegistry smart contract.
 *
 * Requirements:
 * - ethers.js v6.x
 * - Web3 wallet (MetaMask, WalletConnect, etc.)
 * - User must have ETH for gas fees
 */

const { ethers } = require('ethers');
const {
  REDATIUM_REGISTRY_ABI,
  REDATIUM_CONTRACT_ADDRESS,
  validateConfig
} = require('./config');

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
 *   title: "My Data",
 *   content: "Some content here",
 *   metadata: { version: 1 }
 * };
 *
 * const result = await storeRedatiumData(data);
 * console.log("Stored at tx:", result.transactionHash);
 *
 * @example
 * // With custom provider
 * const provider = new ethers.BrowserProvider(window.ethereum);
 * const result = await storeRedatiumData(data, { provider });
 *
 * @example
 * // With gas limit
 * const result = await storeRedatiumData(data, {
 *   gasLimit: 150000
 * });
 */
async function storeRedatiumData(jsonObject, options = {}) {
  try {
    // Validate configuration
    validateConfig();

    // Check if contract address is set
    if (!REDATIUM_CONTRACT_ADDRESS) {
      throw new Error(
        'Contract address not configured. Please set REDATIUM_CONTRACT_ADDRESS in .env or config.js'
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
          'No Web3 wallet detected. Please install MetaMask or provide a custom provider/signer.'
        );
      }

      provider = new ethers.BrowserProvider(window.ethereum);

      // Request account access
      await provider.send("eth_requestAccounts", []);

      signer = await provider.getSigner();
    }

    // Step 2: Get user's address
    const senderAddress = await signer.getAddress();
    console.log('Connected wallet:', senderAddress);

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

    console.log(`JSON size: ${sizeInKB.toFixed(2)} KB (${sizeInBytes} bytes)`);

    if (sizeInBytes > 24 * 1024) {
      throw new Error(
        `JSON data too large (${sizeInKB.toFixed(2)} KB). Maximum is ~24 KB. Consider using IPFS for large data.`
      );
    }

    if (sizeInBytes > 10 * 1024) {
      console.warn(
        `⚠️  Warning: Large JSON (${sizeInKB.toFixed(2)} KB) will consume significant gas. Estimated cost: $${(sizeInKB * 0.1).toFixed(2)} - $${(sizeInKB * 0.2).toFixed(2)}`
      );
    }

    // Step 4: Connect to contract
    const contract = new ethers.Contract(
      REDATIUM_CONTRACT_ADDRESS,
      REDATIUM_REGISTRY_ABI,
      signer
    );

    // Step 5: Estimate gas
    let gasEstimate;
    try {
      gasEstimate = await contract.storeRedatium.estimateGas(jsonString);
      console.log(`Estimated gas: ${gasEstimate.toString()}`);
    } catch (error) {
      console.warn('Could not estimate gas:', error.message);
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
    console.log('Sending transaction...');
    const tx = await contract.storeRedatium(jsonString, txOptions);
    console.log('Transaction sent:', tx.hash);

    // Step 8: Wait for confirmation
    const confirmations = options.waitConfirmations || 1;
    console.log(`Waiting for ${confirmations} confirmation(s)...`);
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
        console.warn('Could not parse event:', error.message);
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

    console.log('✅ Data stored successfully!');
    console.log('Transaction hash:', result.transactionHash);
    console.log('Block number:', result.blockNumber);
    console.log('Gas used:', result.gasUsed);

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

    console.error('❌ Error storing data:', errorMessage);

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
    validateConfig();

    if (!REDATIUM_CONTRACT_ADDRESS) {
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
      REDATIUM_CONTRACT_ADDRESS,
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

module.exports = {
  storeRedatiumData,
  estimateStorageCost
};
