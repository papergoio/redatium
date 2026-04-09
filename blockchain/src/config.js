/**
 * RedatiumRegistry Contract Configuration
 *
 * This file contains the contract ABI and deployed address.
 * Update the CONTRACT_ADDRESS after deploying to your target network.
 */

require('dotenv').config();

/**
 * Contract ABI (Application Binary Interface)
 * Generated from RedatiumRegistry.sol compilation
 *
 * This ABI defines the contract's interface and allows JavaScript
 * to interact with the deployed smart contract.
 */
const REDATIUM_REGISTRY_ABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "sender",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "timestamp",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "dataType",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "jsonData",
        "type": "string"
      }
    ],
    "name": "RedatiumStored",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "getEventCount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "jsonData",
        "type": "string"
      }
    ],
    "name": "storeRedatium",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
];

/**
 * Deployed Contract Address
 *
 * This address will be set after deploying the RedatiumRegistry contract.
 * You can:
 * 1. Set it via environment variable: REDATIUM_CONTRACT_ADDRESS
 * 2. Or hardcode it here after deployment
 *
 * Example addresses:
 * - Sepolia Testnet: 0x...
 * - Ethereum Mainnet: 0x...
 */
const REDATIUM_CONTRACT_ADDRESS = process.env.REDATIUM_CONTRACT_ADDRESS || '';

/**
 * RPC URL for Ethereum provider
 *
 * This is the URL to connect to the Ethereum network.
 * Can be from Infura, Alchemy, or your own node.
 */
const RPC_URL = process.env.ALCHEMY_API_URL || process.env.RPC_URL || 'https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY';

/**
 * Chain ID
 *
 * Network identifiers:
 * - 1: Ethereum Mainnet
 * - 11155111: Sepolia Testnet
 * - 5: Goerli Testnet (deprecated)
 */
const CHAIN_ID = process.env.CHAIN_ID || 11155111;

/**
 * Network Configuration
 */
const NETWORK_CONFIG = {
  1: {
    name: 'Ethereum Mainnet',
    rpcUrl: 'https://eth-mainnet.g.alchemy.com/v2/',
    explorer: 'https://etherscan.io'
  },
  11155111: {
    name: 'Sepolia Testnet',
    rpcUrl: 'https://eth-sepolia.g.alchemy.com/v2/',
    explorer: 'https://sepolia.etherscan.io'
  },
  31337: {
    name: 'Hardhat Local',
    rpcUrl: 'http://127.0.0.1:8545',
    explorer: null
  }
};

/**
 * Validation helper
 */
function validateConfig() {
  if (!REDATIUM_CONTRACT_ADDRESS) {
    console.warn('⚠️  Warning: REDATIUM_CONTRACT_ADDRESS is not set.');
    console.warn('   Set it in .env file or update src/config.js after deployment.');
  }

  if (!RPC_URL || RPC_URL.includes('YOUR_API_KEY')) {
    console.warn('⚠️  Warning: RPC_URL is not properly configured.');
    console.warn('   Update ALCHEMY_API_URL in .env file with your API key.');
  }
}

module.exports = {
  REDATIUM_REGISTRY_ABI,
  REDATIUM_CONTRACT_ADDRESS,
  RPC_URL,
  CHAIN_ID,
  NETWORK_CONFIG,
  validateConfig
};
