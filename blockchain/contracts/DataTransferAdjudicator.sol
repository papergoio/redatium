// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @title DataTransferAdjudicator
/// @dev Shared ForceMove-style adjudicator for P2P dataset transfers.
///      All channels are multiplexed by channelId within a single deployment.
contract DataTransferAdjudicator is ReentrancyGuard, EIP712 {
    using ECDSA for bytes32;

    // =========================================================
    // DATA STRUCTURES
    // =========================================================

    struct ChannelState {
        bytes32  channelId;       // keccak256(seller, buyer, channelNonce)
        uint8    stateType;       // 0=SETUP, 1=GAME, 2=CONCLUDE
        uint48   turnNum;
        uint128  sellerBalance;
        uint128  buyerBalance;
        bytes32  chunkHash;       // hash of latest delivered chunk (zero during SETUP/CONCLUDE)
        uint32   chunkIndex;      // 0-indexed chunk counter
        uint32   totalChunks;     // immutable per channel
        uint128  pricePerChunk;   // immutable per channel (wei)
        bytes32  datasetId;       // immutable per channel
    }

    struct Channel {
        address  seller;
        address  buyer;
        uint48   challengeExpiry;    // 0 = no challenge, >0 = deadline
        uint48   highestTurnNum;     // anti-griefing: floor for new force-moves
        uint128  sellerBalance;      // from challenge/conclude state (for withdrawal)
        uint128  buyerBalance;       // from challenge/conclude state (for withdrawal)
        uint32   challengeDuration;  // seconds, set at deposit time
        bool     finalized;          // true after conclude or expired challenge
    }

    struct Delegation {
        uint48 expiry;
        bool   active;
    }

    // =========================================================
    // CONSTANTS
    // =========================================================

    uint8 public constant SETUP    = 0;
    uint8 public constant GAME     = 1;
    uint8 public constant CONCLUDE = 2;

    bytes32 public constant CHANNEL_STATE_TYPEHASH = keccak256(
        "ChannelState(bytes32 channelId,uint8 stateType,uint48 turnNum,uint128 sellerBalance,uint128 buyerBalance,bytes32 chunkHash,uint32 chunkIndex,uint32 totalChunks,uint128 pricePerChunk,bytes32 datasetId)"
    );

    // =========================================================
    // STATE
    // =========================================================

    mapping(bytes32 => Channel) public channels;
    mapping(bytes32 => uint256) public holdings;
    mapping(bytes32 => mapping(address => Delegation)) public delegations;
    mapping(bytes32 => mapping(address => address)) public delegateToMain;

    // Store challenge state for timeout finalization
    mapping(bytes32 => ChannelState) internal _challengeStates;

    // Track withdrawals
    mapping(bytes32 => mapping(address => bool)) internal _withdrawn;

    // =========================================================
    // EVENTS
    // =========================================================

    event ChannelFunded(bytes32 indexed channelId, address indexed funder, uint256 amount);
    event ChallengeRaised(bytes32 indexed channelId, uint48 turnNum, uint48 expiry);
    event ChallengeResponded(bytes32 indexed channelId, uint48 turnNum);
    event ChallengeRefuted(bytes32 indexed channelId, uint48 turnNum);
    event ChannelFinalized(bytes32 indexed channelId, uint128 sellerBalance, uint128 buyerBalance);
    event FundsWithdrawn(bytes32 indexed channelId, address indexed participant, uint256 amount);
    event DelegationRegistered(bytes32 indexed channelId, address indexed mainWallet, address delegateKey);
    event DelegationRevoked(bytes32 indexed channelId, address delegateKey);

    // =========================================================
    // CONSTRUCTOR
    // =========================================================

    constructor() EIP712("Redatium", "1") {}

    // =========================================================
    // PURE HELPERS
    // =========================================================

    /// @notice Compute channelId from participants + nonce
    function computeChannelId(address seller, address buyer, uint256 channelNonce) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(seller, buyer, channelNonce));
    }

    // =========================================================
    // EXTERNAL FUNCTIONS
    // =========================================================

    /// @notice Buyer deposits ETH. Requires EIP-712 sigs on SETUP states (turnNum 0 and 1).
    function deposit(
        ChannelState calldata state0,
        bytes calldata sig0,
        ChannelState calldata state1,
        bytes calldata sig1,
        uint32 challengeDuration_,
        address sellerDelegate,
        address buyerDelegate,
        uint48 delegateExpiry
    ) external payable {
        require(msg.value > 0, "Must send ETH");
        require(state0.stateType == SETUP && state1.stateType == SETUP, "States must be SETUP");
        require(state0.turnNum == 0, "state0 turnNum must be 0");
        require(state1.turnNum == 1, "state1 turnNum must be 1");
        require(state0.channelId == state1.channelId, "channelId mismatch");

        bytes32 channelId = state0.channelId;
        require(channels[channelId].seller == address(0), "Channel already exists");

        // Verify valid transition
        _validTransition(state0, state1);

        // Recover signers via EIP-712
        address signer0 = _recoverEIP712(state0, sig0);
        address signer1 = _recoverEIP712(state1, sig1);

        // turnNum 0 is even => seller signs, turnNum 1 is odd => buyer signs
        // We derive seller and buyer from signatures
        address seller = signer0;
        address buyer  = signer1;

        // Create channel
        channels[channelId] = Channel({
            seller: seller,
            buyer: buyer,
            challengeExpiry: 0,
            highestTurnNum: 1,
            sellerBalance: 0,
            buyerBalance: 0,
            challengeDuration: challengeDuration_,
            finalized: false
        });

        holdings[channelId] += msg.value;
        emit ChannelFunded(channelId, msg.sender, msg.value);

        // Register delegations atomically if provided
        if (sellerDelegate != address(0) && delegateExpiry > block.timestamp) {
            delegations[channelId][sellerDelegate] = Delegation({expiry: delegateExpiry, active: true});
            delegateToMain[channelId][sellerDelegate] = seller;
            emit DelegationRegistered(channelId, seller, sellerDelegate);
        }
        if (buyerDelegate != address(0) && delegateExpiry > block.timestamp) {
            delegations[channelId][buyerDelegate] = Delegation({expiry: delegateExpiry, active: true});
            delegateToMain[channelId][buyerDelegate] = buyer;
            emit DelegationRegistered(channelId, buyer, buyerDelegate);
        }
    }

    /// @notice Cooperative close: 2 consecutive CONCLUDE states. Immediately finalizes.
    function conclude(
        ChannelState calldata state0,
        bytes calldata sig0,
        ChannelState calldata state1,
        bytes calldata sig1
    ) external {
        require(state0.stateType == CONCLUDE, "state0 must be CONCLUDE");
        require(state1.stateType == CONCLUDE, "state1 must be CONCLUDE");
        require(state0.channelId == state1.channelId, "channelId mismatch");

        bytes32 channelId = state0.channelId;
        Channel storage ch = channels[channelId];
        require(ch.seller != address(0), "Channel does not exist");
        require(!ch.finalized, "Channel already finalized");

        _validTransition(state0, state1);

        // Verify signatures — use _verifySignature which checks delegation
        require(_verifySignature(state0, sig0, ch.seller, ch.buyer), "Invalid sig on state0");
        require(_verifySignature(state1, sig1, ch.seller, ch.buyer), "Invalid sig on state1");

        ch.finalized = true;
        ch.sellerBalance = state1.sellerBalance;
        ch.buyerBalance = state1.buyerBalance;
        if (state1.turnNum > ch.highestTurnNum) {
            ch.highestTurnNum = state1.turnNum;
        }

        // Clear any active challenge
        if (ch.challengeExpiry > 0) {
            ch.challengeExpiry = 0;
            delete _challengeStates[channelId];
        }

        emit ChannelFinalized(channelId, state1.sellerBalance, state1.buyerBalance);
    }

    /// @notice Withdraw funds after finalization
    function withdraw(bytes32 channelId) external nonReentrant {
        Channel storage ch = channels[channelId];
        require(ch.finalized, "Channel not finalized");
        require(msg.sender == ch.seller || msg.sender == ch.buyer, "Not a participant");
        require(!_withdrawn[channelId][msg.sender], "Already withdrawn");

        _withdrawn[channelId][msg.sender] = true;

        uint256 amount;
        if (msg.sender == ch.seller) {
            amount = ch.sellerBalance;
        } else {
            amount = ch.buyerBalance;
        }

        if (amount > 0) {
            require(holdings[channelId] >= amount, "Insufficient holdings");
            holdings[channelId] -= amount;
            (bool success,) = msg.sender.call{value: amount}("");
            require(success, "Transfer failed");
        }

        emit FundsWithdrawn(channelId, msg.sender, amount);
    }

    /// @notice Submit force-move challenge with 2 consecutive valid states
    function forceMove(
        ChannelState[2] calldata states,
        bytes[2] calldata sigs,
        bytes calldata certificate
    ) external {
        bytes32 channelId = states[0].channelId;
        require(states[1].channelId == channelId, "channelId mismatch");

        Channel storage ch = channels[channelId];
        require(ch.seller != address(0), "Channel does not exist");
        require(!ch.finalized, "Channel already finalized");
        require(states[1].turnNum > ch.highestTurnNum, "turnNum must exceed highestTurnNum");

        // Validate transition
        _validTransition(states[0], states[1]);

        // Verify signatures
        require(_verifySignature(states[0], sigs[0], ch.seller, ch.buyer), "Invalid sig on state0");
        require(_verifySignature(states[1], sigs[1], ch.seller, ch.buyer), "Invalid sig on state1");

        // Verify certificate: caller must be participant, certificate = participant signs forceMove message
        require(msg.sender == ch.seller || msg.sender == ch.buyer, "Caller must be participant");
        bytes32 certHash = keccak256(abi.encodePacked("forceMove", channelId, states[1].turnNum));
        bytes32 certDigest = _hashTypedDataV4(keccak256(abi.encode(
            keccak256("ForceMoveCertificate(bytes32 certHash)"),
            certHash
        )));
        address certSigner = ECDSA.recover(certDigest, certificate);
        require(certSigner == ch.seller || certSigner == ch.buyer, "Invalid certificate signer");

        // Set challenge
        uint48 expiry = uint48(block.timestamp) + uint48(ch.challengeDuration);
        ch.challengeExpiry = expiry;
        ch.highestTurnNum = states[1].turnNum;
        ch.sellerBalance = states[1].sellerBalance;
        ch.buyerBalance = states[1].buyerBalance;
        _challengeStates[channelId] = states[1];

        emit ChallengeRaised(channelId, states[1].turnNum, expiry);
    }

    /// @notice Respond to a challenge with the next valid move
    function respondWithMove(
        ChannelState calldata challengeState,
        ChannelState calldata response,
        bytes calldata sig
    ) external {
        bytes32 channelId = challengeState.channelId;
        Channel storage ch = channels[channelId];

        require(ch.challengeExpiry > 0, "No active challenge");
        require(block.timestamp < ch.challengeExpiry, "Challenge already expired");
        require(response.channelId == channelId, "channelId mismatch");

        // Verify challengeState matches stored challenge state
        require(_hashChannelState(challengeState) == _hashChannelState(_challengeStates[channelId]),
                "Challenge state mismatch");

        // Validate transition from challenge state to response
        _validTransition(challengeState, response);

        // Verify response signature
        require(_verifySignature(response, sig, ch.seller, ch.buyer), "Invalid response signature");

        // Clear challenge
        ch.challengeExpiry = 0;
        ch.highestTurnNum = response.turnNum;
        delete _challengeStates[channelId];

        emit ChallengeResponded(channelId, response.turnNum);
    }

    /// @notice Refute a challenge by showing the challenger signed a later state
    function refute(
        ChannelState calldata laterState,
        bytes calldata sig
    ) external {
        bytes32 channelId = laterState.channelId;
        Channel storage ch = channels[channelId];

        require(ch.challengeExpiry > 0, "No active challenge");
        require(block.timestamp < ch.challengeExpiry, "Challenge already expired");
        require(laterState.turnNum > ch.highestTurnNum, "Later state turnNum must exceed challenge");

        // The challenger is the one who made the forceMove (whose turn it was on the challenge state).
        // The challenge state is at ch.highestTurnNum. The challenger signed that state.
        // For refute, we need the challenger to have signed a later state.
        // The challenger is the mover of the challenge state (highestTurnNum stored from forceMove).
        ChannelState storage challengeState = _challengeStates[channelId];
        address challenger = _getMover(challengeState.turnNum, ch.seller, ch.buyer);

        // Verify laterState is signed by the challenger
        address signer = _recoverEIP712(laterState, sig);
        require(signer == challenger || _isDelegateOf(channelId, signer, challenger),
                "Later state must be signed by challenger");

        // Clear challenge
        ch.challengeExpiry = 0;
        ch.highestTurnNum = laterState.turnNum;
        delete _challengeStates[channelId];

        emit ChallengeRefuted(channelId, laterState.turnNum);
    }

    /// @notice Alternative response: provide 2 consecutive states where states[0].turnNum matches challenge
    function alternativeRespondWithMove(
        ChannelState[2] calldata states,
        bytes[2] calldata sigs
    ) external {
        bytes32 channelId = states[0].channelId;
        require(states[1].channelId == channelId, "channelId mismatch");

        Channel storage ch = channels[channelId];
        require(ch.challengeExpiry > 0, "No active challenge");
        require(block.timestamp < ch.challengeExpiry, "Challenge already expired");

        // states[0] must have same turnNum as the challenge state
        require(states[0].turnNum == _challengeStates[channelId].turnNum,
                "First state turnNum must match challenge");

        // Validate transition
        _validTransition(states[0], states[1]);

        // Verify signatures
        require(_verifySignature(states[0], sigs[0], ch.seller, ch.buyer), "Invalid sig on state0");
        require(_verifySignature(states[1], sigs[1], ch.seller, ch.buyer), "Invalid sig on state1");

        // Clear challenge
        ch.challengeExpiry = 0;
        ch.highestTurnNum = states[1].turnNum;
        delete _challengeStates[channelId];

        emit ChallengeResponded(channelId, states[1].turnNum);
    }

    /// @notice Register an ephemeral delegate key for a channel
    function registerDelegation(bytes32 channelId, address delegateKey, uint48 expiry) external {
        Channel storage ch = channels[channelId];
        require(msg.sender == ch.seller || msg.sender == ch.buyer, "Not a participant");
        require(expiry > block.timestamp, "Expiry must be in the future");

        delegations[channelId][delegateKey] = Delegation({expiry: expiry, active: true});
        delegateToMain[channelId][delegateKey] = msg.sender;

        emit DelegationRegistered(channelId, msg.sender, delegateKey);
    }

    /// @notice Atomic key rotation
    function rotateDelegation(bytes32 channelId, address oldKey, address newKey, uint48 newExpiry) external {
        Channel storage ch = channels[channelId];
        require(msg.sender == ch.seller || msg.sender == ch.buyer, "Not a participant");
        require(delegateToMain[channelId][oldKey] == msg.sender, "Old key not yours");
        require(newExpiry > block.timestamp, "Expiry must be in the future");

        // Revoke old
        delegations[channelId][oldKey].active = false;
        delete delegateToMain[channelId][oldKey];

        // Register new
        delegations[channelId][newKey] = Delegation({expiry: newExpiry, active: true});
        delegateToMain[channelId][newKey] = msg.sender;

        emit DelegationRevoked(channelId, oldKey);
        emit DelegationRegistered(channelId, msg.sender, newKey);
    }

    /// @notice Immediately revoke a delegate key
    function revokeDelegation(bytes32 channelId, address delegateKey) external {
        Channel storage ch = channels[channelId];
        require(msg.sender == ch.seller || msg.sender == ch.buyer, "Not a participant");
        require(delegateToMain[channelId][delegateKey] == msg.sender, "Not your delegate");

        delegations[channelId][delegateKey].active = false;
        delete delegateToMain[channelId][delegateKey];

        emit DelegationRevoked(channelId, delegateKey);
    }

    /// @notice Finalize a channel after challenge timeout
    function timeout(bytes32 channelId) external {
        Channel storage ch = channels[channelId];
        require(ch.challengeExpiry > 0, "No active challenge");
        require(block.timestamp >= ch.challengeExpiry, "Challenge not yet expired");
        require(!ch.finalized, "Channel already finalized");

        ch.finalized = true;
        ch.challengeExpiry = 0;
        // sellerBalance and buyerBalance already stored from forceMove
        delete _challengeStates[channelId];

        emit ChannelFinalized(channelId, ch.sellerBalance, ch.buyerBalance);
    }

    /// @notice Combined timeout + withdraw in one transaction.
    ///         Checks challenge expired, marks finalized, transfers caller's share.
    ///         Callable by either participant.
    function finalizeAndWithdraw(bytes32 channelId) external nonReentrant {
        Channel storage ch = channels[channelId];
        require(!ch.finalized, "Already finalized");
        require(ch.challengeExpiry > 0, "No challenge exists");
        require(block.timestamp >= ch.challengeExpiry, "Challenge still active");

        ch.finalized = true;
        ch.challengeExpiry = 0;
        delete _challengeStates[channelId];

        emit ChannelFinalized(channelId, ch.sellerBalance, ch.buyerBalance);

        // Transfer caller's share
        uint256 amount;
        if (msg.sender == ch.seller) {
            amount = ch.sellerBalance;
            ch.sellerBalance = 0;
        } else if (msg.sender == ch.buyer) {
            amount = ch.buyerBalance;
            ch.buyerBalance = 0;
        } else {
            revert("Not a participant");
        }

        _withdrawn[channelId][msg.sender] = true;

        if (amount > 0) {
            require(holdings[channelId] >= amount, "Insufficient holdings");
            holdings[channelId] -= amount;
            (bool success,) = msg.sender.call{value: amount}("");
            require(success, "Transfer failed");
        }

        emit FundsWithdrawn(channelId, msg.sender, amount);
    }

    // =========================================================
    // INTERNAL: VALID TRANSITION (PURE)
    // =========================================================

    function _validTransition(ChannelState calldata from, ChannelState calldata to) internal pure {
        require(to.channelId == from.channelId, "channelId mismatch");
        require(to.turnNum == from.turnNum + 1, "turnNum must increment by 1");
        require(to.totalChunks == from.totalChunks, "totalChunks immutable");
        require(to.pricePerChunk == from.pricePerChunk, "pricePerChunk immutable");
        require(to.datasetId == from.datasetId, "datasetId immutable");
        require(
            uint256(to.sellerBalance) + uint256(to.buyerBalance) == uint256(from.sellerBalance) + uint256(from.buyerBalance),
            "Funds not conserved"
        );

        if (from.stateType == SETUP) {
            _validSetupTransition(from, to);
        } else if (from.stateType == GAME) {
            _validGameTransition(from, to);
        } else if (from.stateType == CONCLUDE) {
            require(to.stateType == CONCLUDE, "CONCLUDE can only go to CONCLUDE");
            require(to.sellerBalance == from.sellerBalance && to.buyerBalance == from.buyerBalance,
                    "CONCLUDE: balances must be preserved");
        } else {
            revert("Unknown state type");
        }
    }

    function _validSetupTransition(ChannelState calldata from, ChannelState calldata to) internal pure {
        // Can always transition to CONCLUDE (abort)
        if (to.stateType == CONCLUDE) {
            require(to.sellerBalance == from.sellerBalance && to.buyerBalance == from.buyerBalance,
                    "SETUP->CONCLUDE: balances must be preserved");
            return;
        }

        // Must stay SETUP unless it's turnNum 3 -> GAME
        if (to.turnNum <= 3) {
            require(to.stateType == SETUP, "Must stay SETUP for turnNum 0-3");
            require(to.sellerBalance == from.sellerBalance && to.buyerBalance == from.buyerBalance,
                    "SETUP: balances must be preserved");
        } else {
            // turnNum 4 = first GAME state, from turnNum 3 (last SETUP)
            require(from.turnNum == 3, "Can only transition to GAME from turnNum 3");
            require(to.stateType == GAME, "From turnNum 3 must go to GAME or CONCLUDE");
        }
    }

    function _validGameTransition(ChannelState calldata from, ChannelState calldata to) internal pure {
        // Can always transition to CONCLUDE
        if (to.stateType == CONCLUDE) {
            require(to.sellerBalance == from.sellerBalance && to.buyerBalance == from.buyerBalance,
                    "GAME->CONCLUDE: balances must be preserved");
            return;
        }

        require(to.stateType == GAME, "GAME must stay GAME or go to CONCLUDE");

        // Even turnNum on `to` state => seller's move (to.turnNum is even)
        // But we check based on `from` state's turnNum since from is the state being transitioned FROM
        // Actually, the mover of `to` state is determined by to.turnNum:
        //   to.turnNum even => seller delivers chunk
        //   to.turnNum odd  => buyer ACKs
        if (to.turnNum % 2 == 0) {
            // Seller's turn: deliver chunk
            require(to.chunkIndex == from.chunkIndex + 1, "Seller: chunkIndex must increment");
            require(to.chunkHash != bytes32(0), "Seller: chunkHash must be non-zero");
            require(to.sellerBalance == from.sellerBalance + from.pricePerChunk, "Seller: must receive pricePerChunk");
        } else {
            // Buyer's turn: ACK
            require(to.chunkIndex == from.chunkIndex, "Buyer ACK: chunkIndex must not change");
            require(to.sellerBalance == from.sellerBalance && to.buyerBalance == from.buyerBalance,
                    "Buyer ACK: balances must not change");
            require(to.chunkHash == from.chunkHash, "Buyer ACK: chunkHash must not change");
        }
    }

    // =========================================================
    // INTERNAL: SIGNATURE VERIFICATION (NOT PURE — reads storage)
    // =========================================================

    /// @dev Verify that sig on state was made by the expected mover or their delegate
    function _verifySignature(
        ChannelState calldata state,
        bytes calldata sig,
        address seller,
        address buyer
    ) internal view returns (bool) {
        address expectedMover = _getMover(state.turnNum, seller, buyer);
        address signer = _recoverEIP712(state, sig);

        if (signer == expectedMover) return true;

        // Check delegation
        return _isDelegateOf(state.channelId, signer, expectedMover);
    }

    /// @dev Check if signer is an active delegate of mainWallet for this channel
    function _isDelegateOf(bytes32 channelId, address signer, address mainWallet) internal view returns (bool) {
        if (delegateToMain[channelId][signer] != mainWallet) return false;
        Delegation storage del = delegations[channelId][signer];
        return del.active && del.expiry > block.timestamp;
    }

    /// @dev Uniform mover rule: even=seller, odd=buyer for ALL state types
    function _getMover(uint48 turnNum, address seller, address buyer) internal pure returns (address) {
        return turnNum % 2 == 0 ? seller : buyer;
    }

    /// @dev EIP-712 recovery
    function _recoverEIP712(ChannelState calldata state, bytes calldata sig) internal view returns (address) {
        bytes32 structHash = keccak256(abi.encode(
            CHANNEL_STATE_TYPEHASH,
            state.channelId,
            state.stateType,
            state.turnNum,
            state.sellerBalance,
            state.buyerBalance,
            state.chunkHash,
            state.chunkIndex,
            state.totalChunks,
            state.pricePerChunk,
            state.datasetId
        ));
        bytes32 digest = _hashTypedDataV4(structHash);
        return ECDSA.recover(digest, sig);
    }

    /// @dev Hash a ChannelState for comparison
    function _hashChannelState(ChannelState memory state) internal pure returns (bytes32) {
        return keccak256(abi.encode(
            state.channelId, state.stateType, state.turnNum,
            state.sellerBalance, state.buyerBalance, state.chunkHash,
            state.chunkIndex, state.totalChunks, state.pricePerChunk, state.datasetId
        ));
    }

}
