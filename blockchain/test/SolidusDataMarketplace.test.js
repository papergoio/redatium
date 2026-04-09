const { expect } = require("chai");
const { ethers } = require("hardhat");

/**
 * Test Suite for SolidusDataMarketplace Smart Contract
 *
 * This test suite covers:
 * 1. Contract deployment
 * 2. Meta-transaction recording with signature verification
 * 3. Nonce management and replay attack prevention
 * 4. Input validation
 * 5. Event emission
 * 6. Edge cases and error scenarios
 */

describe("SolidusDataMarketplace", function () {
  // Test fixtures
  let marketplace;
  let owner, buyer, seller, otherAccount;
  let ownerAddress, buyerAddress, sellerAddress;

  /**
   * Before each test, deploy a fresh contract instance
   * This ensures tests are independent and don't affect each other
   */
  beforeEach(async function () {
    // Get test accounts from Hardhat
    [owner, buyer, seller, otherAccount] = await ethers.getSigners();

    // Store addresses for convenience
    ownerAddress = await owner.getAddress();
    buyerAddress = await buyer.getAddress();
    sellerAddress = await seller.getAddress();

    // Deploy contract with owner as platform wallet
    const SolidusMarketplace = await ethers.getContractFactory("SolidusDataMarketplace");
    marketplace = await SolidusMarketplace.deploy(ownerAddress);
    await marketplace.waitForDeployment();
  });

  // ============================================================
  // DEPLOYMENT TESTS
  // ============================================================

  describe("Deployment", function () {
    it("Should set the correct platform wallet", async function () {
      expect(await marketplace.platformWallet()).to.equal(ownerAddress);
    });

    it("Should initialize with zero nonces for all users", async function () {
      expect(await marketplace.getNonce(buyerAddress)).to.equal(0);
      expect(await marketplace.getNonce(sellerAddress)).to.equal(0);
    });

    it("Should reject deployment with zero address", async function () {
      const SolidusMarketplace = await ethers.getContractFactory("SolidusDataMarketplace");
      await expect(
        SolidusMarketplace.deploy(ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid platform wallet address");
    });
  });

  // ============================================================
  // TRANSACTION RECORDING TESTS
  // ============================================================

  describe("Recording Data Transactions", function () {
    /**
     * Helper function to create a valid signature for testing
     * This mimics what the frontend will do
     */
    async function createSignature(signer, transactionId, datasetHash, buyerAddr, sellerAddr, amount, nonce) {
      // Create message hash (same as contract's getMessageHash)
      const messageHash = ethers.solidityPackedKeccak256(
        ["bytes32", "bytes32", "address", "address", "uint256", "uint256"],
        [transactionId, datasetHash, buyerAddr, sellerAddr, amount, nonce]
      );

      // Sign the message hash
      const signature = await signer.signMessage(ethers.getBytes(messageHash));
      return signature;
    }

    it("Should successfully record a valid transaction", async function () {
      // Prepare test data
      const transactionId = ethers.encodeBytes32String("tx-001");
      const datasetHash = ethers.encodeBytes32String("dataset-123");
      const amount = ethers.parseEther("1.5");
      const nonce = 0;

      // Create signature from buyer
      const signature = await createSignature(
        buyer,
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        nonce
      );

      // Record transaction
      const tx = await marketplace.recordDataTransaction(
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        nonce,
        signature
      );

      // Wait for transaction to be mined
      await tx.wait();

      // Verify transaction was marked as processed
      expect(await marketplace.isProcessed(transactionId)).to.equal(true);

      // Verify nonce was incremented
      expect(await marketplace.getNonce(buyerAddress)).to.equal(1);
    });

    it("Should emit DataTransactionRecorded event", async function () {
      const transactionId = ethers.encodeBytes32String("tx-002");
      const datasetHash = ethers.encodeBytes32String("dataset-456");
      const amount = ethers.parseEther("2.0");
      const nonce = 0;

      const signature = await createSignature(
        buyer,
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        nonce
      );

      // Check that event is emitted with correct parameters
      await expect(
        marketplace.recordDataTransaction(
          transactionId,
          datasetHash,
          buyerAddress,
          sellerAddress,
          amount,
          nonce,
          signature
        )
      )
        .to.emit(marketplace, "DataTransactionRecorded")
        .withArgs(
          transactionId,
          datasetHash,
          buyerAddress,
          sellerAddress,
          amount,
          (timestamp) => timestamp > 0, // Any valid timestamp
          nonce
        );
    });

    it("Should increment nonce after each transaction", async function () {
      const datasetHash = ethers.encodeBytes32String("dataset-789");
      const amount = ethers.parseEther("1.0");

      // First transaction (nonce 0)
      const tx1Id = ethers.encodeBytes32String("tx-003");
      const sig1 = await createSignature(buyer, tx1Id, datasetHash, buyerAddress, sellerAddress, amount, 0);
      await marketplace.recordDataTransaction(tx1Id, datasetHash, buyerAddress, sellerAddress, amount, 0, sig1);
      expect(await marketplace.getNonce(buyerAddress)).to.equal(1);

      // Second transaction (nonce 1)
      const tx2Id = ethers.encodeBytes32String("tx-004");
      const sig2 = await createSignature(buyer, tx2Id, datasetHash, buyerAddress, sellerAddress, amount, 1);
      await marketplace.recordDataTransaction(tx2Id, datasetHash, buyerAddress, sellerAddress, amount, 1, sig2);
      expect(await marketplace.getNonce(buyerAddress)).to.equal(2);

      // Third transaction (nonce 2)
      const tx3Id = ethers.encodeBytes32String("tx-005");
      const sig3 = await createSignature(buyer, tx3Id, datasetHash, buyerAddress, sellerAddress, amount, 2);
      await marketplace.recordDataTransaction(tx3Id, datasetHash, buyerAddress, sellerAddress, amount, 2, sig3);
      expect(await marketplace.getNonce(buyerAddress)).to.equal(3);
    });
  });

  // ============================================================
  // VALIDATION TESTS
  // ============================================================

  describe("Input Validation", function () {
    const transactionId = ethers.encodeBytes32String("tx-006");
    const datasetHash = ethers.encodeBytes32String("dataset-abc");
    const amount = ethers.parseEther("1.5");
    const nonce = 0;

    it("Should reject duplicate transaction ID", async function () {
      const signature = await createSignature(
        buyer,
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        nonce
      );

      // First submission should succeed
      await marketplace.recordDataTransaction(
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        nonce,
        signature
      );

      // Second submission with same ID should fail
      await expect(
        marketplace.recordDataTransaction(
          transactionId,
          datasetHash,
          buyerAddress,
          sellerAddress,
          amount,
          nonce + 1, // Different nonce
          signature
        )
      ).to.be.revertedWith("Transaction already processed");
    });

    it("Should reject zero buyer address", async function () {
      const signature = await createSignature(
        buyer,
        transactionId,
        datasetHash,
        ethers.ZeroAddress, // Zero address
        sellerAddress,
        amount,
        nonce
      );

      await expect(
        marketplace.recordDataTransaction(
          transactionId,
          datasetHash,
          ethers.ZeroAddress,
          sellerAddress,
          amount,
          nonce,
          signature
        )
      ).to.be.revertedWith("Invalid buyer address");
    });

    it("Should reject zero seller address", async function () {
      const signature = await createSignature(
        buyer,
        transactionId,
        datasetHash,
        buyerAddress,
        ethers.ZeroAddress, // Zero address
        amount,
        nonce
      );

      await expect(
        marketplace.recordDataTransaction(
          transactionId,
          datasetHash,
          buyerAddress,
          ethers.ZeroAddress,
          amount,
          nonce,
          signature
        )
      ).to.be.revertedWith("Invalid seller address");
    });

    it("Should reject when buyer equals seller", async function () {
      const signature = await createSignature(
        buyer,
        transactionId,
        datasetHash,
        buyerAddress,
        buyerAddress, // Same as buyer
        amount,
        nonce
      );

      await expect(
        marketplace.recordDataTransaction(
          transactionId,
          datasetHash,
          buyerAddress,
          buyerAddress, // Same as buyer
          amount,
          nonce,
          signature
        )
      ).to.be.revertedWith("Buyer and seller cannot be the same");
    });

    it("Should reject zero amount", async function () {
      const signature = await createSignature(
        buyer,
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        0, // Zero amount
        nonce
      );

      await expect(
        marketplace.recordDataTransaction(
          transactionId,
          datasetHash,
          buyerAddress,
          sellerAddress,
          0, // Zero amount
          nonce,
          signature
        )
      ).to.be.revertedWith("Amount must be greater than zero");
    });

    // Helper function for signature tests
    async function createSignature(signer, transactionId, datasetHash, buyerAddr, sellerAddr, amount, nonce) {
      const messageHash = ethers.solidityPackedKeccak256(
        ["bytes32", "bytes32", "address", "address", "uint256", "uint256"],
        [transactionId, datasetHash, buyerAddr, sellerAddr, amount, nonce]
      );
      return await signer.signMessage(ethers.getBytes(messageHash));
    }
  });

  // ============================================================
  // SIGNATURE VERIFICATION TESTS
  // ============================================================

  describe("Signature Verification", function () {
    const transactionId = ethers.encodeBytes32String("tx-007");
    const datasetHash = ethers.encodeBytes32String("dataset-xyz");
    const amount = ethers.parseEther("1.5");
    const nonce = 0;

    async function createSignature(signer, transactionId, datasetHash, buyerAddr, sellerAddr, amount, nonce) {
      const messageHash = ethers.solidityPackedKeccak256(
        ["bytes32", "bytes32", "address", "address", "uint256", "uint256"],
        [transactionId, datasetHash, buyerAddr, sellerAddr, amount, nonce]
      );
      return await signer.signMessage(ethers.getBytes(messageHash));
    }

    it("Should reject signature from wrong signer", async function () {
      // Seller signs instead of buyer (wrong signer)
      const wrongSignature = await createSignature(
        seller, // Wrong signer!
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        nonce
      );

      await expect(
        marketplace.recordDataTransaction(
          transactionId,
          datasetHash,
          buyerAddress,
          sellerAddress,
          amount,
          nonce,
          wrongSignature
        )
      ).to.be.revertedWith("Invalid signature: signer is not the buyer");
    });

    it("Should reject signature with wrong nonce", async function () {
      // Create signature with wrong nonce
      const wrongNonceSignature = await createSignature(
        buyer,
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        999 // Wrong nonce (should be 0)
      );

      await expect(
        marketplace.recordDataTransaction(
          transactionId,
          datasetHash,
          buyerAddress,
          sellerAddress,
          amount,
          0, // Correct nonce in function call
          wrongNonceSignature // But signature has wrong nonce
        )
      ).to.be.revertedWith("Invalid signature: signer is not the buyer");
    });

    it("Should reject replay attack with old signature", async function () {
      // First transaction with nonce 0
      const signature1 = await createSignature(
        buyer,
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        0
      );

      await marketplace.recordDataTransaction(
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        0,
        signature1
      );

      // Try to replay same signature with different transaction ID
      const newTransactionId = ethers.encodeBytes32String("tx-008");

      await expect(
        marketplace.recordDataTransaction(
          newTransactionId,
          datasetHash,
          buyerAddress,
          sellerAddress,
          amount,
          0, // Old nonce (should be 1 now)
          signature1 // Old signature
        )
      ).to.be.revertedWith("Invalid nonce");
    });
  });

  // ============================================================
  // HELPER FUNCTION TESTS
  // ============================================================

  describe("Helper Functions", function () {
    it("Should return correct message hash", async function () {
      const transactionId = ethers.encodeBytes32String("tx-009");
      const datasetHash = ethers.encodeBytes32String("dataset-def");
      const amount = ethers.parseEther("1.5");
      const nonce = 0;

      // Get hash from contract
      const contractHash = await marketplace.getMessageHash(
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        nonce
      );

      // Calculate expected hash
      const expectedHash = ethers.solidityPackedKeccak256(
        ["bytes32", "bytes32", "address", "address", "uint256", "uint256"],
        [transactionId, datasetHash, buyerAddress, sellerAddress, amount, nonce]
      );

      expect(contractHash).to.equal(expectedHash);
    });

    it("Should return false for unprocessed transaction", async function () {
      const unprocessedId = ethers.encodeBytes32String("tx-999");
      expect(await marketplace.isProcessed(unprocessedId)).to.equal(false);
    });

    it("Should return true for processed transaction", async function () {
      const transactionId = ethers.encodeBytes32String("tx-010");
      const datasetHash = ethers.encodeBytes32String("dataset-ghi");
      const amount = ethers.parseEther("1.0");
      const nonce = 0;

      const signature = await createValidSignature(
        buyer,
        transactionId,
        datasetHash,
        amount,
        nonce
      );

      await marketplace.recordDataTransaction(
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        nonce,
        signature
      );

      expect(await marketplace.isProcessed(transactionId)).to.equal(true);
    });

    // Helper function for this describe block
    async function createValidSignature(signer, transactionId, datasetHash, amount, nonce) {
      const messageHash = ethers.solidityPackedKeccak256(
        ["bytes32", "bytes32", "address", "address", "uint256", "uint256"],
        [transactionId, datasetHash, buyerAddress, sellerAddress, amount, nonce]
      );
      return await signer.signMessage(ethers.getBytes(messageHash));
    }
  });

  // ============================================================
  // GAS ESTIMATION TESTS
  // ============================================================

  describe("Gas Usage", function () {
    it("Should record transaction with reasonable gas cost", async function () {
      const transactionId = ethers.encodeBytes32String("tx-gas");
      const datasetHash = ethers.encodeBytes32String("dataset-gas");
      const amount = ethers.parseEther("1.5");
      const nonce = 0;

      const signature = await createValidSignature(
        buyer,
        transactionId,
        datasetHash,
        amount,
        nonce
      );

      const tx = await marketplace.recordDataTransaction(
        transactionId,
        datasetHash,
        buyerAddress,
        sellerAddress,
        amount,
        nonce,
        signature
      );

      const receipt = await tx.wait();
      console.log(`      ⛽ Gas used: ${receipt.gasUsed.toString()}`);

      // Should be under 150,000 gas
      expect(Number(receipt.gasUsed)).to.be.lessThan(150000);
    });

    async function createValidSignature(signer, transactionId, datasetHash, amount, nonce) {
      const messageHash = ethers.solidityPackedKeccak256(
        ["bytes32", "bytes32", "address", "address", "uint256", "uint256"],
        [transactionId, datasetHash, buyerAddress, sellerAddress, amount, nonce]
      );
      return await signer.signMessage(ethers.getBytes(messageHash));
    }
  });
});
