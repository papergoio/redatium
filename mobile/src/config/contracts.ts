/**
 * Smart Contract Configuration
 * Contract addresses and ABIs for blockchain interactions
 */

import {
  REGISTRATION_CONTRACT_ADDRESS,
  REDATIUM_CONTRACT_ADDRESS,
  STATE_CHANNEL_ADDRESS as STATE_CHANNEL_ADDRESS_ENV,
} from '@env';

// Primary export: DataTransferAdjudicator address
export const DATA_TRANSFER_ADJUDICATOR_ADDRESS = STATE_CHANNEL_ADDRESS_ENV || '';

// Deprecated aliases for backward compatibility
/** @deprecated Use DATA_TRANSFER_ADJUDICATOR_ADDRESS instead */
export const STATE_CHANNEL_ADDRESS = DATA_TRANSFER_ADJUDICATOR_ADDRESS;
/** @deprecated Use DATA_TRANSFER_ADJUDICATOR_ADDRESS instead */
export const DATA_EXCHANGE_APP_ADDRESS = DATA_TRANSFER_ADJUDICATOR_ADDRESS;

/**
 * RedatiumRegistry Contract ABI
 * This contract stores JSON data on the blockchain via the storeRedatium function
 */
export const REDATIUM_REGISTRY_ABI = [
  {
    inputs: [],
    stateMutability: 'nonpayable',
    type: 'constructor',
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: 'address',
        name: 'sender',
        type: 'address',
      },
      {
        indexed: true,
        internalType: 'uint256',
        name: 'timestamp',
        type: 'uint256',
      },
      {
        indexed: false,
        internalType: 'string',
        name: 'dataType',
        type: 'string',
      },
      {
        indexed: false,
        internalType: 'string',
        name: 'jsonData',
        type: 'string',
      },
    ],
    name: 'RedatiumStored',
    type: 'event',
  },
  {
    inputs: [],
    name: 'getEventCount',
    outputs: [
      {
        internalType: 'uint256',
        name: '',
        type: 'uint256',
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      {
        internalType: 'string',
        name: 'jsonData',
        type: 'string',
      },
    ],
    name: 'storeRedatium',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
];

/**
 * DataTransferAdjudicator Contract ABI
 * Full ABI generated from Foundry build output for the DataTransferAdjudicator contract.
 * Covers: deposit, forceMove, respondWithMove, alternativeRespondWithMove, refute,
 * conclude, timeout, withdraw, registerDelegation, and all view/pure helpers.
 */
export const DATA_TRANSFER_ADJUDICATOR_ABI = [
  {
    type: 'function',
    name: 'CHALLENGE_DURATION',
    inputs: [],
    outputs: [
      {
        name: '',
        type: 'uint256',
        internalType: 'uint256',
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'alternativeRespondWithMove',
    inputs: [
      {
        name: 'moves',
        type: 'tuple[]',
        internalType: 'struct DataTransferAdjudicator.Move[]',
        components: [
          {
            name: 'state',
            type: 'tuple',
            internalType: 'struct DataTransferAdjudicator.State',
            components: [
              { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
              { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
              { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
              { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
            ],
          },
          { name: 'signature', type: 'bytes', internalType: 'bytes' },
        ],
      },
      {
        name: 'channel',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Channel',
        components: [
          { name: 'buyer', type: 'address', internalType: 'address' },
          { name: 'seller', type: 'address', internalType: 'address' },
          { name: 'channelNonce', type: 'uint256', internalType: 'uint256' },
          { name: 'totalPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'totalChunks', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'challenges',
    inputs: [{ name: '', type: 'bytes32', internalType: 'bytes32' }],
    outputs: [
      {
        name: 'endState',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.State',
        components: [
          { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
          { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
          { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
          { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
        ],
      },
      { name: 'endTime', type: 'uint256', internalType: 'uint256' },
      { name: 'exists', type: 'bool', internalType: 'bool' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'conclude',
    inputs: [
      {
        name: 'conclusionProof',
        type: 'tuple[]',
        internalType: 'struct DataTransferAdjudicator.Move[]',
        components: [
          {
            name: 'state',
            type: 'tuple',
            internalType: 'struct DataTransferAdjudicator.State',
            components: [
              { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
              { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
              { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
              { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
            ],
          },
          { name: 'signature', type: 'bytes', internalType: 'bytes' },
        ],
      },
      {
        name: 'channel',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Channel',
        components: [
          { name: 'buyer', type: 'address', internalType: 'address' },
          { name: 'seller', type: 'address', internalType: 'address' },
          { name: 'channelNonce', type: 'uint256', internalType: 'uint256' },
          { name: 'totalPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'totalChunks', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'concluded',
    inputs: [{ name: '', type: 'bytes32', internalType: 'bytes32' }],
    outputs: [{ name: '', type: 'bool', internalType: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'delegations',
    inputs: [
      { name: '', type: 'bytes32', internalType: 'bytes32' },
      { name: '', type: 'address', internalType: 'address' },
    ],
    outputs: [
      { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
      { name: 'ephemeralAddress', type: 'address', internalType: 'address' },
      { name: 'expiry', type: 'uint256', internalType: 'uint256' },
      { name: 'signature', type: 'bytes', internalType: 'bytes' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'deposit',
    inputs: [{ name: 'channelId', type: 'bytes32', internalType: 'bytes32' }],
    outputs: [],
    stateMutability: 'payable',
  },
  {
    type: 'function',
    name: 'encodeState',
    inputs: [
      {
        name: 'state',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.State',
        components: [
          { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
          { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
          { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
          { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
        ],
      },
    ],
    outputs: [{ name: '', type: 'bytes', internalType: 'bytes' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    name: 'forceMove',
    inputs: [
      {
        name: 'moves',
        type: 'tuple[]',
        internalType: 'struct DataTransferAdjudicator.Move[]',
        components: [
          {
            name: 'state',
            type: 'tuple',
            internalType: 'struct DataTransferAdjudicator.State',
            components: [
              { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
              { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
              { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
              { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
            ],
          },
          { name: 'signature', type: 'bytes', internalType: 'bytes' },
        ],
      },
      {
        name: 'channel',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Channel',
        components: [
          { name: 'buyer', type: 'address', internalType: 'address' },
          { name: 'seller', type: 'address', internalType: 'address' },
          { name: 'channelNonce', type: 'uint256', internalType: 'uint256' },
          { name: 'totalPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'totalChunks', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'getChannelId',
    inputs: [
      {
        name: 'channel',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Channel',
        components: [
          { name: 'buyer', type: 'address', internalType: 'address' },
          { name: 'seller', type: 'address', internalType: 'address' },
          { name: 'channelNonce', type: 'uint256', internalType: 'uint256' },
          { name: 'totalPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'totalChunks', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    outputs: [{ name: '', type: 'bytes32', internalType: 'bytes32' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    name: 'getFinalAllocations',
    inputs: [{ name: 'channelId', type: 'bytes32', internalType: 'bytes32' }],
    outputs: [
      { name: 'buyer', type: 'uint256', internalType: 'uint256' },
      { name: 'seller', type: 'uint256', internalType: 'uint256' },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getMover',
    inputs: [
      {
        name: 'state',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.State',
        components: [
          { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
          { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
          { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
          { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
        ],
      },
      {
        name: 'channel',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Channel',
        components: [
          { name: 'buyer', type: 'address', internalType: 'address' },
          { name: 'seller', type: 'address', internalType: 'address' },
          { name: 'channelNonce', type: 'uint256', internalType: 'uint256' },
          { name: 'totalPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'totalChunks', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    outputs: [{ name: '', type: 'address', internalType: 'address' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    name: 'hasWithdrawn',
    inputs: [
      { name: '', type: 'bytes32', internalType: 'bytes32' },
      { name: '', type: 'address', internalType: 'address' },
    ],
    outputs: [{ name: '', type: 'bool', internalType: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'hashState',
    inputs: [
      {
        name: 'state',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.State',
        components: [
          { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
          { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
          { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
          { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
        ],
      },
    ],
    outputs: [{ name: '', type: 'bytes32', internalType: 'bytes32' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    name: 'highestTurnNum',
    inputs: [{ name: '', type: 'bytes32', internalType: 'bytes32' }],
    outputs: [{ name: '', type: 'uint256', internalType: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'holdings',
    inputs: [{ name: '', type: 'bytes32', internalType: 'bytes32' }],
    outputs: [{ name: '', type: 'uint256', internalType: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'recoverSigner',
    inputs: [
      {
        name: 'move',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Move',
        components: [
          {
            name: 'state',
            type: 'tuple',
            internalType: 'struct DataTransferAdjudicator.State',
            components: [
              { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
              { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
              { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
              { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
            ],
          },
          { name: 'signature', type: 'bytes', internalType: 'bytes' },
        ],
      },
    ],
    outputs: [{ name: '', type: 'address', internalType: 'address' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    name: 'refute',
    inputs: [
      {
        name: 'refutationMove',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Move',
        components: [
          {
            name: 'state',
            type: 'tuple',
            internalType: 'struct DataTransferAdjudicator.State',
            components: [
              { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
              { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
              { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
              { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
            ],
          },
          { name: 'signature', type: 'bytes', internalType: 'bytes' },
        ],
      },
      {
        name: 'channel',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Channel',
        components: [
          { name: 'buyer', type: 'address', internalType: 'address' },
          { name: 'seller', type: 'address', internalType: 'address' },
          { name: 'channelNonce', type: 'uint256', internalType: 'uint256' },
          { name: 'totalPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'totalChunks', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'registerDelegation',
    inputs: [
      {
        name: 'delegation',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Delegation',
        components: [
          { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
          { name: 'ephemeralAddress', type: 'address', internalType: 'address' },
          { name: 'expiry', type: 'uint256', internalType: 'uint256' },
          { name: 'signature', type: 'bytes', internalType: 'bytes' },
        ],
      },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'respondWithMove',
    inputs: [
      {
        name: 'responseMove',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Move',
        components: [
          {
            name: 'state',
            type: 'tuple',
            internalType: 'struct DataTransferAdjudicator.State',
            components: [
              { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
              { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
              { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
              { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
              { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
            ],
          },
          { name: 'signature', type: 'bytes', internalType: 'bytes' },
        ],
      },
      {
        name: 'channel',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Channel',
        components: [
          { name: 'buyer', type: 'address', internalType: 'address' },
          { name: 'seller', type: 'address', internalType: 'address' },
          { name: 'channelNonce', type: 'uint256', internalType: 'uint256' },
          { name: 'totalPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'totalChunks', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'timeout',
    inputs: [{ name: 'channelId', type: 'bytes32', internalType: 'bytes32' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'validTransition',
    inputs: [
      {
        name: 'fromState',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.State',
        components: [
          { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
          { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
          { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
          { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
        ],
      },
      {
        name: 'toState',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.State',
        components: [
          { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
          { name: 'turnNum', type: 'uint256', internalType: 'uint256' },
          { name: 'buyerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'sellerBalance', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkIndex', type: 'uint256', internalType: 'uint256' },
          { name: 'chunkHash', type: 'bytes32', internalType: 'bytes32' },
          { name: 'stateType', type: 'uint8', internalType: 'enum DataTransferAdjudicator.StateType' },
        ],
      },
    ],
    outputs: [{ name: '', type: 'bool', internalType: 'bool' }],
    stateMutability: 'pure',
  },
  {
    type: 'function',
    name: 'withdraw',
    inputs: [
      { name: 'channelId', type: 'bytes32', internalType: 'bytes32' },
      {
        name: 'channel',
        type: 'tuple',
        internalType: 'struct DataTransferAdjudicator.Channel',
        components: [
          { name: 'buyer', type: 'address', internalType: 'address' },
          { name: 'seller', type: 'address', internalType: 'address' },
          { name: 'channelNonce', type: 'uint256', internalType: 'uint256' },
          { name: 'totalPrice', type: 'uint256', internalType: 'uint256' },
          { name: 'totalChunks', type: 'uint256', internalType: 'uint256' },
        ],
      },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    name: 'ChallengePlayed',
    inputs: [
      { name: 'channelId', type: 'bytes32', indexed: true, internalType: 'bytes32' },
      { name: 'turnNum', type: 'uint256', indexed: false, internalType: 'uint256' },
      { name: 'endTime', type: 'uint256', indexed: false, internalType: 'uint256' },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'ChallengeRefuted',
    inputs: [
      { name: 'channelId', type: 'bytes32', indexed: true, internalType: 'bytes32' },
      { name: 'refutationTurnNum', type: 'uint256', indexed: false, internalType: 'uint256' },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'ChallengeResponded',
    inputs: [
      { name: 'channelId', type: 'bytes32', indexed: true, internalType: 'bytes32' },
      { name: 'responseTurnNum', type: 'uint256', indexed: false, internalType: 'uint256' },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'ChannelConcluded',
    inputs: [
      { name: 'channelId', type: 'bytes32', indexed: true, internalType: 'bytes32' },
      { name: 'buyerPayout', type: 'uint256', indexed: false, internalType: 'uint256' },
      { name: 'sellerPayout', type: 'uint256', indexed: false, internalType: 'uint256' },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'ChannelFunded',
    inputs: [
      { name: 'channelId', type: 'bytes32', indexed: true, internalType: 'bytes32' },
      { name: 'funder', type: 'address', indexed: true, internalType: 'address' },
      { name: 'amount', type: 'uint256', indexed: false, internalType: 'uint256' },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'DelegationRegistered',
    inputs: [
      { name: 'channelId', type: 'bytes32', indexed: true, internalType: 'bytes32' },
      { name: 'mainWallet', type: 'address', indexed: true, internalType: 'address' },
      { name: 'ephemeralAddress', type: 'address', indexed: false, internalType: 'address' },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'FundsWithdrawn',
    inputs: [
      { name: 'channelId', type: 'bytes32', indexed: true, internalType: 'bytes32' },
      { name: 'participant', type: 'address', indexed: true, internalType: 'address' },
      { name: 'amount', type: 'uint256', indexed: false, internalType: 'uint256' },
    ],
    anonymous: false,
  },
  {
    type: 'error',
    name: 'ECDSAInvalidSignature',
    inputs: [],
  },
  {
    type: 'error',
    name: 'ECDSAInvalidSignatureLength',
    inputs: [{ name: 'length', type: 'uint256', internalType: 'uint256' }],
  },
  {
    type: 'error',
    name: 'ECDSAInvalidSignatureS',
    inputs: [{ name: 's', type: 'bytes32', internalType: 'bytes32' }],
  },
  {
    type: 'error',
    name: 'ReentrancyGuardReentrantCall',
    inputs: [],
  },
] as const;

// Deprecated aliases for backward compatibility
/** @deprecated Use DATA_TRANSFER_ADJUDICATOR_ABI instead */
export const STATE_CHANNEL_ABI = DATA_TRANSFER_ADJUDICATOR_ABI;
/** @deprecated Use DATA_TRANSFER_ADJUDICATOR_ABI instead */
export const DATA_EXCHANGE_APP_ABI = DATA_TRANSFER_ADJUDICATOR_ABI;

export const CONTRACTS = {
  // Main RedatiumRegistry contract address
  REDATIUM_CONTRACT_ADDRESS: REDATIUM_CONTRACT_ADDRESS || '',

  // Registration contract address
  REGISTRATION_CONTRACT_ADDRESS: REGISTRATION_CONTRACT_ADDRESS || '',

  // DataTransferAdjudicator contract address
  DATA_TRANSFER_ADJUDICATOR_ADDRESS: DATA_TRANSFER_ADJUDICATOR_ADDRESS,

  // Deprecated aliases
  /** @deprecated Use DATA_TRANSFER_ADJUDICATOR_ADDRESS instead */
  STATE_CHANNEL_ADDRESS: DATA_TRANSFER_ADJUDICATOR_ADDRESS,
  /** @deprecated Use DATA_TRANSFER_ADJUDICATOR_ADDRESS instead */
  DATA_EXCHANGE_APP_ADDRESS: DATA_TRANSFER_ADJUDICATOR_ADDRESS,

  // Transfer contract address (optional, not currently used)
  TRANSFER_CONTRACT_ADDRESS: '',
};

/**
 * Network Configuration
 * RPC endpoints for different networks
 */
export const NETWORK_CONFIG = {
  // Mainnet (chainId: 0x1)
  '0x1': {
    name: 'Ethereum Mainnet',
    rpcUrl: 'https://eth.llamarpc.com',
    blockExplorer: 'https://etherscan.io',
  },
  // Sepolia Testnet (chainId: 0xaa36a7)
  '0xaa36a7': {
    name: 'Sepolia Testnet',
    rpcUrl: 'https://rpc.sepolia.org',
    blockExplorer: 'https://sepolia.etherscan.io',
  },
};
