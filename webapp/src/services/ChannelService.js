// DEPRECATED: This service is being replaced by the v2 channel-manager.
// New code should use: import { initChannelManager } from './channel/index.js';
// This file remains functional for backward compatibility during migration.

import { ethers } from 'ethers';
import config from '../config/env';
import StateStorageService from './StateStorageService';

const ADJUDICATOR_ABI = [
  // Deposit into a channel (channelId computed off-chain)
  "function deposit(bytes32 channelId) external payable",

  // Conclude (cooperative close) with ForceMove conclusion proof
  "function conclude(tuple(tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) state, bytes signature)[] conclusionProof, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external",

  // ForceMove dispute
  "function forceMove(tuple(tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) state, bytes signature)[] moves, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external",

  // Respond to challenge
  "function respondWithMove(tuple(tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) state, bytes signature) responseMove, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external",

  // Refute challenge with higher state
  "function refute(tuple(tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) state, bytes signature) refutationMove, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external",

  // Timeout & Withdraw
  "function timeout(bytes32 channelId) external",
  "function withdraw(bytes32 channelId, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external",

  // Delegation
  "function registerDelegation(tuple(bytes32 channelId, address ephemeralAddress, uint256 expiry, bytes signature) delegation) external",

  // View functions
  "function holdings(bytes32) external view returns (uint256)",
  "function concluded(bytes32) external view returns (bool)",
  "function highestTurnNum(bytes32) external view returns (uint256)",
  "function hasWithdrawn(bytes32, address) external view returns (bool)",
  "function getFinalAllocations(bytes32 channelId) external view returns (uint256 buyer, uint256 seller)",
  "function getChannelId(tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external pure returns (bytes32)",
  "function challenges(bytes32) external view returns (tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) endState, uint256 endTime, bool exists)",

  // Events
  "event ChannelFunded(bytes32 indexed channelId, address indexed funder, uint256 amount)",
  "event ChallengePlayed(bytes32 indexed channelId, uint256 turnNum, uint256 endTime)",
  "event ChallengeRefuted(bytes32 indexed channelId, uint256 refutationTurnNum)",
  "event ChannelFinalized(bytes32 indexed channelId)",
  "event Withdrawn(bytes32 indexed channelId, address indexed participant, uint256 amount)"
];

/**
 * ChannelService
 * Handles state channel operations against the StateChannelAdjudicator smart contract.
 * Provides off-chain state signing for P2P payment channels.
 */
const API_HEADERS = {
  'Content-Type': 'application/json',
  'ngrok-skip-browser-warning': 'true',
};

class ChannelService {
  getAdjudicatorContract(signerOrProvider) {
    return new ethers.Contract(config.STATE_CHANNEL_ADDRESS, ADJUDICATOR_ABI, signerOrProvider);
  }

  /**
   * Open a new channel with a seller by depositing ETH on-chain
   * @param {string} sellerAddress - The seller's wallet address
   * @param {string} depositAmountEth - Amount of ETH to deposit
   * @returns {Promise<Object>} Transaction result with channelId and txHash
   */
  async openChannel(sellerAddress, depositAmountEth) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const buyerAddress = await signer.getAddress();
    const contract = this.getAdjudicatorContract(signer);

    const nonce = Date.now(); // use timestamp as nonce for uniqueness
    const value = ethers.parseEther(depositAmountEth.toString());

    // Compute channelId locally: keccak256(abi.encodePacked(buyer, seller, nonce))
    // This matches the contract's getChannelId and mobile's computeChannelId
    const channelId = ethers.keccak256(
      ethers.solidityPacked(
        ['address', 'address', 'uint256'],
        [buyerAddress, sellerAddress, nonce]
      )
    );

    console.log('[ChannelService] Opening channel...');
    console.log('[ChannelService] Buyer:', buyerAddress);
    console.log('[ChannelService] Seller:', sellerAddress);
    console.log('[ChannelService] Deposit:', depositAmountEth, 'ETH');
    console.log('[ChannelService] Channel ID:', channelId);
    console.log('[ChannelService] Nonce:', nonce);

    // Deposit into the channel on the DataTransferAdjudicator
    const tx = await contract.deposit(channelId, { value, gasLimit: 500000 });
    console.log('[ChannelService] Deposit transaction sent:', tx.hash);

    const receipt = await tx.wait();
    console.log('[ChannelService] Channel funded in block:', receipt.blockNumber);

    return {
      channelId,
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      nonce,
      buyerAddress,
      sellerAddress,
    };
  }

  /**
   * Top up an existing channel with additional ETH
   * @param {string} channelId - The channel ID (bytes32)
   * @param {string} amountEth - Amount of ETH to add
   * @returns {Promise<Object>} Transaction result
   */
  async topUp(channelId, amountEth) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = this.getAdjudicatorContract(signer);

    const value = ethers.parseEther(amountEth.toString());
    const tx = await contract.deposit(channelId, { value, gasLimit: 500000 });
    const receipt = await tx.wait();

    return { transactionHash: receipt.hash };
  }

  /**
   * Get on-chain channel state
   * @param {string} channelId - The channel ID (bytes32)
   * @returns {Promise<Object>} Channel details
   */
  async getChannelOnChain(channelId) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const provider = new ethers.BrowserProvider(window.ethereum);
    const contract = this.getAdjudicatorContract(provider);

    const [holdings, concluded, highestTurnNum] = await Promise.all([
      contract.holdings(channelId),
      contract.concluded(channelId),
      contract.highestTurnNum(channelId),
    ]);

    return {
      holdings: ethers.formatEther(holdings),
      holdingsWei: holdings.toString(),
      concluded,
      highestTurnNum: Number(highestTurnNum),
    };
  }

  /**
   * Fetch channels from backend API
   * @returns {Promise<Array>} List of user's channels
   */
  async getMyChannels() {
    const walletData = localStorage.getItem('redatium_wallet');
    if (!walletData) throw new Error('No wallet connected');
    const { address } = JSON.parse(walletData);

    const response = await fetch(`${config.API_BASE_URL}/api/statechannel/user/${address}`, { headers: API_HEADERS });
    if (!response.ok) throw new Error('Failed to fetch channels');
    const data = await response.json();
    const channels = data.payload || [];

    // Persist channel info locally for independent access
    for (const ch of channels) {
      StateStorageService.saveChannelInfo(ch.channelId, {
        channelId: ch.channelId,
        participant0: ch.participant0,
        participant1: ch.participant1,
        channelType: ch.channelType,
        status: ch.status,
      });
    }

    return channels;
  }

  /**
   * Fetch a single channel from backend
   * @param {string} channelId
   * @returns {Promise<Object>} Channel details
   */
  async getChannel(channelId) {
    const response = await fetch(`${config.API_BASE_URL}/api/statechannel/${channelId}`, { headers: API_HEADERS });
    if (!response.ok) throw new Error('Failed to fetch channel');
    const data = await response.json();
    const channel = data.payload;

    if (channel) {
      StateStorageService.saveChannelInfo(channelId, {
        channelId: channel.channelId,
        participant0: channel.participant0,
        participant1: channel.participant1,
        channelType: channel.channelType,
        status: channel.status,
      });
    }

    return channel;
  }

  /**
   * Fetch states for a channel from backend
   * @param {string} channelId
   * @returns {Promise<Array>} List of signed states
   */
  async getChannelStates(channelId) {
    const response = await fetch(`${config.API_BASE_URL}/api/statechannel/${channelId}/states`, { headers: API_HEADERS });
    if (!response.ok) throw new Error('Failed to fetch states');
    const data = await response.json();
    const states = data.payload || [];

    // Persist the latest fully-signed state locally
    if (states.length > 0) {
      const latest = states[states.length - 1];
      if (latest.signature0 && latest.signature1) {
        StateStorageService.saveLatestState(channelId, {
          channelId: latest.channelId,
          turnNum: latest.turnNum,
          allocation0: latest.allocation0,
          allocation1: latest.allocation1,
          isFinal: latest.isFinal,
          signature0: latest.signature0,
          signature1: latest.signature1,
        });
      }
    }

    return states;
  }

  /**
   * Propose a purchase to the backend (registers it for the seller to accept)
   * @param {string} channelId - The buyer's channel ID
   * @param {string} datasetId - The dataset GUID
   * @param {string} sellerAddress - The seller's wallet address
   * @param {string} priceEth - Price in ETH
   * @returns {Promise<Object>} The proposed purchase (VirtualEscrow)
   */
  async proposePurchase(channelId, datasetId, sellerAddress, priceEth) {
    const response = await fetch(`${config.API_BASE_URL}/api/statechannel/purchase/propose`, {
      method: 'POST',
      headers: API_HEADERS,
      body: JSON.stringify({
        payload: {
          buyerChannelId: channelId,
          datasetId,
          sellerAddress,
          price: ethers.parseEther(priceEth.toString()).toString(),
          priceEth: priceEth.toString(),
          hashLock: '',
        },
      }),
    });

    if (!response.ok) throw new Error('Failed to propose purchase');
    const data = await response.json();
    if (data.exception) throw new Error(data.exception.description);
    return data.payload;
  }

  /**
   * Hash a state to match the contract's _hashState function.
   * keccak256(abi.encode(channelId, turnNum, alloc0, alloc1, isFinal))
   * @param {Object} state - The channel state
   * @returns {string} The state hash
   */
  hashState(state) {
    return ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(
        ['bytes32', 'uint48', 'uint256', 'uint256', 'bool'],
        [
          state.channelId,
          state.turnNum,
          state.allocations[0],
          state.allocations[1],
          state.isFinal,
        ]
      )
    );
  }

  /**
   * Build a payment state update: transfers chunkPrice from buyer to seller.
   * @param {Object} currentState - The current channel state
   * @param {string|bigint} chunkPrice - Price in wei to transfer
   * @returns {Object} The next state object
   */
  buildPaymentState(currentState, chunkPrice) {
    const newBuyerAlloc = BigInt(currentState.allocations[0]) - BigInt(chunkPrice);
    const newSellerAlloc = BigInt(currentState.allocations[1]) + BigInt(chunkPrice);

    if (newBuyerAlloc < 0n) {
      throw new Error('Insufficient channel balance for payment');
    }

    return {
      channelId: currentState.channelId,
      turnNum: currentState.turnNum + 1,
      allocations: [newBuyerAlloc.toString(), newSellerAlloc.toString()],
      isFinal: false,
    };
  }

  /**
   * Build an acknowledgement state (same allocations, incremented turnNum).
   * @param {Object} currentState - The current channel state
   * @returns {Object} The next state object
   */
  buildAckState(currentState) {
    return {
      channelId: currentState.channelId,
      turnNum: currentState.turnNum + 1,
      allocations: [...currentState.allocations],
      isFinal: false,
    };
  }

  /**
   * Build a conclude (final) state for cooperative close.
   * @param {Object} currentState - The current channel state
   * @returns {Object} The next state object with isFinal=true
   */
  buildConcludeState(currentState) {
    return {
      channelId: currentState.channelId,
      turnNum: currentState.turnNum + 1,
      allocations: [...currentState.allocations],
      isFinal: true,
    };
  }

  /**
   * Sign the cooperative close hash with the actual wallet (MetaMask popup).
   * This signature is needed for on-chain cooperativeClose which verifies
   * against the participant addresses stored in the contract.
   * @param {string} channelId
   * @param {string} allocation0 - Buyer's final allocation
   * @param {string} allocation1 - Seller's final allocation
   * @returns {Promise<string>} The wallet signature
   */
  async signCloseWithWallet(channelId, allocation0, allocation1) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const closeHash = ethers.solidityPackedKeccak256(
      ['bytes32', 'uint256', 'uint256', 'string'],
      [channelId, allocation0, allocation1, 'cooperativeClose']
    );

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const signature = await signer.signMessage(ethers.getBytes(closeHash));
    console.log('[ChannelService] Buyer signed cooperative close with wallet');
    return signature;
  }

  /**
   * Get or create a local session signing wallet derived from a one-time MetaMask signature.
   * The user signs a deterministic message once, and we derive a private key from that signature.
   * Stored in localStorage for reuse across page loads.
   * @returns {Promise<ethers.Wallet>} The session wallet
   */
  async getSessionWallet() {
    if (this._sessionWallet) return this._sessionWallet;

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const account = await signer.getAddress();
    const storageKey = `redatium:session_key:${account.toLowerCase()}`;

    // Try to load existing session key
    const storedKey = localStorage.getItem(storageKey);
    if (storedKey) {
      this._sessionWallet = new ethers.Wallet(storedKey);
      console.log('[ChannelService] Loaded session key, address:', this._sessionWallet.address);
      return this._sessionWallet;
    }

    // One-time MetaMask signature to derive session key
    console.log('[ChannelService] Requesting one-time signature to create session key...');
    const message = 'Redatium State Channel Session Key';
    const signature = await signer.signMessage(message);

    // Derive a private key deterministically from the signature
    const derivedKey = ethers.keccak256(signature);
    const wallet = new ethers.Wallet(derivedKey);

    localStorage.setItem(storageKey, wallet.privateKey);
    this._sessionWallet = wallet;
    console.log('[ChannelService] Session key created from wallet signature, address:', wallet.address);
    return wallet;
  }

  /**
   * Sign a state hash with the actual MetaMask wallet (popup required).
   * Use for states that need to be verifiable on-chain (e.g. initial state for disputes).
   * @param {Object} state - The state to sign {channelId, turnNum, allocations, isFinal}
   * @returns {Promise<string>} The wallet signature
   */
  async signStateWithWallet(state) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const stateHash = this.hashState(state);
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const signature = await signer.signMessage(ethers.getBytes(stateHash));
    console.log('[ChannelService] State signed with wallet, turnNum:', state.turnNum);
    return signature;
  }

  /**
   * Sign a state update using the local session key (instant, no MetaMask popup).
   * Uses hashState which matches the contract's _hashState.
   * @param {Object} state - The state to sign {channelId, turnNum, allocations, isFinal}
   * @returns {Promise<string>} The signature
   */
  async signState(state) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const wallet = await this.getSessionWallet();
    const stateHash = this.hashState(state);
    const signature = await wallet.signMessage(ethers.getBytes(stateHash));
    console.log('[ChannelService] State signed locally, turnNum:', state.turnNum);

    // Persist the signed state locally (buyer signature = signature0)
    StateStorageService.saveLatestState(state.channelId, {
      channelId: state.channelId,
      turnNum: state.turnNum,
      allocation0: state.allocations[0]?.toString(),
      allocation1: state.allocations[1]?.toString(),
      isFinal: state.isFinal || false,
      signature0: signature,
      signature1: '', // counterparty signature not known yet
    });

    return signature;
  }

  // =========================================================
  // FORCEMOVE STATE FORMAT (matches DataTransferAdjudicator)
  // =========================================================

  /**
   * Hash a ForceMove state matching the DataTransferAdjudicator's hashState:
   *   keccak256(abi.encode(channelId, turnNum, buyerBalance, sellerBalance, chunkIndex, chunkHash, stateType))
   * @param {Object} state - ForceMove state { channelId, turnNum, buyerBalance, sellerBalance, chunkIndex, chunkHash, stateType }
   * @returns {string} The state hash
   */
  hashStateFM(state) {
    return ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(
        ['bytes32', 'uint256', 'uint256', 'uint256', 'uint256', 'bytes32', 'uint8'],
        [
          state.channelId,
          state.turnNum,
          state.buyerBalance,
          state.sellerBalance,
          state.chunkIndex,
          state.chunkHash,
          state.stateType,
        ]
      )
    );
  }

  /**
   * Sign a ForceMove state with the actual MetaMask wallet (popup required).
   * Used for PRE_FUND_SETUP states where the on-chain contract verifies the main wallet.
   * @param {Object} state - ForceMove state
   * @returns {Promise<string>} The wallet signature
   */
  async signStateFMWithWallet(state) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const stateHash = this.hashStateFM(state);
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const signature = await signer.signMessage(ethers.getBytes(stateHash));
    console.log('[ChannelService] FM state signed with wallet, turnNum:', state.turnNum);
    return signature;
  }

  /**
   * Sign a ForceMove state with the session key (instant, no popup).
   * Used for POST_FUND_SETUP, GAME, and CONCLUDE states.
   * @param {Object} state - ForceMove state
   * @returns {Promise<string>} The signature
   */
  async signStateFM(state) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const wallet = await this.getSessionWallet();
    const stateHash = this.hashStateFM(state);
    const signature = await wallet.signMessage(ethers.getBytes(stateHash));
    console.log('[ChannelService] FM state signed locally, turnNum:', state.turnNum, 'type:', state.stateType);

    // Persist the signed state locally
    StateStorageService.saveLatestState(state.channelId, {
      channelId: state.channelId,
      turnNum: state.turnNum,
      allocation0: state.buyerBalance?.toString(),
      allocation1: state.sellerBalance?.toString(),
      isFinal: state.stateType === 3, // CONCLUDE
      signature0: signature,
      signature1: '',
    });

    return signature;
  }

  /**
   * Build a ForceMove PRE_FUND_SETUP state (turnNum=0, buyer's proposal).
   * @param {string} channelId
   * @param {string} totalPrice - wei string
   * @returns {Object} ForceMove state
   */
  buildProposalState(channelId, totalPrice) {
    return {
      channelId,
      turnNum: 0,
      buyerBalance: totalPrice,
      sellerBalance: '0',
      chunkIndex: 0,
      chunkHash: ethers.ZeroHash,
      stateType: 0, // PRE_FUND_SETUP
    };
  }

  /**
   * Build a ForceMove POST_FUND_SETUP state (buyer turnNum=2).
   * @param {string} channelId
   * @param {string} buyerBalance
   * @param {string} sellerBalance
   * @returns {Object} ForceMove state
   */
  buildFundingConfirmState(channelId, buyerBalance, sellerBalance) {
    return {
      channelId,
      turnNum: 2,
      buyerBalance,
      sellerBalance,
      chunkIndex: 0,
      chunkHash: ethers.ZeroHash,
      stateType: 1, // POST_FUND_SETUP
    };
  }

  /**
   * Build a ForceMove GAME payment ack state (buyer co-signs after receiving chunk).
   * In GAME phase: even = seller, odd = buyer. So buyer acks at odd turnNums.
   * @param {Object} sellerState - The seller's GAME state from chunk_delivery
   * @returns {Object} ForceMove state (buyer ack)
   */
  buildPaymentAckState(sellerState) {
    return {
      channelId: sellerState.channelId,
      turnNum: sellerState.turnNum + 1,
      buyerBalance: sellerState.buyerBalance,
      sellerBalance: sellerState.sellerBalance,
      chunkIndex: sellerState.chunkIndex,
      chunkHash: sellerState.chunkHash,
      stateType: 2, // GAME
    };
  }

  /**
   * Build a ForceMove CONCLUDE state.
   * @param {Object} currentState - The current ForceMove state
   * @returns {Object} ForceMove state with stateType=CONCLUDE
   */
  buildConcludeStateFM(currentState) {
    // For GAME/CONCLUDE: even turnNum = seller, odd turnNum = buyer.
    // Buyer must sign an ODD turnNum. Find the next odd turnNum after currentState.
    const next = currentState.turnNum + 1;
    const buyerTurn = next % 2 === 1 ? next : next + 1;
    return {
      channelId: currentState.channelId,
      turnNum: buyerTurn,
      buyerBalance: currentState.buyerBalance,
      sellerBalance: currentState.sellerBalance,
      chunkIndex: currentState.chunkIndex,
      chunkHash: currentState.chunkHash,
      stateType: 3, // CONCLUDE
    };
  }

  /**
   * Request cooperative close of channel via backend.
   * Buyer signs the close hash and sends to backend for countersigning.
   * @param {string} channelId
   * @returns {Promise<Object>} Close result
   */
  async requestClose(channelId) {
    // Try local state first, then backend states, then channel initial allocations
    let finalAllocation0, finalAllocation1;

    const localState = StateStorageService.getLatestState(channelId);
    if (localState) {
      finalAllocation0 = localState.allocation0;
      finalAllocation1 = localState.allocation1;
      console.log('[ChannelService] Using local state for close:', { finalAllocation0, finalAllocation1 });
    } else {
      const states = await this.getChannelStates(channelId);
      const latestState = states[states.length - 1];
      if (latestState) {
        finalAllocation0 = latestState.allocation0;
        finalAllocation1 = latestState.allocation1;
      } else {
        const channel = await this.getChannel(channelId);
        if (!channel) throw new Error('Channel not found');
        finalAllocation0 = channel.allocation0;
        finalAllocation1 = channel.allocation1;
      }
    }

    // Build the same close hash the contract verifies:
    // keccak256(abi.encodePacked(channelId, finalAllocations[0], finalAllocations[1], "cooperativeClose"))
    const closeHash = ethers.solidityPackedKeccak256(
      ['bytes32', 'uint256', 'uint256', 'string'],
      [channelId, finalAllocation0, finalAllocation1, 'cooperativeClose']
    );

    // Sign with session key (instant, no MetaMask popup)
    const wallet = await this.getSessionWallet();
    const buyerSignature = await wallet.signMessage(ethers.getBytes(closeHash));
    console.log('[ChannelService] Buyer signed cooperative close (session key)');

    // Send to backend for countersigning and on-chain submission
    const response = await fetch(`${config.API_BASE_URL}/api/statechannel/close`, {
      method: 'POST',
      headers: API_HEADERS,
      body: JSON.stringify({
        payload: {
          channelId,
          finalAllocation0: finalAllocation0.toString(),
          finalAllocation1: finalAllocation1.toString(),
          signature0: buyerSignature,
        },
      }),
    });

    if (!response.ok) throw new Error('Failed to close channel');
    const data = await response.json();
    if (data.exception) throw new Error(data.exception.description);
    return data.payload;
  }

  /**
   * Settle a purchase after channel finalization.
   * Tells the backend to credit the seller's wallet with the earned amount.
   * @param {string} channelId - The channel ID (bytes32)
   * @param {string} finalAllocation0 - Buyer's final allocation in wei
   * @param {string} finalAllocation1 - Seller's final allocation in wei
   * @returns {Promise<Object>} The settled VirtualEscrow
   */
  async settlePurchase(channelId, finalAllocation0, finalAllocation1) {
    const response = await fetch(`${config.API_BASE_URL}/api/statechannel/settle-purchase`, {
      method: 'POST',
      headers: API_HEADERS,
      body: JSON.stringify({
        payload: {
          channelId,
          finalAllocation0: finalAllocation0.toString(),
          finalAllocation1: finalAllocation1.toString(),
        },
      }),
    });

    if (!response.ok) {
      console.warn('[ChannelService] settlePurchase failed:', response.status);
      return null;
    }
    const data = await response.json();
    if (data.exception) {
      console.warn('[ChannelService] settlePurchase error:', data.exception.description);
      return null;
    }
    console.log('[ChannelService] Purchase settled successfully');
    return data.payload;
  }

  /**
   * Submit cooperative close on-chain with both wallet signatures (buyer-side).
   * Signs close hash with MetaMask, encodes cooperativeClose call, submits tx.
   * @param {string} channelId
   * @param {[string, string]} finalAllocations - [buyerAlloc, sellerAlloc] in wei
   * @param {string} counterpartyWalletSig - The seller's wallet signature on the close hash
   * @returns {Promise<string>} Transaction hash
   */
  async cooperativeCloseDirect(channelId, finalAllocations, counterpartyWalletSig) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    // Sign close hash with buyer's wallet
    const buyerWalletSig = await this.signCloseWithWallet(
      channelId,
      finalAllocations[0],
      finalAllocations[1],
    );

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = this.getAdjudicatorContract(signer);

    console.log('[ChannelService] Submitting cooperativeClose on-chain...');
    console.log('[ChannelService] Channel:', channelId);
    console.log('[ChannelService] Allocations:', finalAllocations[0], finalAllocations[1]);

    const tx = await contract.cooperativeClose(
      channelId,
      [finalAllocations[0], finalAllocations[1]],
      [buyerWalletSig, counterpartyWalletSig],
      { gasLimit: 500000 },
    );

    console.log('[ChannelService] Cooperative close tx:', tx.hash);
    const receipt = await tx.wait();
    console.log('[ChannelService] Cooperative close confirmed in block:', receipt.blockNumber);
    return tx.hash;
  }

  // =========================================================
  // FORCEMOVE DISPUTE HELPERS
  // =========================================================

  /**
   * Encode a signed state for the contract's Move struct:
   *   Move { State state, bytes signature }
   * @param {{state: Object, signature: string}} signedState
   * @returns {Array} Tuple matching the contract ABI
   */
  _toContractMove(signedState) {
    const s = signedState.state;
    return [
      [
        s.channelId,
        s.turnNum,
        s.buyerBalance,
        s.sellerBalance,
        s.chunkIndex,
        s.chunkHash,
        s.stateType,
      ],
      signedState.signature,
    ];
  }

  /**
   * Encode an fmChannel object for the contract's Channel struct:
   *   Channel { address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks }
   * @param {Object} fmChannel
   * @returns {Array} Tuple matching the contract ABI
   */
  _toContractChannel(fmChannel) {
    return [
      fmChannel.buyer,
      fmChannel.seller,
      fmChannel.channelNonce,
      fmChannel.totalPrice,
      fmChannel.totalChunks,
    ];
  }

  // =========================================================
  // FORCEMOVE DISPUTE METHODS
  // =========================================================

  /**
   * Submit a forceMove challenge with signed states.
   * @param {Array<{state: Object, signature: string}>} moves - Last 2+ signed states
   * @param {Object} fmChannel - { buyer, seller, channelNonce, totalPrice, totalChunks }
   * @returns {Promise<string>} Transaction hash
   */
  async submitForceMove(moves, fmChannel) {
    if (!window.ethereum) throw new Error('MetaMask not available');
    if (!moves || moves.length === 0) throw new Error('No moves provided for forceMove');

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = this.getAdjudicatorContract(signer);
    const channelTuple = this._toContractChannel(fmChannel);

    // Query on-chain highestTurnNum to filter out stale states
    const channelId = await contract.getChannelId(channelTuple);
    const onChainHighest = await contract.highestTurnNum(channelId);
    const highestNum = Number(onChainHighest);
    console.log('[ChannelService] On-chain highestTurnNum:', highestNum);

    // Only submit moves whose turnNum exceeds on-chain highestTurnNum
    const validMoves = moves.filter(m => m.state.turnNum > highestNum);
    if (validMoves.length === 0) {
      throw new Error(
        `No moves with turnNum > ${highestNum} (on-chain highestTurnNum). ` +
        `Available turnNums: [${moves.map(m => m.state.turnNum).join(', ')}]`
      );
    }

    // Use last 2 valid moves (or all if fewer)
    const selectedMoves = validMoves.length >= 2 ? validMoves.slice(-2) : validMoves;
    const contractMoves = selectedMoves.map(m => this._toContractMove(m));

    console.log('[ChannelService] Submitting forceMove with', selectedMoves.length, 'moves');
    console.log('[ChannelService] turnNums:', selectedMoves.map(m => m.state.turnNum));

    const tx = await contract.forceMove(contractMoves, channelTuple, { gasLimit: 500000 });
    console.log('[ChannelService] ForceMove tx:', tx.hash);
    await tx.wait();
    return tx.hash;
  }

  /**
   * Refute a challenge with a higher-turnNum signed state.
   * @param {{state: Object, signature: string}} refutationMove
   * @param {Object} fmChannel
   * @returns {Promise<string>} Transaction hash
   */
  async refuteChallenge(refutationMove, fmChannel) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = this.getAdjudicatorContract(signer);

    const contractMove = this._toContractMove(refutationMove);
    const channelTuple = this._toContractChannel(fmChannel);

    console.log('[ChannelService] Refuting challenge with turnNum:', refutationMove.state.turnNum);

    const tx = await contract.refute(contractMove, channelTuple, { gasLimit: 500000 });
    console.log('[ChannelService] Refute tx:', tx.hash);
    await tx.wait();
    return tx.hash;
  }

  /**
   * Respond to a challenge with the next valid move.
   * @param {{state: Object, signature: string}} responseMove
   * @param {Object} fmChannel
   * @returns {Promise<string>} Transaction hash
   */
  async respondWithMove(responseMove, fmChannel) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = this.getAdjudicatorContract(signer);

    const contractMove = this._toContractMove(responseMove);
    const channelTuple = this._toContractChannel(fmChannel);

    console.log('[ChannelService] Responding with move turnNum:', responseMove.state.turnNum);

    const tx = await contract.respondWithMove(contractMove, channelTuple, { gasLimit: 500000 });
    console.log('[ChannelService] RespondWithMove tx:', tx.hash);
    await tx.wait();
    return tx.hash;
  }

  /**
   * Submit a conclusion proof on-chain (two consecutive CONCLUDE states).
   * @param {Array<{state: Object, signature: string}>} conclusionProof - [state1, state2]
   * @param {Object} fmChannel
   * @returns {Promise<string>} Transaction hash
   */
  async submitConclude(conclusionProof, fmChannel) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = this.getAdjudicatorContract(signer);

    const contractMoves = conclusionProof.map(m => this._toContractMove(m));
    const channelTuple = this._toContractChannel(fmChannel);

    console.log('[ChannelService] Submitting conclude proof');

    const tx = await contract.conclude(contractMoves, channelTuple, { gasLimit: 500000 });
    console.log('[ChannelService] Conclude tx:', tx.hash);
    await tx.wait();
    return tx.hash;
  }

  /**
   * Withdraw funds directly from a finalized channel.
   * @param {string} channelId
   * @param {Object} [fmChannel] - Channel tuple (required by new contract ABI)
   * @returns {Promise<string>} Transaction hash
   */
  async withdrawDirect(channelId, fmChannel) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = this.getAdjudicatorContract(signer);

    let tx;
    if (fmChannel) {
      const channelTuple = this._toContractChannel(fmChannel);
      tx = await contract.withdraw(channelId, channelTuple, { gasLimit: 500000 });
    } else {
      // Fallback for channels without fmChannel data
      tx = await contract.withdraw(channelId, { gasLimit: 500000 });
    }
    console.log('[ChannelService] Direct withdraw tx:', tx.hash);
    await tx.wait();
    return tx.hash;
  }

  /**
   * Finalize a challenged channel after the 24h timeout period expires.
   * Calls the contract's timeout(bytes32 channelId) function.
   * @param {string} channelId
   * @returns {Promise<string>} Transaction hash
   */
  async timeoutDirect(channelId) {
    if (!window.ethereum) throw new Error('MetaMask not available');

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = this.getAdjudicatorContract(signer);

    const tx = await contract.timeout(channelId);
    console.log('[ChannelService] Direct timeout tx:', tx.hash);
    return tx.hash;
  }
}

// Export singleton instance
export default new ChannelService();
