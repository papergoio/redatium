const hre = require("hardhat");
require("dotenv").config();

/**
 * Contract Verification Script for Etherscan
 *
 * This script verifies the deployed contract on Etherscan, making the source code public
 *
 * USAGE:
 * npx hardhat run scripts/verify.js --network sepolia
 *
 * PREREQUISITES:
 * 1. Contract must be deployed first
 * 2. ETHERSCAN_API_KEY set in .env
 * 3. Wait 1-2 minutes after deployment before verifying
 *
 * ALTERNATIVELY, you can verify directly:
 * npx hardhat verify --network sepolia <CONTRACT_ADDRESS> <PLATFORM_WALLET_ADDRESS>
 */

async function main() {
  console.log("\n========================================");
  console.log("   Contract Verification on Etherscan   ");
  console.log("========================================\n");

  // Get contract address and platform wallet from user input or deployment file
  const contractAddress = process.env.CONTRACT_ADDRESS || process.argv[2];
  const platformWalletAddress = process.env.PLATFORM_WALLET_ADDRESS || process.argv[3];

  if (!contractAddress) {
    console.error("❌ ERROR: Contract address not provided!");
    console.error("\nUsage:");
    console.error("  node scripts/verify.js <CONTRACT_ADDRESS> <PLATFORM_WALLET_ADDRESS>");
    console.error("\nOr set in .env:");
    console.error("  CONTRACT_ADDRESS=0x...");
    console.error("  PLATFORM_WALLET_ADDRESS=0x...");
    process.exit(1);
  }

  if (!platformWalletAddress) {
    console.error("❌ ERROR: Platform wallet address not provided!");
    console.error("\nUsage:");
    console.error("  node scripts/verify.js <CONTRACT_ADDRESS> <PLATFORM_WALLET_ADDRESS>");
    process.exit(1);
  }

  console.log("Contract Address:", contractAddress);
  console.log("Platform Wallet:", platformWalletAddress);
  console.log("Network:", hre.network.name);
  console.log("\n🔄 Starting verification process...\n");

  try {
    await hre.run("verify:verify", {
      address: contractAddress,
      constructorArguments: [platformWalletAddress],
      contract: "contracts/SolidusDataMarketplace.sol:SolidusDataMarketplace"
    });

    console.log("\n✅ Contract verified successfully!");
    console.log("\n🔍 View verified contract at:");
    if (hre.network.name === "sepolia") {
      console.log(`https://sepolia.etherscan.io/address/${contractAddress}#code`);
    } else {
      console.log(`https://etherscan.io/address/${contractAddress}#code`);
    }
  } catch (error) {
    if (error.message.includes("Already Verified")) {
      console.log("\n✅ Contract is already verified!");
      if (hre.network.name === "sepolia") {
        console.log(`\n🔍 View at: https://sepolia.etherscan.io/address/${contractAddress}#code`);
      } else {
        console.log(`\n🔍 View at: https://etherscan.io/address/${contractAddress}#code`);
      }
    } else {
      console.error("\n❌ Verification failed!");
      console.error(error.message);
      console.error("\n📋 Troubleshooting:");
      console.error("1. Wait 1-2 minutes after deployment");
      console.error("2. Check ETHERSCAN_API_KEY in .env");
      console.error("3. Verify contract address is correct");
      console.error("4. Verify platform wallet address matches deployment");
      process.exit(1);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
