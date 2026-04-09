const hre = require("hardhat");
require("dotenv").config();

/**
 * Deployment Script for SolidusDataMarketplace Smart Contract
 *
 * This script deploys the contract to the specified network (Sepolia testnet or mainnet)
 *
 * USAGE:
 * - Local network:  npx hardhat run scripts/deploy.js --network localhost
 * - Sepolia testnet: npx hardhat run scripts/deploy.js --network sepolia
 *
 * PREREQUISITES:
 * 1. .env file configured with:
 *    - ALCHEMY_API_URL (or RPC_URL)
 *    - SEPOLIA_PRIVATE_KEY
 *    - PLATFORM_WALLET_ADDRESS
 * 2. Deployer wallet has sufficient ETH/SepoliaETH
 * 3. Contract compiled: npx hardhat compile
 */

async function main() {
  console.log("\n========================================");
  console.log("  SOLIDUS DataMarketplace Deployment  ");
  console.log("========================================\n");

  // STEP 1: Get deployer account
  console.log("📋 Step 1: Getting deployer account...");
  const [deployer] = await hre.ethers.getSigners();
  const deployerAddress = await deployer.getAddress();
  console.log("   Deployer address:", deployerAddress);

  // STEP 2: Check balance
  console.log("\n💰 Step 2: Checking deployer balance...");
  const balance = await deployer.getBalance();
  const balanceInEth = hre.ethers.utils.formatEther(balance);
  console.log("   Balance:", balanceInEth, "ETH");

  // Verify sufficient balance (minimum 0.1 ETH for deployment)
  const minBalance = hre.ethers.utils.parseEther("0.1");
  if (balance.lt(minBalance)) {
    console.error("\n❌ ERROR: Insufficient balance!");
    console.error("   Need at least 0.1 ETH for deployment");
    console.error("   Current balance:", balanceInEth, "ETH");
    process.exit(1);
  }
  console.log("   ✅ Balance sufficient");

  // STEP 3: Get platform wallet address
  console.log("\n🔑 Step 3: Getting platform wallet address...");
  let platformWalletAddress = process.env.PLATFORM_WALLET_ADDRESS;

  // If not in .env, use deployer address
  if (!platformWalletAddress || platformWalletAddress === "0xyour_public_wallet_address_here") {
    platformWalletAddress = deployerAddress;
    console.log("   ⚠️  PLATFORM_WALLET_ADDRESS not set in .env");
    console.log("   Using deployer address as platform wallet");
  }

  console.log("   Platform wallet:", platformWalletAddress);

  // Validate address format
  if (!hre.ethers.utils.isAddress(platformWalletAddress)) {
    console.error("\n❌ ERROR: Invalid platform wallet address!");
    console.error("   Address:", platformWalletAddress);
    process.exit(1);
  }
  console.log("   ✅ Address valid");

  // STEP 4: Get contract factory
  console.log("\n🏗️  Step 4: Getting contract factory...");
  const SolidusMarketplace = await hre.ethers.getContractFactory("SolidusDataMarketplace");
  console.log("   ✅ Contract factory loaded");

  // STEP 5: Deploy contract
  console.log("\n🚀 Step 5: Deploying contract...");
  console.log("   This may take 1-2 minutes...");

  const marketplace = await SolidusMarketplace.deploy(platformWalletAddress);

  console.log("   📡 Transaction sent, waiting for confirmation...");
  console.log("   Transaction hash:", marketplace.deployTransaction.hash);

  // Wait for deployment to be mined
  await marketplace.deployed();

  console.log("\n✅ Contract deployed successfully!");
  console.log("   Contract address:", marketplace.address);
  console.log("   Transaction hash:", marketplace.deployTransaction.hash);

  // STEP 6: Wait for block confirmations
  console.log("\n⏳ Step 6: Waiting for block confirmations...");
  console.log("   Waiting for 5 confirmations (recommended for security)...");

  const receipt = await marketplace.deployTransaction.wait(5);

  console.log("   ✅ 5 confirmations received");
  console.log("   Block number:", receipt.blockNumber);
  console.log("   Gas used:", receipt.gasUsed.toString());

  // STEP 7: Verify deployment
  console.log("\n🔍 Step 7: Verifying deployment...");

  // Test that contract functions are accessible
  const platformWallet = await marketplace.platformWallet();
  console.log("   Platform wallet from contract:", platformWallet);

  if (platformWallet.toLowerCase() !== platformWalletAddress.toLowerCase()) {
    console.error("\n❌ ERROR: Platform wallet mismatch!");
    console.error("   Expected:", platformWalletAddress);
    console.error("   Got:", platformWallet);
    process.exit(1);
  }

  console.log("   ✅ Contract verification successful");

  // STEP 8: Display summary
  console.log("\n========================================");
  console.log("        Deployment Summary            ");
  console.log("========================================");
  console.log("Network:", hre.network.name);
  console.log("Contract Address:", marketplace.address);
  console.log("Platform Wallet:", platformWalletAddress);
  console.log("Deployer Address:", deployerAddress);
  console.log("Transaction Hash:", marketplace.deployTransaction.hash);
  console.log("Block Number:", receipt.blockNumber);
  console.log("Gas Used:", receipt.gasUsed.toString());
  console.log("========================================\n");

  // STEP 9: Save deployment info
  console.log("💾 Step 9: Saving deployment info...");
  const deploymentInfo = {
    network: hre.network.name,
    contractAddress: marketplace.address,
    platformWallet: platformWalletAddress,
    deployer: deployerAddress,
    transactionHash: marketplace.deployTransaction.hash,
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
  const filename = `${hre.network.name}-${Date.now()}.json`;
  const filepath = path.join(deploymentsDir, filename);
  fs.writeFileSync(filepath, JSON.stringify(deploymentInfo, null, 2));

  console.log("   ✅ Deployment info saved to:", filepath);

  // STEP 10: Display next steps
  console.log("\n========================================");
  console.log("          Next Steps                 ");
  console.log("========================================");
  console.log("\n1. ✍️  Verify contract on Etherscan:");
  console.log("   npx hardhat verify --network", hre.network.name, marketplace.address, platformWalletAddress);

  if (hre.network.name === "sepolia") {
    console.log("\n2. 🔍 View on Sepolia Etherscan:");
    console.log("   https://sepolia.etherscan.io/address/" + marketplace.address);
  }

  console.log("\n3. 💾 Save these values for backend configuration:");
  console.log("   Contract Address:", marketplace.address);
  console.log("   Network:", hre.network.name);
  console.log("   Chain ID:", hre.network.config.chainId);

  console.log("\n4. 📋 Extract ABI for backend:");
  console.log("   artifacts/contracts/SolidusDataMarketplace.sol/SolidusDataMarketplace.json");

  console.log("\n5. 🧪 Test with dummy UI:");
  console.log("   Open blockchain/dummy-ui/index.html in browser");
  console.log("   Use contract address:", marketplace.address);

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
    console.error("========================================\n");
    process.exit(1);
  });
