/**
 * RedatiumRegistry Smart Contract Tests
 *
 * Comprehensive test suite for the RedatiumRegistry contract
 *
 * Test Coverage:
 * - Contract deployment
 * - Data storage functionality
 * - Event emission
 * - Event count tracking
 * - Input validation
 * - Multiple entries handling
 * - Gas cost measurement
 */

const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RedatiumRegistry", function () {
  let RedatiumRegistry;
  let registry;
  let owner;
  let user1;
  let user2;
  let addrs;

  // Deploy contract before each test
  beforeEach(async function () {
    // Get signers
    [owner, user1, user2, ...addrs] = await ethers.getSigners();

    // Deploy contract
    RedatiumRegistry = await ethers.getContractFactory("RedatiumRegistry");
    registry = await RedatiumRegistry.deploy();
    await registry.waitForDeployment();
  });

  // ============================================================
  // DEPLOYMENT TESTS
  // ============================================================

  describe("Deployment", function () {
    it("Should deploy successfully", async function () {
      const address = await registry.getAddress();
      expect(address).to.properAddress;
    });

    it("Should initialize event count to 0", async function () {
      const count = await registry.getEventCount();
      expect(count).to.equal(0);
    });
  });

  // ============================================================
  // STORE DATA TESTS
  // ============================================================

  describe("storeRedatium", function () {
    it("Should store valid JSON data", async function () {
      const jsonData = JSON.stringify({ title: "Test", content: "Hello World" });

      await expect(registry.connect(user1).storeRedatium(jsonData))
        .to.not.be.reverted;
    });

    it("Should reject empty JSON data", async function () {
      await expect(registry.connect(user1).storeRedatium(""))
        .to.be.revertedWith("JSON data cannot be empty");
    });

    it("Should emit RedatiumStored event with correct parameters", async function () {
      const jsonData = JSON.stringify({ title: "Test", content: "Hello" });

      const tx = await registry.connect(user1).storeRedatium(jsonData);
      const receipt = await tx.wait();

      // Get block timestamp
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      // Check event emission
      await expect(tx)
        .to.emit(registry, "RedatiumStored")
        .withArgs(
          user1.address,
          block.timestamp,
          "redatium",
          jsonData
        );
    });

    it("Should increment event count after storing", async function () {
      const jsonData = JSON.stringify({ test: "data" });

      // Initial count should be 0
      expect(await registry.getEventCount()).to.equal(0);

      // Store data
      await registry.connect(user1).storeRedatium(jsonData);

      // Count should be 1
      expect(await registry.getEventCount()).to.equal(1);
    });

    it("Should store data from different senders", async function () {
      const jsonData1 = JSON.stringify({ user: "user1" });
      const jsonData2 = JSON.stringify({ user: "user2" });

      // User1 stores data
      const tx1 = await registry.connect(user1).storeRedatium(jsonData1);
      await expect(tx1)
        .to.emit(registry, "RedatiumStored");

      // User2 stores data
      const tx2 = await registry.connect(user2).storeRedatium(jsonData2);
      await expect(tx2)
        .to.emit(registry, "RedatiumStored");

      // Event count should be 2
      expect(await registry.getEventCount()).to.equal(2);
    });

    it("Should handle complex JSON structures", async function () {
      const complexJson = JSON.stringify({
        title: "Complex Data",
        metadata: {
          version: 1,
          tags: ["test", "blockchain", "json"],
          nested: {
            field1: "value1",
            field2: 123,
            field3: true
          }
        },
        content: "This is a complex nested structure",
        timestamp: Date.now()
      });

      await expect(registry.connect(user1).storeRedatium(complexJson))
        .to.not.be.reverted;
    });

    it("Should handle special characters in JSON", async function () {
      const specialCharsJson = JSON.stringify({
        text: "Special chars: !@#$%^&*(){}[]|\\:;\"'<>,.?/~`",
        unicode: "Unicode: 你好世界 🌍 🚀",
        newlines: "Line 1\nLine 2\nLine 3"
      });

      await expect(registry.connect(user1).storeRedatium(specialCharsJson))
        .to.not.be.reverted;
    });

    it("Should allow same user to store multiple entries", async function () {
      const json1 = JSON.stringify({ entry: 1 });
      const json2 = JSON.stringify({ entry: 2 });
      const json3 = JSON.stringify({ entry: 3 });

      await registry.connect(user1).storeRedatium(json1);
      await registry.connect(user1).storeRedatium(json2);
      await registry.connect(user1).storeRedatium(json3);

      expect(await registry.getEventCount()).to.equal(3);
    });
  });

  // ============================================================
  // EVENT COUNT TESTS
  // ============================================================

  describe("getEventCount", function () {
    it("Should return 0 initially", async function () {
      expect(await registry.getEventCount()).to.equal(0);
    });

    it("Should increment correctly for multiple entries", async function () {
      const json = JSON.stringify({ test: "data" });

      for (let i = 1; i <= 5; i++) {
        await registry.connect(user1).storeRedatium(json);
        expect(await registry.getEventCount()).to.equal(i);
      }
    });

    it("Should count entries from all users", async function () {
      const json = JSON.stringify({ test: "data" });

      await registry.connect(user1).storeRedatium(json);
      await registry.connect(user2).storeRedatium(json);
      await registry.connect(owner).storeRedatium(json);

      expect(await registry.getEventCount()).to.equal(3);
    });
  });

  // ============================================================
  // GAS COST TESTS
  // ============================================================

  describe("Gas Costs", function () {
    it("Should measure gas cost for small JSON (1KB)", async function () {
      // Generate ~1KB of JSON data
      const largeObject = {
        title: "Gas Test",
        data: "x".repeat(900),
        metadata: { size: "1KB" }
      };
      const jsonData = JSON.stringify(largeObject);

      const tx = await registry.connect(user1).storeRedatium(jsonData);
      const receipt = await tx.wait();

      console.log(`      Gas used for ~1KB JSON: ${receipt.gasUsed.toString()}`);

      // Gas should be reasonable (under 100,000)
      expect(receipt.gasUsed).to.be.lt(100000);
    });

    it("Should measure gas cost for medium JSON (5KB)", async function () {
      // Generate ~5KB of JSON data
      const mediumObject = {
        title: "Gas Test Medium",
        data: "x".repeat(4900),
        metadata: { size: "5KB" }
      };
      const jsonData = JSON.stringify(mediumObject);

      const tx = await registry.connect(user1).storeRedatium(jsonData);
      const receipt = await tx.wait();

      console.log(`      Gas used for ~5KB JSON: ${receipt.gasUsed.toString()}`);

      // Gas should be reasonable (under 250,000)
      expect(receipt.gasUsed).to.be.lt(250000);
    });

    it("Should measure gas cost for minimal JSON", async function () {
      const minimalJson = JSON.stringify({ a: 1 });

      const tx = await registry.connect(user1).storeRedatium(minimalJson);
      const receipt = await tx.wait();

      console.log(`      Gas used for minimal JSON: ${receipt.gasUsed.toString()}`);

      // Minimal gas cost baseline
      expect(receipt.gasUsed).to.be.lt(50000);
    });
  });

  // ============================================================
  // EVENT PARSING TESTS
  // ============================================================

  describe("Event Parsing", function () {
    it("Should emit event with indexed sender", async function () {
      const jsonData = JSON.stringify({ test: "indexed sender" });

      const tx = await registry.connect(user1).storeRedatium(jsonData);
      const receipt = await tx.wait();

      // In ethers v6, events are in logs and need to be parsed differently
      const event = receipt.logs.find(log => {
        try {
          const parsed = registry.interface.parseLog(log);
          return parsed && parsed.name === "RedatiumStored";
        } catch {
          return false;
        }
      });

      expect(event).to.not.be.undefined;

      // Parse the event
      const parsedEvent = registry.interface.parseLog(event);

      // Check sender is indexed and correct
      expect(parsedEvent.args.sender).to.equal(user1.address);
    });

    it("Should emit event with indexed timestamp", async function () {
      const jsonData = JSON.stringify({ test: "indexed timestamp" });

      const tx = await registry.connect(user1).storeRedatium(jsonData);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      const event = receipt.logs.find(log => {
        try {
          const parsed = registry.interface.parseLog(log);
          return parsed && parsed.name === "RedatiumStored";
        } catch {
          return false;
        }
      });

      expect(event).to.not.be.undefined;

      const parsedEvent = registry.interface.parseLog(event);

      // Check timestamp is indexed and matches block timestamp
      expect(parsedEvent.args.timestamp).to.equal(block.timestamp);
    });

    it("Should emit event with correct dataType", async function () {
      const jsonData = JSON.stringify({ test: "data type" });

      const tx = await registry.connect(user1).storeRedatium(jsonData);
      const receipt = await tx.wait();

      const event = receipt.logs.find(log => {
        try {
          const parsed = registry.interface.parseLog(log);
          return parsed && parsed.name === "RedatiumStored";
        } catch {
          return false;
        }
      });

      expect(event).to.not.be.undefined;

      const parsedEvent = registry.interface.parseLog(event);

      // Check dataType is always "redatium"
      expect(parsedEvent.args.dataType).to.equal("redatium");
    });

    it("Should preserve exact JSON data in event", async function () {
      const originalJson = JSON.stringify({
        title: "Exact Preservation Test",
        value: 12345,
        nested: { key: "value" }
      });

      const tx = await registry.connect(user1).storeRedatium(originalJson);
      const receipt = await tx.wait();

      const event = receipt.logs.find(log => {
        try {
          const parsed = registry.interface.parseLog(log);
          return parsed && parsed.name === "RedatiumStored";
        } catch {
          return false;
        }
      });

      expect(event).to.not.be.undefined;

      const parsedEvent = registry.interface.parseLog(event);

      // Check JSON data is exactly preserved
      expect(parsedEvent.args.jsonData).to.equal(originalJson);

      // Verify it can be parsed back
      const parsed = JSON.parse(parsedEvent.args.jsonData);
      expect(parsed.title).to.equal("Exact Preservation Test");
      expect(parsed.value).to.equal(12345);
      expect(parsed.nested.key).to.equal("value");
    });
  });

  // ============================================================
  // EDGE CASES AND SECURITY
  // ============================================================

  describe("Edge Cases", function () {
    it("Should handle very long strings", async function () {
      const longString = {
        content: "a".repeat(10000)
      };
      const jsonData = JSON.stringify(longString);

      // This should work but consume more gas
      await expect(registry.connect(user1).storeRedatium(jsonData))
        .to.not.be.reverted;
    });

    it("Should handle arrays in JSON", async function () {
      const arrayData = {
        items: [1, 2, 3, 4, 5],
        names: ["Alice", "Bob", "Charlie"],
        nested: [[1, 2], [3, 4]]
      };
      const jsonData = JSON.stringify(arrayData);

      await expect(registry.connect(user1).storeRedatium(jsonData))
        .to.not.be.reverted;
    });

    it("Should handle null and boolean values", async function () {
      const mixedData = {
        nullValue: null,
        trueValue: true,
        falseValue: false,
        zero: 0,
        emptyString: ""
      };
      const jsonData = JSON.stringify(mixedData);

      await expect(registry.connect(user1).storeRedatium(jsonData))
        .to.not.be.reverted;
    });

    it("Should allow anyone to store data (permissionless)", async function () {
      const jsonData = JSON.stringify({ test: "permissionless" });

      // Different users can all store without permission
      await expect(registry.connect(owner).storeRedatium(jsonData))
        .to.not.be.reverted;

      await expect(registry.connect(user1).storeRedatium(jsonData))
        .to.not.be.reverted;

      await expect(registry.connect(user2).storeRedatium(jsonData))
        .to.not.be.reverted;

      expect(await registry.getEventCount()).to.equal(3);
    });
  });

  // ============================================================
  // INTEGRATION TESTS
  // ============================================================

  describe("Integration Scenarios", function () {
    it("Should support typical use case: storing data with metadata", async function () {
      const dataWithMetadata = {
        type: "document",
        title: "Important Document",
        content: "This is the content",
        metadata: {
          author: "Alice",
          createdAt: Date.now(),
          version: "1.0.0",
          tags: ["important", "document"]
        }
      };
      const jsonData = JSON.stringify(dataWithMetadata);

      const tx = await registry.connect(user1).storeRedatium(jsonData);
      await tx.wait();

      expect(await registry.getEventCount()).to.equal(1);
    });

    it("Should support timestamped entries for audit trail", async function () {
      const entries = [
        { action: "created", timestamp: Date.now() },
        { action: "updated", timestamp: Date.now() + 1000 },
        { action: "published", timestamp: Date.now() + 2000 }
      ];

      for (const entry of entries) {
        await registry.connect(user1).storeRedatium(JSON.stringify(entry));
      }

      expect(await registry.getEventCount()).to.equal(3);
    });

    it("Should support multi-user data marketplace scenario", async function () {
      // Seller lists data
      const listing = {
        type: "listing",
        datasetId: "DS001",
        seller: user1.address,
        price: "0.1 ETH"
      };
      await registry.connect(user1).storeRedatium(JSON.stringify(listing));

      // Buyer records purchase
      const purchase = {
        type: "purchase",
        datasetId: "DS001",
        buyer: user2.address,
        timestamp: Date.now()
      };
      await registry.connect(user2).storeRedatium(JSON.stringify(purchase));

      expect(await registry.getEventCount()).to.equal(2);
    });
  });
});
