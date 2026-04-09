/**
 * Environment Configuration
 * Access environment variables defined in .env file
 */

/**
 * RedatiumRegistry Contract ABI
 * Copied from blockchain/src/config.js
 */
export const REDATIUM_REGISTRY_ABI = [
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

const config = {
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  CURRENCY_SYMBOL: import.meta.env.VITE_CURRENCY_SYMBOL || '¢',
  REDATIUM_CONTRACT_ADDRESS: import.meta.env.VITE_REDATIUM_CONTRACT_ADDRESS || '',
  REGISTRATION_CONTRACT_ADDRESS: import.meta.env.VITE_REGISTRATION_CONTRACT_ADDRESS || '',
  TRANSFER_CONTRACT_ADDRESS: import.meta.env.VITE_TRANSFER_CONTRACT_ADDRESS || '',
  STATE_CHANNEL_ADDRESS: import.meta.env.VITE_STATE_CHANNEL_ADDRESS || '',
  DATA_EXCHANGE_APP_ADDRESS: import.meta.env.VITE_DATA_EXCHANGE_APP_ADDRESS || '',
};

export default config;
