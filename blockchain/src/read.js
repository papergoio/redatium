/**
 * Redatium Read Interface
 *
 * This module provides functionality to retrieve JSON data from the blockchain
 * by querying RedatiumStored events from the RedatiumRegistry smart contract.
 *
 * Requirements:
 * - ethers.js v6.x
 * - Ethereum RPC provider (no wallet needed for reading)
 */

const { ethers } = require('ethers');
const {
  REDATIUM_REGISTRY_ABI,
  REDATIUM_CONTRACT_ADDRESS,
  RPC_URL,
  validateConfig
} = require('./config');

/**
 * Retrieve all Redatium data from the blockchain
 *
 * This function queries the RedatiumRegistry contract for all RedatiumStored events
 * and returns the parsed data. No wallet connection is required (read-only operation).
 *
 * @param {Object} options - Query options
 * @param {number|string} options.fromBlock - Starting block ("earliest" or block number)
 * @param {number|string} options.toBlock - Ending block ("latest" or block number)
 * @param {string} options.senderAddress - Filter by specific sender address (optional)
 * @param {number} options.limit - Limit number of results (optional)
 * @param {Object} options.provider - Custom ethers provider (optional)
 *
 * @returns {Promise<Array<Object>>} Array of data objects
 *
 * @throws {Error} If contract address is not configured
 * @throws {Error} If RPC connection fails
 * @throws {Error} If event query fails
 *
 * @example
 * // Get all redatium data
 * const allData = await getAllRedatiumData({});
 *
 * @example
 * // Get data from specific address
 * const userData = await getAllRedatiumData({
 *   senderAddress: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb"
 * });
 *
 * @example
 * // Get recent data (last 1000 blocks)
 * const recentData = await getAllRedatiumData({
 *   fromBlock: "latest",
 *   toBlock: "latest"
 * });
 *
 * @example
 * // Get data with limit
 * const limitedData = await getAllRedatiumData({
 *   limit: 10
 * });
 */
async function getAllRedatiumData(options = {}) {
  try {
    // Validate configuration
    validateConfig();

    // Check if contract address is set
    if (!REDATIUM_CONTRACT_ADDRESS) {
      throw new Error(
        'Contract address not configured. Please set REDATIUM_CONTRACT_ADDRESS in .env or config.js'
      );
    }

    // Step 1: Get provider (read-only, no wallet needed)
    let provider;

    if (options.provider) {
      provider = options.provider;
    } else {
      // Use configured RPC URL
      if (!RPC_URL || RPC_URL.includes('YOUR_API_KEY')) {
        throw new Error(
          'RPC URL not configured. Please set ALCHEMY_API_URL or RPC_URL in .env file.'
        );
      }
      provider = new ethers.JsonRpcProvider(RPC_URL);
    }

    // Step 2: Connect to contract (read-only)
    const contract = new ethers.Contract(
      REDATIUM_CONTRACT_ADDRESS,
      REDATIUM_REGISTRY_ABI,
      provider
    );

    // Step 3: Prepare query filters
    const fromBlock = options.fromBlock || 'earliest';
    const toBlock = options.toBlock || 'latest';

    // Build event filter
    const filter = contract.filters.RedatiumStored();

    // Add sender filter if specified
    if (options.senderAddress) {
      // Validate address
      if (!ethers.isAddress(options.senderAddress)) {
        throw new Error(`Invalid sender address: ${options.senderAddress}`);
      }
      filter.topics[1] = ethers.zeroPadValue(options.senderAddress.toLowerCase(), 32);
    }

    console.log('Querying events...');
    console.log('From block:', fromBlock);
    console.log('To block:', toBlock);
    if (options.senderAddress) {
      console.log('Sender filter:', options.senderAddress);
    }

    // Step 4: Handle block range for large queries
    let events = [];

    // For "latest" fromBlock, calculate actual block range
    let actualFromBlock = fromBlock;
    if (fromBlock === "latest") {
      const latestBlock = await provider.getBlockNumber();
      actualFromBlock = Math.max(0, latestBlock - 1000); // Last 1000 blocks
      console.log(`Resolved "latest" to blocks ${actualFromBlock} - ${toBlock}`);
    }

    try {
      // Query events with filter
      events = await contract.queryFilter(
        filter,
        actualFromBlock,
        toBlock
      );
    } catch (error) {
      // If query is too large, try pagination
      if (error.message.includes('query') || error.message.includes('timeout') || error.message.includes('limit')) {
        console.warn('Large query detected, using pagination...');
        events = await queryEventsWithPagination(
          contract,
          filter,
          actualFromBlock,
          toBlock,
          provider
        );
      } else {
        throw error;
      }
    }

    console.log(`Found ${events.length} event(s)`);

    // Step 5: Parse events into structured data
    const results = [];

    for (const event of events) {
      try {
        // Parse event arguments
        const args = event.args;

        // Get block details for timestamp verification
        let block = null;
        try {
          block = await provider.getBlock(event.blockNumber);
        } catch (error) {
          console.warn(`Could not fetch block ${event.blockNumber}:`, error.message);
        }

        // Parse JSON data
        let parsedData = null;
        try {
          parsedData = JSON.parse(args.jsonData);
        } catch (error) {
          console.warn('Could not parse JSON from event:', error.message);
          parsedData = { _raw: args.jsonData, _parseError: error.message };
        }

        // Build result object
        const result = {
          sender: args.sender,
          timestamp: Number(args.timestamp),
          blockNumber: event.blockNumber,
          transactionHash: event.transactionHash,
          dataType: args.dataType,
          data: parsedData,
          blockTimestamp: block ? Number(block.timestamp) : null
        };

        results.push(result);

      } catch (error) {
        console.warn('Error processing event:', error.message);
        // Continue processing other events
      }
    }

    // Step 6: Apply limit if specified
    let finalResults = results;
    if (options.limit && options.limit > 0) {
      finalResults = results.slice(0, options.limit);
      console.log(`Applied limit: returning ${finalResults.length} of ${results.length} results`);
    }

    // Step 7: Sort by timestamp (newest first)
    finalResults.sort((a, b) => b.timestamp - a.timestamp);

    console.log(`✅ Retrieved ${finalResults.length} Redatium entries`);

    return finalResults;

  } catch (error) {
    console.error('❌ Error retrieving data:', error.message);
    throw error;
  }
}

/**
 * Query events with automatic pagination for large block ranges
 *
 * @private
 * @param {Contract} contract - Ethers contract instance
 * @param {Object} filter - Event filter
 * @param {number|string} fromBlock - Starting block
 * @param {number|string} toBlock - Ending block
 * @param {Provider} provider - Ethers provider
 * @returns {Promise<Array>} All events
 */
async function queryEventsWithPagination(contract, filter, fromBlock, toBlock, provider) {
  const BATCH_SIZE = 2000; // Query 2000 blocks at a time
  const allEvents = [];

  // Get actual block numbers
  let startBlock = fromBlock === 'earliest' ? 0 : fromBlock;
  let endBlock = toBlock === 'latest' ? await provider.getBlockNumber() : toBlock;

  console.log(`Paginating query from block ${startBlock} to ${endBlock}`);

  // Query in batches
  for (let currentBlock = startBlock; currentBlock <= endBlock; currentBlock += BATCH_SIZE) {
    const batchEnd = Math.min(currentBlock + BATCH_SIZE - 1, endBlock);

    console.log(`Querying blocks ${currentBlock} to ${batchEnd}...`);

    try {
      const events = await contract.queryFilter(filter, currentBlock, batchEnd);
      allEvents.push(...events);
      console.log(`Found ${events.length} events in this batch`);
    } catch (error) {
      console.warn(`Failed to query blocks ${currentBlock}-${batchEnd}:`, error.message);
      // Continue with next batch
    }

    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log(`Pagination complete: ${allEvents.length} total events`);
  return allEvents;
}

/**
 * Get total count of stored entries
 *
 * @param {Object} options - Options
 * @param {Object} options.provider - Custom provider (optional)
 * @returns {Promise<number>} Total count
 */
async function getEventCount(options = {}) {
  try {
    validateConfig();

    if (!REDATIUM_CONTRACT_ADDRESS) {
      throw new Error('Contract address not configured');
    }

    // Get provider
    let provider;
    if (options.provider) {
      provider = options.provider;
    } else {
      provider = new ethers.JsonRpcProvider(RPC_URL);
    }

    // Connect to contract
    const contract = new ethers.Contract(
      REDATIUM_CONTRACT_ADDRESS,
      REDATIUM_REGISTRY_ABI,
      provider
    );

    // Call getEventCount function
    const count = await contract.getEventCount();

    return Number(count);

  } catch (error) {
    console.error('Error getting event count:', error.message);
    throw error;
  }
}

/**
 * Get Redatium data by sender address
 *
 * Convenience function that filters by sender address
 *
 * @param {string} senderAddress - Ethereum address to filter by
 * @param {Object} options - Additional options
 * @returns {Promise<Array<Object>>} Filtered results
 */
async function getRedatiumDataBySender(senderAddress, options = {}) {
  return getAllRedatiumData({
    ...options,
    senderAddress
  });
}

/**
 * Get recent Redatium data (last N blocks)
 *
 * Convenience function for getting recent data
 *
 * @param {number} blockCount - Number of recent blocks to query (default: 1000)
 * @param {Object} options - Additional options
 * @returns {Promise<Array<Object>>} Recent results
 */
async function getRecentRedatiumData(blockCount = 1000, options = {}) {
  const provider = options.provider || new ethers.JsonRpcProvider(RPC_URL);
  const latestBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, latestBlock - blockCount);

  return getAllRedatiumData({
    ...options,
    fromBlock,
    toBlock: 'latest'
  });
}

/**
 * Search Redatium data by content
 *
 * Retrieves all data and filters by JSON content (client-side filtering)
 *
 * @param {Function} filterFn - Filter function to apply to each data object
 * @param {Object} options - Additional options
 * @returns {Promise<Array<Object>>} Filtered results
 *
 * @example
 * // Find all entries with specific title
 * const results = await searchRedatiumData(
 *   (entry) => entry.data.title === "My Title"
 * );
 *
 * @example
 * // Find entries with version > 1
 * const results = await searchRedatiumData(
 *   (entry) => entry.data.metadata?.version > 1
 * );
 */
async function searchRedatiumData(filterFn, options = {}) {
  const allData = await getAllRedatiumData(options);
  return allData.filter(filterFn);
}

module.exports = {
  getAllRedatiumData,
  getEventCount,
  getRedatiumDataBySender,
  getRecentRedatiumData,
  searchRedatiumData
};
