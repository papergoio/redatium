const hre = require("hardhat");
require("dotenv").config();

/**
 * Deployment Script for RedatiumRegistry Smart Contract
 *
 * This script deploys the RedatiumRegistry contract to the specified network
 *
 * USAGE:
 * - Local network:  npx hardhat run scripts/deploy-redatium.js --network localhost
 * - Sepolia testnet: npx hardhat run scripts/deploy-redatium.js --network sepolia
 *
 * PREREQUISITES:
 * 1. .env file configured with:
 *    - ALCHEMY_API_URL (or RPC_URL)
 *    - SEPOLIA_PRIVATE_KEY
 * 2. Deployer wallet has sufficient ETH/SepoliaETH
 * 3. Contract compiled: npx hardhat compile
 */

async function main() {
  console.log("\n========================================");
  console.log("   RedatiumRegistry Deployment         ");
  console.log("========================================\n");

  // STEP 1: Get deployer account
  console.log("📋 Step 1: Getting deployer account...");
  const [deployer] = await hre.ethers.getSigners();
  const deployerAddress = await deployer.address;
  console.log("   Deployer address:", deployerAddress);

  // STEP 2: Check balance
  console.log("\n💰 Step 2: Checking deployer balance...");
  const balance = await hre.ethers.provider.getBalance(deployerAddress);
  const balanceInEth = hre.ethers.formatEther(balance);
  console.log("   Balance:", balanceInEth, "ETH");

  // Verify sufficient balance (minimum 0.05 ETH for deployment)
  const minBalance = hre.ethers.parseEther("0.05");
  if (balance < minBalance) {
    console.error("\n❌ ERROR: Insufficient balance!");
    console.error("   Need at least 0.05 ETH for deployment");
    console.error("   Current balance:", balanceInEth, "ETH");
    process.exit(1);
  }
  console.log("   ✅ Balance sufficient");

  // STEP 3: Get contract factory
  console.log("\n🏗️  Step 3: Getting contract factory...");
  const RedatiumRegistry = await hre.ethers.getContractFactory("RedatiumRegistry");
  console.log("   ✅ Contract factory loaded");

  // STEP 4: Deploy contract
  console.log("\n🚀 Step 4: Deploying contract...");
  console.log("   This may take 1-2 minutes...");

  const registry = await RedatiumRegistry.deploy();

  console.log("   📡 Transaction sent, waiting for confirmation...");

  // Wait for deployment to be mined
  await registry.waitForDeployment();

  const registryAddress = await registry.getAddress();
  const deployTx = registry.deploymentTransaction();

  console.log("\n✅ Contract deployed successfully!");
  console.log("   Contract address:", registryAddress);
  console.log("   Transaction hash:", deployTx.hash);

  // STEP 5: Wait for block confirmations
  console.log("\n⏳ Step 5: Waiting for block confirmations...");
  console.log("   Waiting for 5 confirmations (recommended for security)...");

  const receipt = await deployTx.wait(5);

  console.log("   ✅ 5 confirmations received");
  console.log("   Block number:", receipt.blockNumber);
  console.log("   Gas used:", receipt.gasUsed.toString());

  // STEP 6: Verify deployment
  console.log("\n🔍 Step 6: Verifying deployment...");

  // Test that contract functions are accessible
  const eventCount = await registry.getEventCount();
  console.log("   Initial event count:", eventCount.toString());

  if (eventCount !== 0n) {
    console.warn("\n⚠️  WARNING: Event count is not 0!");
    console.warn("   This might indicate the contract was already used");
  } else {
    console.log("   ✅ Contract verification successful");
  }

  // STEP 7: Display summary
  console.log("\n========================================");
  console.log("        Deployment Summary            ");
  console.log("========================================");
  console.log("Contract Name: RedatiumRegistry");
  console.log("Network:", hre.network.name);
  console.log("Contract Address:", registryAddress);
  console.log("Deployer Address:", deployerAddress);
  console.log("Transaction Hash:", deployTx.hash);
  console.log("Block Number:", receipt.blockNumber);
  console.log("Gas Used:", receipt.gasUsed.toString());
  console.log("========================================\n");

  // STEP 8: Save deployment info
  console.log("💾 Step 8: Saving deployment info...");
  const deploymentInfo = {
    contractName: "RedatiumRegistry",
    network: hre.network.name,
    contractAddress: registryAddress,
    deployer: deployerAddress,
    transactionHash: deployTx.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed.toString(),
    timestamp: new Date().toISOString()
  };

  const fs = require("fs");
  const path = require("path");

  // Create deployments folder if it doesn't exist
  const deploymentsDir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir);
  }

  // Save to JSON file
  const filename = `redatium-${hre.network.name}-${Date.now()}.json`;
  const filepath = path.join(deploymentsDir, filename);
  fs.writeFileSync(filepath, JSON.stringify(deploymentInfo, null, 2));

  console.log("   ✅ Deployment info saved to:", filepath);

  // STEP 9: Update .env file with contract address
  console.log("\n📝 Step 9: Updating .env file...");
  const envPath = path.join(__dirname, "../.env");

  if (fs.existsSync(envPath)) {
    let envContent = fs.readFileSync(envPath, 'utf8');

    // Check if REDATIUM_CONTRACT_ADDRESS already exists
    if (envContent.includes('REDATIUM_CONTRACT_ADDRESS=')) {
      // Update existing entry
      envContent = envContent.replace(
        /REDATIUM_CONTRACT_ADDRESS=.*/,
        `REDATIUM_CONTRACT_ADDRESS=${registryAddress}`
      );
      console.log("   ✅ Updated existing REDATIUM_CONTRACT_ADDRESS in .env");
    } else {
      // Add new entry
      envContent += `\n\n# RedatiumRegistry Contract Address\nREDATIUM_CONTRACT_ADDRESS=${registryAddress}\n`;
      console.log("   ✅ Added REDATIUM_CONTRACT_ADDRESS to .env");
    }

    fs.writeFileSync(envPath, envContent);
  } else {
    console.warn("   ⚠️  .env file not found, skipping update");
    console.log("   Please manually add: REDATIUM_CONTRACT_ADDRESS=" + registryAddress);
  }

  // STEP 10: Display next steps
  console.log("\n========================================");
  console.log("          Next Steps                 ");
  console.log("========================================");
  console.log("\n1. ✍️  Verify contract on Etherscan:");
  console.log("   npx hardhat verify --network", hre.network.name, registryAddress);

  if (hre.network.name === "sepolia") {
    console.log("\n2. 🔍 View on Sepolia Etherscan:");
    console.log("   https://sepolia.etherscan.io/address/" + registryAddress);
  }

  console.log("\n3. 💾 Add contract address to your configuration:");
  console.log("   REDATIUM_CONTRACT_ADDRESS=" + registryAddress);
  console.log("   (This has been automatically added to .env if file exists)");

  console.log("\n4. 📋 Contract ABI location:");
  console.log("   artifacts/contracts/RedatiumRegistry.sol/RedatiumRegistry.json");

  console.log("\n5. 🧪 Test the contract:");
  console.log("   - Use src/write.js to store data");
  console.log("   - Use src/read.js to retrieve data");
  console.log("   - Run tests: npx hardhat test test/RedatiumRegistry.test.js");

  console.log("\n6. 📚 Example usage:");
  console.log("   const { storeRedatiumData } = require('./src/write');");
  console.log("   const data = { title: 'Test', content: 'Hello' };");
  console.log("   await storeRedatiumData(data);");

  console.log("\n========================================");
  console.log("    ✅ Deployment Complete!           ");
  console.log("========================================\n");
}

// Execute deployment
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n========================================");
    console.error("      ❌ Deployment Failed!           ");
    console.error("========================================\n");
    console.error(error);
    console.error("\n========================================");
    console.error("   Troubleshooting Tips:              ");
    console.error("========================================");
    console.error("1. Check .env file configuration");
    console.error("2. Verify deployer has sufficient ETH");
    console.error("3. Ensure network is properly configured in hardhat.config.js");
    console.error("4. Check Infura API URL is correct");
    console.error("5. Try increasing gas price if network is congested");
    console.error("6. Run 'npx hardhat compile' to ensure contract is compiled");
    console.error("========================================\n");
    process.exit(1);
  });
