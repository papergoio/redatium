// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title RedatiumRegistry
 * @dev Simple Ethereum-based system for storing JSON data on-chain
 *
 * This contract provides a straightforward way to store JSON data on-chain
 * with easy retrieval by type identifier "redatium". All data is public and
 * permanent once stored.
 *
 * KEY FEATURES:
 * - Simple JSON data storage via events
 * - Automatic timestamping
 * - Sender tracking (immutable proof of origin)
 * - Gas-efficient event-based storage
 * - No authorization required (permissionless)
 *
 * USE CASES:
 * - Data provenance tracking
 * - Immutable record keeping
 * - Decentralized data registry
 * - Audit trails
 * - Public data storage
 */
contract RedatiumRegistry {

    // ============================================================
    // STATE VARIABLES
    // ============================================================

    /**
     * @dev Counter for total number of stored entries
     * Useful for tracking registry growth
     */
    uint256 private eventCount;

    // ============================================================
    // EVENTS
    // ============================================================

    /**
     * @dev Emitted when JSON data is stored on-chain
     *
     * @param sender Address that submitted the data (msg.sender)
     * @param timestamp Block timestamp when data was stored
     * @param dataType Type identifier (always "redatium")
     * @param jsonData JSON string data being stored
     *
     * INDEXED PARAMETERS: sender, timestamp
     * These allow efficient filtering when querying events
     *
     * GAS COST:
     * ~375 gas base + ~8 gas per byte of jsonData
     * Example: 1KB JSON = ~8,375 gas + 21,000 base = ~30,000 gas total
     */
    event RedatiumStored(
        address indexed sender,
        uint256 indexed timestamp,
        string dataType,
        string jsonData
    );

    // ============================================================
    // CONSTRUCTOR
    // ============================================================

    /**
     * @dev Contract constructor
     * No parameters needed - contract is fully permissionless
     */
    constructor() {
        eventCount = 0;
    }

    // ============================================================
    // MAIN STORAGE FUNCTION
    // ============================================================

    /**
     * @dev Stores JSON data on-chain via event emission
     *
     * This function allows anyone to store JSON data permanently on-chain.
     * Data is stored via event emission, which is gas-efficient and easily
     * queryable using standard Ethereum event logs.
     *
     * @param jsonData JSON string to store (should be valid JSON)
     *
     * REQUIREMENTS:
     * - jsonData cannot be empty
     * - Caller pays gas fees (no ETH transfer required)
     * - Recommended: Keep JSON under 10KB for reasonable gas costs
     * - Maximum: ~24KB per transaction (block gas limit constraint)
     *
     * BEHAVIOR:
     * - Automatically sets sender to msg.sender
     * - Automatically sets timestamp to block.timestamp
     * - Automatically sets dataType to "redatium"
     * - Increments event counter
     * - Emits RedatiumStored event
     *
     * SECURITY:
     * - All data is PUBLIC and PERMANENT
     * - Never store private or sensitive information
     * - Data cannot be edited or deleted once stored
     * - Sender address is cryptographically verified (cannot be forged)
     *
     * GAS OPTIMIZATION:
     * - Uses events instead of storage (much cheaper)
     * - No unnecessary state changes
     * - Minimal computation overhead
     *
     * USAGE EXAMPLE (JavaScript/ethers.js):
     * const data = JSON.stringify({ title: "My Data", content: "..." });
     * const tx = await contract.storeRedatium(data);
     * await tx.wait();
     */
    function storeRedatium(string memory jsonData) public {
        // Validate that jsonData is not empty
        require(bytes(jsonData).length > 0, "JSON data cannot be empty");

        // Increment counter
        eventCount++;

        // Emit event with current timestamp and sender
        // dataType is hardcoded to "redatium" as per specification
        emit RedatiumStored(
            msg.sender,
            block.timestamp,
            "redatium",
            jsonData
        );
    }

    // ============================================================
    // HELPER FUNCTIONS (VIEW)
    // ============================================================

    /**
     * @dev Returns total number of events emitted
     *
     * This can be useful for:
     * - Tracking registry growth
     * - Pagination when querying events
     * - Statistics and analytics
     *
     * @return uint256 Total number of RedatiumStored events emitted
     *
     * USAGE EXAMPLE:
     * const count = await contract.getEventCount();
     * console.log(`Total stored entries: ${count}`);
     */
    function getEventCount() public view returns (uint256) {
        return eventCount;
    }

    // ============================================================
    // GAS OPTIMIZATION NOTES
    // ============================================================

    /**
     * GAS COST BREAKDOWN (approximate):
     * - Base transaction cost: 21,000 gas
     * - Event emission overhead: ~375 gas
     * - Event data (per byte): ~8 gas
     * - State update (counter): ~5,000 gas
     *
     * TOTAL FOR 1KB JSON: ~30,000 gas
     * TOTAL FOR 5KB JSON: ~70,000 gas
     * TOTAL FOR 10KB JSON: ~130,000 gas
     *
     * At gas price of 30 gwei:
     * - 1KB: ~$0.05-$0.20 (depending on ETH price)
     * - 5KB: ~$0.25-$1.00
     * - 10KB: ~$0.50-$2.00
     *
     * RECOMMENDATIONS:
     * - Keep JSON under 10KB for reasonable costs
     * - Compress JSON if possible (remove whitespace)
     * - Consider IPFS for large data (store hash on-chain)
     * - Use during low gas price periods
     */

    // ============================================================
    // SECURITY CONSIDERATIONS
    // ============================================================

    /**
     * SECURITY FEATURES:
     * 1. Input Validation: Empty data rejected
     * 2. Immutable Sender: msg.sender cannot be forged
     * 3. Immutable Timestamp: block.timestamp is consensus-verified
     * 4. No Authorization: Anyone can store (by design)
     * 5. No Private Data: All data is public (by design)
     *
     * WARNINGS:
     * ⚠️ ALL DATA IS PUBLIC - Never store:
     *    - Private keys or passwords
     *    - Personal identifying information
     *    - Sensitive business data
     *    - Any confidential information
     *
     * ⚠️ ALL DATA IS PERMANENT - Cannot:
     *    - Edit stored data
     *    - Delete stored data
     *    - Hide stored data
     *
     * ⚠️ NO SIZE VALIDATION - Caller responsible for:
     *    - Keeping data under gas limits
     *    - Validating JSON format
     *    - Managing storage costs
     *
     * BEST PRACTICES:
     * ✓ Validate JSON format before submitting
     * ✓ Estimate gas costs before submission
     * ✓ Consider data size vs. gas cost tradeoff
     * ✓ Use consistent JSON schema for easier querying
     * ✓ Include version number in JSON for future compatibility
     */
}
