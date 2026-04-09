// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../contracts/DataTransferAdjudicator.sol";

contract DataTransferAdjudicatorTest is Test {
    DataTransferAdjudicator public adj;

    uint256 internal sellerPk;
    uint256 internal buyerPk;
    address internal seller;
    address internal buyer;

    bytes32 internal channelId;
    bytes32 internal datasetId;
    uint32 internal totalChunks;
    uint128 internal pricePerChunk;
    uint32 internal challengeDuration;

    // EIP-712 constants (must match contract)
    bytes32 internal constant CHANNEL_STATE_TYPEHASH = keccak256(
        "ChannelState(bytes32 channelId,uint8 stateType,uint48 turnNum,uint128 sellerBalance,uint128 buyerBalance,bytes32 chunkHash,uint32 chunkIndex,uint32 totalChunks,uint128 pricePerChunk,bytes32 datasetId)"
    );

    bytes32 internal DOMAIN_SEPARATOR;

    function setUp() public {
        adj = new DataTransferAdjudicator();

        (seller, sellerPk) = makeAddrAndKey("seller");
        (buyer, buyerPk)   = makeAddrAndKey("buyer");

        datasetId      = keccak256("dataset-1");
        totalChunks    = 10;
        pricePerChunk  = 0.1 ether;
        challengeDuration = 3600; // 1 hour

        channelId = adj.computeChannelId(seller, buyer, 0);

        // Compute domain separator to match the contract
        DOMAIN_SEPARATOR = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Redatium"),
            keccak256("1"),
            block.chainid,
            address(adj)
        ));
    }

    // =========================================================
    // HELPER FUNCTIONS
    // =========================================================

    function _signState(DataTransferAdjudicator.ChannelState memory state, uint256 privateKey)
        internal view returns (bytes memory)
    {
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
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(privateKey, digest);
        return abi.encodePacked(r, s, v);
    }

    function _signCertificate(bytes32 _channelId, uint48 turnNum, uint256 privateKey)
        internal view returns (bytes memory)
    {
        bytes32 certHash = keccak256(abi.encodePacked("forceMove", _channelId, turnNum));
        bytes32 certStructHash = keccak256(abi.encode(
            keccak256("ForceMoveCertificate(bytes32 certHash)"),
            certHash
        ));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, certStructHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(privateKey, digest);
        return abi.encodePacked(r, s, v);
    }

    function _makeSetupStates()
        internal view returns (
            DataTransferAdjudicator.ChannelState[4] memory states,
            bytes[4] memory sigs
        )
    {
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        for (uint48 i = 0; i < 4; i++) {
            states[i] = DataTransferAdjudicator.ChannelState({
                channelId: channelId,
                stateType: 0, // SETUP
                turnNum: i,
                sellerBalance: 0,
                buyerBalance: totalCost,
                chunkHash: bytes32(0),
                chunkIndex: 0,
                totalChunks: totalChunks,
                pricePerChunk: pricePerChunk,
                datasetId: datasetId
            });
        }

        // even = seller, odd = buyer
        sigs[0] = _signState(states[0], sellerPk);
        sigs[1] = _signState(states[1], buyerPk);
        sigs[2] = _signState(states[2], sellerPk);
        sigs[3] = _signState(states[3], buyerPk);
    }

    function _makeGameState(
        uint48 turnNum,
        uint32 chunkIdx,
        uint128 sellerBal,
        uint128 buyerBal,
        bytes32 _chunkHash
    ) internal view returns (DataTransferAdjudicator.ChannelState memory) {
        return DataTransferAdjudicator.ChannelState({
            channelId: channelId,
            stateType: 1, // GAME
            turnNum: turnNum,
            sellerBalance: sellerBal,
            buyerBalance: buyerBal,
            chunkHash: _chunkHash,
            chunkIndex: chunkIdx,
            totalChunks: totalChunks,
            pricePerChunk: pricePerChunk,
            datasetId: datasetId
        });
    }

    function _makeConcludeStates(uint48 startTurnNum, uint128 sellerBal, uint128 buyerBal)
        internal view returns (
            DataTransferAdjudicator.ChannelState[2] memory states,
            bytes[2] memory sigs
        )
    {
        states[0] = DataTransferAdjudicator.ChannelState({
            channelId: channelId,
            stateType: 2, // CONCLUDE
            turnNum: startTurnNum,
            sellerBalance: sellerBal,
            buyerBalance: buyerBal,
            chunkHash: bytes32(0),
            chunkIndex: 0,
            totalChunks: totalChunks,
            pricePerChunk: pricePerChunk,
            datasetId: datasetId
        });
        states[1] = DataTransferAdjudicator.ChannelState({
            channelId: channelId,
            stateType: 2, // CONCLUDE
            turnNum: startTurnNum + 1,
            sellerBalance: sellerBal,
            buyerBalance: buyerBal,
            chunkHash: bytes32(0),
            chunkIndex: 0,
            totalChunks: totalChunks,
            pricePerChunk: pricePerChunk,
            datasetId: datasetId
        });

        // even = seller, odd = buyer
        uint256 pk0 = (startTurnNum % 2 == 0) ? sellerPk : buyerPk;
        uint256 pk1 = ((startTurnNum + 1) % 2 == 0) ? sellerPk : buyerPk;
        sigs[0] = _signState(states[0], pk0);
        sigs[1] = _signState(states[1], pk1);
    }

    /// @dev Helper: deposit and return the channel, going through SETUP states 0-1
    function _depositChannel() internal returns (uint128 totalCost) {
        totalCost = uint128(totalChunks) * pricePerChunk;

        (DataTransferAdjudicator.ChannelState[4] memory states, bytes[4] memory sigs) = _makeSetupStates();

        vm.deal(buyer, totalCost);
        vm.prank(buyer);
        adj.deposit{value: totalCost}(states[0], sigs[0], states[1], sigs[1], challengeDuration, address(0), address(0), 0);
    }

    // =========================================================
    // HAPPY PATH TESTS
    // =========================================================

    function test_deposit_creates_channel() public {
        uint128 totalCost = _depositChannel();

        (address s, address b, uint48 ce, uint48 htn, uint128 sb, uint128 bb, uint32 cd, bool fin) = adj.channels(channelId);
        assertEq(s, seller);
        assertEq(b, buyer);
        assertEq(ce, 0);
        assertEq(htn, 1);
        assertEq(sb, 0);
        assertEq(bb, 0);
        assertEq(cd, challengeDuration);
        assertFalse(fin);
        assertEq(adj.holdings(channelId), totalCost);
    }

    function test_full_transfer_10_chunks_conclude_withdraw() public {
        uint128 totalCost = _depositChannel();

        // Simulate 10 chunks: GAME starts at turnNum 4
        // We need SETUP states 2,3 to be signed off-chain, then GAME states
        // But for conclude, we just need 2 CONCLUDE states signed by both

        // After all 10 chunks: sellerBalance = 10 * pricePerChunk, buyerBalance = 0
        uint128 finalSellerBal = totalCost;
        uint128 finalBuyerBal = 0;

        // The last GAME state would be at turnNum 4 + 2*10 - 1 = 23 (buyer ACK of chunk 10)
        // Conclude starts at turnNum 24
        (DataTransferAdjudicator.ChannelState[2] memory cStates, bytes[2] memory cSigs) =
            _makeConcludeStates(24, finalSellerBal, finalBuyerBal);

        adj.conclude(cStates[0], cSigs[0], cStates[1], cSigs[1]);

        (, , , , , , , bool fin) = adj.channels(channelId);
        assertTrue(fin);

        // Withdraw seller
        vm.prank(seller);
        adj.withdraw(channelId);

        // Withdraw buyer (0 balance, but should succeed)
        vm.prank(buyer);
        adj.withdraw(channelId);
    }

    function test_conclude_releases_correct_balances() public {
        uint128 totalCost = _depositChannel();

        // Conclude after 5 chunks: seller gets 5 * pricePerChunk
        uint128 sellerBal = 5 * pricePerChunk;
        uint128 buyerBal = totalCost - sellerBal;

        (DataTransferAdjudicator.ChannelState[2] memory cStates, bytes[2] memory cSigs) =
            _makeConcludeStates(14, sellerBal, buyerBal); // turnNum 14 = after 5 chunks of GAME

        adj.conclude(cStates[0], cSigs[0], cStates[1], cSigs[1]);

        // Check stored balances
        (, , , , uint128 sb, uint128 bb, , bool fin) = adj.channels(channelId);
        assertTrue(fin);
        assertEq(sb, sellerBal);
        assertEq(bb, buyerBal);

        // Withdraw and check ETH transfers
        uint256 sellerBalBefore = seller.balance;
        vm.prank(seller);
        adj.withdraw(channelId);
        assertEq(seller.balance - sellerBalBefore, sellerBal);

        uint256 buyerBalBefore = buyer.balance;
        vm.prank(buyer);
        adj.withdraw(channelId);
        assertEq(buyer.balance - buyerBalBefore, buyerBal);
    }

    // =========================================================
    // DISPUTE TESTS
    // =========================================================

    function test_forceMove_seller_stops_at_chunk_5() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Seller delivered chunk 5, buyer ACKed. Last state: buyer ACK at turnNum 13
        // Now seller stops. Buyer force-moves with states [12, 13].
        // turnNum 12 = seller delivers chunk 5, turnNum 13 = buyer ACK
        uint128 sellerBal5 = 5 * pricePerChunk;
        uint128 buyerBal5 = totalCost - sellerBal5;
        bytes32 chunkHash5 = keccak256("chunk-5");

        DataTransferAdjudicator.ChannelState memory s12 = _makeGameState(12, 5, sellerBal5, buyerBal5, chunkHash5);
        DataTransferAdjudicator.ChannelState memory s13 = _makeGameState(13, 5, sellerBal5, buyerBal5, chunkHash5);

        bytes memory sig12 = _signState(s12, sellerPk); // even=seller
        bytes memory sig13 = _signState(s13, buyerPk);  // odd=buyer

        DataTransferAdjudicator.ChannelState[2] memory states = [s12, s13];
        bytes[2] memory sigs = [sig12, sig13];
        bytes memory cert = _signCertificate(channelId, 13, buyerPk);

        vm.prank(buyer);
        adj.forceMove(states, sigs, cert);

        (, , uint48 ce, uint48 htn, , , , ) = adj.channels(channelId);
        assertGt(ce, 0);
        assertEq(htn, 13);
    }

    function test_forceMove_buyer_stops_acknowledging() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Seller delivered chunk 3. Buyer didn't ACK. Seller force-moves with states at turnNum [10, 11].
        // Actually: chunk 3 deliver at turnNum 10 (even=seller), buyer should ACK at 11
        // Seller has states [9, 10]: 9=buyer ACK of chunk 2, 10=seller deliver chunk 3
        uint128 sellerBal2 = 2 * pricePerChunk;
        uint128 buyerBal2 = totalCost - sellerBal2;
        bytes32 chunkHash2 = keccak256("chunk-2");

        uint128 sellerBal3 = 3 * pricePerChunk;
        uint128 buyerBal3 = totalCost - sellerBal3;
        bytes32 chunkHash3 = keccak256("chunk-3");

        DataTransferAdjudicator.ChannelState memory s9 = _makeGameState(9, 2, sellerBal2, buyerBal2, chunkHash2);
        DataTransferAdjudicator.ChannelState memory s10 = _makeGameState(10, 3, sellerBal3, buyerBal3, chunkHash3);

        bytes memory sig9 = _signState(s9, buyerPk);   // odd=buyer
        bytes memory sig10 = _signState(s10, sellerPk); // even=seller

        DataTransferAdjudicator.ChannelState[2] memory states = [s9, s10];
        bytes[2] memory sigs = [sig9, sig10];
        bytes memory cert = _signCertificate(channelId, 10, sellerPk);

        vm.prank(seller);
        adj.forceMove(states, sigs, cert);

        (, , uint48 ce, uint48 htn, , , , ) = adj.channels(channelId);
        assertGt(ce, 0);
        assertEq(htn, 10);
    }

    function test_respondWithMove_cancels_challenge() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Force move at turnNum [4, 5]: seller delivers chunk 1, buyer ACK
        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);

        bytes memory cert = _signCertificate(channelId, 5, buyerPk);
        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);

        // Seller responds with state 6 (deliver chunk 2)
        uint128 sellerBal2 = 2 * pricePerChunk;
        uint128 buyerBal2 = totalCost - sellerBal2;
        bytes32 chunkHash2 = keccak256("chunk-2");

        DataTransferAdjudicator.ChannelState memory s6 = _makeGameState(6, 2, sellerBal2, buyerBal2, chunkHash2);
        bytes memory sig6 = _signState(s6, sellerPk);

        adj.respondWithMove(s5, s6, sig6);

        (, , uint48 ce, uint48 htn, , , , ) = adj.channels(channelId);
        assertEq(ce, 0); // challenge cleared
        assertEq(htn, 6);
    }

    function test_refute_with_later_state_cancels_challenge() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Force move with states [4, 5]
        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);

        // Buyer force-moves (buyer is the challenger, signed state at turnNum 5)
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);
        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);

        // The challenger is the mover of the challenge state (turnNum 5, odd = buyer)
        // Refute: show that the buyer signed a state at turnNum 7 (buyer ACK)
        uint128 sellerBal2 = 2 * pricePerChunk;
        uint128 buyerBal2 = totalCost - sellerBal2;
        bytes32 chunkHash2 = keccak256("chunk-2");

        DataTransferAdjudicator.ChannelState memory s7 = _makeGameState(7, 2, sellerBal2, buyerBal2, chunkHash2);
        bytes memory sig7 = _signState(s7, buyerPk); // odd=buyer

        adj.refute(s7, sig7);

        (, , uint48 ce, uint48 htn, , , , ) = adj.channels(channelId);
        assertEq(ce, 0);
        assertEq(htn, 7);
    }

    function test_challenge_timeout_finalizes_channel() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);

        // Warp past challenge duration
        vm.warp(block.timestamp + challengeDuration + 1);

        adj.timeout(channelId);

        (, , , , uint128 sb, uint128 bb, , bool fin) = adj.channels(channelId);
        assertTrue(fin);
        assertEq(sb, sellerBal1);
        assertEq(bb, buyerBal1);
    }

    function test_withdraw_after_timeout() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);

        vm.warp(block.timestamp + challengeDuration + 1);
        adj.timeout(channelId);

        // Withdraw
        uint256 sellerBefore = seller.balance;
        vm.prank(seller);
        adj.withdraw(channelId);
        assertEq(seller.balance - sellerBefore, sellerBal1);

        uint256 buyerBefore = buyer.balance;
        vm.prank(buyer);
        adj.withdraw(channelId);
        assertEq(buyer.balance - buyerBefore, buyerBal1);
    }

    // =========================================================
    // ANTI-GRIEFING TESTS
    // =========================================================

    function test_forceMove_rejected_below_highestTurnNum() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // First forceMove at [4, 5]
        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);

        // Respond to clear the challenge
        uint128 sellerBal2 = 2 * pricePerChunk;
        uint128 buyerBal2 = totalCost - sellerBal2;
        bytes32 chunkHash2 = keccak256("chunk-2");
        DataTransferAdjudicator.ChannelState memory s6 = _makeGameState(6, 2, sellerBal2, buyerBal2, chunkHash2);
        bytes memory sig6 = _signState(s6, sellerPk);
        adj.respondWithMove(s5, s6, sig6);

        // Try to forceMove again with turnNum 5 (which is now <= highestTurnNum of 6)
        bytes memory cert2 = _signCertificate(channelId, 5, buyerPk);
        vm.expectRevert("turnNum must exceed highestTurnNum");
        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert2);
    }

    function test_forceMove_requires_valid_certificate() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);

        // Certificate signed by a random third party
        (address rando, uint256 randoPk) = makeAddrAndKey("rando");
        bytes memory badCert = _signCertificate(channelId, 5, randoPk);

        vm.expectRevert("Invalid certificate signer");
        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], badCert);
    }

    function test_forceMove_without_certificate_reverts() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);

        // Empty certificate
        vm.expectRevert();
        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], "");
    }

    // =========================================================
    // DELEGATION TESTS
    // =========================================================

    function test_registerDelegation_allows_ephemeral_signing() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Register ephemeral key for seller
        (address ephemeral, uint256 ephemeralPk) = makeAddrAndKey("ephemeral-seller");
        uint48 expiry = uint48(block.timestamp + 1 days);

        vm.prank(seller);
        adj.registerDelegation(channelId, ephemeral, expiry);

        // Now use ephemeral key to sign a conclude state
        uint128 sellerBal = 5 * pricePerChunk;
        uint128 buyerBal = totalCost - sellerBal;

        // Conclude with ephemeral key for seller's state (even turnNum)
        DataTransferAdjudicator.ChannelState memory c0 = DataTransferAdjudicator.ChannelState({
            channelId: channelId,
            stateType: 2,
            turnNum: 14,
            sellerBalance: sellerBal,
            buyerBalance: buyerBal,
            chunkHash: bytes32(0),
            chunkIndex: 0,
            totalChunks: totalChunks,
            pricePerChunk: pricePerChunk,
            datasetId: datasetId
        });
        DataTransferAdjudicator.ChannelState memory c1 = DataTransferAdjudicator.ChannelState({
            channelId: channelId,
            stateType: 2,
            turnNum: 15,
            sellerBalance: sellerBal,
            buyerBalance: buyerBal,
            chunkHash: bytes32(0),
            chunkIndex: 0,
            totalChunks: totalChunks,
            pricePerChunk: pricePerChunk,
            datasetId: datasetId
        });

        bytes memory sigC0 = _signState(c0, ephemeralPk); // ephemeral signs for seller (even)
        bytes memory sigC1 = _signState(c1, buyerPk);     // buyer signs (odd)

        adj.conclude(c0, sigC0, c1, sigC1);

        (, , , , , , , bool fin) = adj.channels(channelId);
        assertTrue(fin);
    }

    function test_rotateDelegation_atomically_swaps_keys() public {
        _depositChannel();

        (address oldKey, ) = makeAddrAndKey("old-delegate");
        (address newKey, uint256 newKeyPk) = makeAddrAndKey("new-delegate");
        uint48 expiry = uint48(block.timestamp + 1 days);

        vm.prank(seller);
        adj.registerDelegation(channelId, oldKey, expiry);

        uint48 newExpiry = uint48(block.timestamp + 2 days);
        vm.prank(seller);
        adj.rotateDelegation(channelId, oldKey, newKey, newExpiry);

        // Old key should be inactive
        (uint48 oldExp, bool oldActive) = adj.delegations(channelId, oldKey);
        assertFalse(oldActive);

        // New key should be active
        (uint48 newExp, bool newActive) = adj.delegations(channelId, newKey);
        assertTrue(newActive);
        assertEq(newExp, newExpiry);
        assertEq(adj.delegateToMain(channelId, newKey), seller);
    }

    function test_revokeDelegation_invalidates_key() public {
        _depositChannel();

        (address delegateKey, ) = makeAddrAndKey("delegate");
        uint48 expiry = uint48(block.timestamp + 1 days);

        vm.prank(seller);
        adj.registerDelegation(channelId, delegateKey, expiry);

        vm.prank(seller);
        adj.revokeDelegation(channelId, delegateKey);

        (uint48 exp, bool active) = adj.delegations(channelId, delegateKey);
        assertFalse(active);
        assertEq(adj.delegateToMain(channelId, delegateKey), address(0));
    }

    function test_expired_delegation_rejected() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        (address ephemeral, uint256 ephemeralPk) = makeAddrAndKey("ephemeral-expired");
        uint48 expiry = uint48(block.timestamp + 100);

        vm.prank(seller);
        adj.registerDelegation(channelId, ephemeral, expiry);

        // Warp past expiry
        vm.warp(block.timestamp + 200);

        // Try to use expired delegation
        uint128 sellerBal = 5 * pricePerChunk;
        uint128 buyerBal = totalCost - sellerBal;

        DataTransferAdjudicator.ChannelState memory c0 = DataTransferAdjudicator.ChannelState({
            channelId: channelId,
            stateType: 2,
            turnNum: 14,
            sellerBalance: sellerBal,
            buyerBalance: buyerBal,
            chunkHash: bytes32(0),
            chunkIndex: 0,
            totalChunks: totalChunks,
            pricePerChunk: pricePerChunk,
            datasetId: datasetId
        });
        DataTransferAdjudicator.ChannelState memory c1 = DataTransferAdjudicator.ChannelState({
            channelId: channelId,
            stateType: 2,
            turnNum: 15,
            sellerBalance: sellerBal,
            buyerBalance: buyerBal,
            chunkHash: bytes32(0),
            chunkIndex: 0,
            totalChunks: totalChunks,
            pricePerChunk: pricePerChunk,
            datasetId: datasetId
        });

        bytes memory sigC0 = _signState(c0, ephemeralPk);
        bytes memory sigC1 = _signState(c1, buyerPk);

        vm.expectRevert("Invalid sig on state0");
        adj.conclude(c0, sigC0, c1, sigC1);
    }

    // =========================================================
    // EDGE CASE TESTS
    // =========================================================

    function test_conclude_during_setup_returns_deposit() public {
        uint128 totalCost = _depositChannel();

        // Conclude during setup (abort): both CONCLUDE states at turnNum 2,3
        // turnNum 2 = even = seller, turnNum 3 = odd = buyer
        (DataTransferAdjudicator.ChannelState[2] memory cStates, bytes[2] memory cSigs) =
            _makeConcludeStates(2, 0, totalCost); // all funds back to buyer

        adj.conclude(cStates[0], cSigs[0], cStates[1], cSigs[1]);

        (, , , , uint128 sb, uint128 bb, , bool fin) = adj.channels(channelId);
        assertTrue(fin);
        assertEq(sb, 0);
        assertEq(bb, totalCost);

        // Buyer withdraws everything
        uint256 buyerBefore = buyer.balance;
        vm.prank(buyer);
        adj.withdraw(channelId);
        assertEq(buyer.balance - buyerBefore, totalCost);
    }

    function test_double_withdraw_reverts() public {
        uint128 totalCost = _depositChannel();

        (DataTransferAdjudicator.ChannelState[2] memory cStates, bytes[2] memory cSigs) =
            _makeConcludeStates(24, totalCost, 0);

        adj.conclude(cStates[0], cSigs[0], cStates[1], cSigs[1]);

        vm.prank(seller);
        adj.withdraw(channelId);

        vm.expectRevert("Already withdrawn");
        vm.prank(seller);
        adj.withdraw(channelId);
    }

    function test_forceMove_on_finalized_channel_reverts() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Conclude first
        (DataTransferAdjudicator.ChannelState[2] memory cStates, bytes[2] memory cSigs) =
            _makeConcludeStates(24, totalCost, 0);
        adj.conclude(cStates[0], cSigs[0], cStates[1], cSigs[1]);

        // Try to forceMove
        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);

        vm.expectRevert("Channel already finalized");
        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);
    }

    function test_invalid_transition_in_forceMove_reverts() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Create states where turnNum doesn't increment by 1
        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, pricePerChunk, totalCost - pricePerChunk, keccak256("chunk-1"));
        DataTransferAdjudicator.ChannelState memory s6 = _makeGameState(6, 2, 2 * pricePerChunk, totalCost - 2 * pricePerChunk, keccak256("chunk-2"));

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig6 = _signState(s6, sellerPk);
        bytes memory cert = _signCertificate(channelId, 6, buyerPk);

        vm.expectRevert("turnNum must increment by 1");
        vm.prank(buyer);
        adj.forceMove([s4, s6], [sig4, sig6], cert);
    }

    // =========================================================
    // EIP-712 CROSS-VERIFICATION TEST VECTOR
    // =========================================================

    function test_eip712_hash_vector() public {
        // Deploy a fresh adjudicator for deterministic address
        DataTransferAdjudicator vectorAdj = new DataTransferAdjudicator();

        address vectorSeller = 0x1234123412341234123412341234123412341234;
        address vectorBuyer  = 0x5678567856785678567856785678567856785678;

        bytes32 vectorChannelId = vectorAdj.computeChannelId(vectorSeller, vectorBuyer, 1);
        bytes32 vectorDatasetId = keccak256("dataset-1");
        bytes32 vectorChunkHash = keccak256("test chunk");

        DataTransferAdjudicator.ChannelState memory vectorState = DataTransferAdjudicator.ChannelState({
            channelId:     vectorChannelId,
            stateType:     1,                    // GAME
            turnNum:       42,
            sellerBalance: 500000000000000000,   // 0.5 ETH
            buyerBalance:  500000000000000000,   // 0.5 ETH
            chunkHash:     vectorChunkHash,
            chunkIndex:    5,
            totalChunks:   10,
            pricePerChunk: 100000000000000000,   // 0.1 ETH
            datasetId:     vectorDatasetId
        });

        // Compute domain separator for the vector adjudicator
        bytes32 vectorDomainSep = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Redatium"),
            keccak256("1"),
            block.chainid,
            address(vectorAdj)
        ));

        bytes32 structHash = keccak256(abi.encode(
            CHANNEL_STATE_TYPEHASH,
            vectorState.channelId,
            vectorState.stateType,
            vectorState.turnNum,
            vectorState.sellerBalance,
            vectorState.buyerBalance,
            vectorState.chunkHash,
            vectorState.chunkIndex,
            vectorState.totalChunks,
            vectorState.pricePerChunk,
            vectorState.datasetId
        ));

        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", vectorDomainSep, structHash));

        emit log_named_bytes32("channelId", vectorChannelId);
        emit log_named_bytes32("chunkHash", vectorChunkHash);
        emit log_named_bytes32("datasetId", vectorDatasetId);
        emit log_named_address("vectorAdj", address(vectorAdj));
        emit log_named_uint("chainId", block.chainid);
        emit log_named_bytes32("domainSeparator", vectorDomainSep);
        emit log_named_bytes32("structHash", structHash);
        emit log_named_bytes32("EIP712_HASH", digest);
    }

    // =========================================================
    // FINALIZE AND WITHDRAW TESTS
    // =========================================================

    function test_finalizeAndWithdraw_after_expiry() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Set up a challenge
        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);

        // Warp past expiry
        vm.warp(block.timestamp + challengeDuration + 1);

        uint256 buyerBefore = buyer.balance;
        vm.prank(buyer);
        adj.finalizeAndWithdraw(channelId);

        (, , , , , , , bool fin) = adj.channels(channelId);
        assertTrue(fin);
        assertEq(buyer.balance - buyerBefore, buyerBal1);
    }

    function test_finalizeAndWithdraw_before_expiry_reverts() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);

        // Don't warp — challenge still active
        vm.expectRevert("Challenge still active");
        vm.prank(buyer);
        adj.finalizeAndWithdraw(channelId);
    }

    function test_finalizeAndWithdraw_not_participant_reverts() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);

        vm.warp(block.timestamp + challengeDuration + 1);

        (address rando, ) = makeAddrAndKey("rando");
        vm.expectRevert("Not a participant");
        vm.prank(rando);
        adj.finalizeAndWithdraw(channelId);
    }

    function test_finalizeAndWithdraw_already_finalized_reverts() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        uint128 sellerBal1 = pricePerChunk;
        uint128 buyerBal1 = totalCost - sellerBal1;
        bytes32 chunkHash1 = keccak256("chunk-1");

        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, sellerBal1, buyerBal1, chunkHash1);
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, sellerBal1, buyerBal1, chunkHash1);

        bytes memory sig4 = _signState(s4, sellerPk);
        bytes memory sig5 = _signState(s5, buyerPk);
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4, sig5], cert);

        vm.warp(block.timestamp + challengeDuration + 1);

        // Finalize via timeout first
        adj.timeout(channelId);

        // Now try finalizeAndWithdraw — should revert
        vm.expectRevert("Already finalized");
        vm.prank(buyer);
        adj.finalizeAndWithdraw(channelId);
    }

    function test_finalizeAndWithdraw_seller_gets_correct_amount() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Seller delivered 7 chunks
        uint128 sellerBal = 7 * pricePerChunk;
        uint128 buyerBal = totalCost - sellerBal;
        bytes32 chunkHash7 = keccak256("chunk-7");

        DataTransferAdjudicator.ChannelState memory s18 = _makeGameState(18, 7, sellerBal, buyerBal, chunkHash7);
        DataTransferAdjudicator.ChannelState memory s19 = _makeGameState(19, 7, sellerBal, buyerBal, chunkHash7);

        bytes memory sig18 = _signState(s18, sellerPk);
        bytes memory sig19 = _signState(s19, buyerPk);
        bytes memory cert = _signCertificate(channelId, 19, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s18, s19], [sig18, sig19], cert);

        vm.warp(block.timestamp + challengeDuration + 1);

        uint256 sellerBefore = seller.balance;
        vm.prank(seller);
        adj.finalizeAndWithdraw(channelId);

        assertEq(seller.balance - sellerBefore, sellerBal);
    }

    function test_finalizeAndWithdraw_buyer_gets_correct_amount() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Seller delivered 3 chunks
        uint128 sellerBal = 3 * pricePerChunk;
        uint128 buyerBal = totalCost - sellerBal;
        bytes32 chunkHash3 = keccak256("chunk-3");

        DataTransferAdjudicator.ChannelState memory s10 = _makeGameState(10, 3, sellerBal, buyerBal, chunkHash3);
        DataTransferAdjudicator.ChannelState memory s11 = _makeGameState(11, 3, sellerBal, buyerBal, chunkHash3);

        bytes memory sig10 = _signState(s10, sellerPk);
        bytes memory sig11 = _signState(s11, buyerPk);
        bytes memory cert = _signCertificate(channelId, 11, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s10, s11], [sig10, sig11], cert);

        vm.warp(block.timestamp + challengeDuration + 1);

        uint256 buyerBefore = buyer.balance;
        vm.prank(buyer);
        adj.finalizeAndWithdraw(channelId);

        assertEq(buyer.balance - buyerBefore, buyerBal);
    }

    function test_finalizeAndWithdraw_then_other_party_withdraws_remaining() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // Seller delivered 5 chunks
        uint128 sellerBal = 5 * pricePerChunk;
        uint128 buyerBal = totalCost - sellerBal;
        bytes32 chunkHash5 = keccak256("chunk-5");

        DataTransferAdjudicator.ChannelState memory s14 = _makeGameState(14, 5, sellerBal, buyerBal, chunkHash5);
        DataTransferAdjudicator.ChannelState memory s15 = _makeGameState(15, 5, sellerBal, buyerBal, chunkHash5);

        bytes memory sig14 = _signState(s14, sellerPk);
        bytes memory sig15 = _signState(s15, buyerPk);
        bytes memory cert = _signCertificate(channelId, 15, buyerPk);

        vm.prank(buyer);
        adj.forceMove([s14, s15], [sig14, sig15], cert);

        vm.warp(block.timestamp + challengeDuration + 1);

        // Buyer finalizes and withdraws
        uint256 buyerBefore = buyer.balance;
        vm.prank(buyer);
        adj.finalizeAndWithdraw(channelId);
        assertEq(buyer.balance - buyerBefore, buyerBal);

        // Seller withdraws remaining via regular withdraw()
        uint256 sellerBefore = seller.balance;
        vm.prank(seller);
        adj.withdraw(channelId);
        assertEq(seller.balance - sellerBefore, sellerBal);
    }

    // =========================================================
    // DEPOSIT WITH DELEGATION TESTS
    // =========================================================

    function test_deposit_with_delegation() public {
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;
        uint48 delegateExpiry = uint48(block.timestamp + 1 days);

        (DataTransferAdjudicator.ChannelState[4] memory states, bytes[4] memory sigs) = _makeSetupStates();

        vm.deal(buyer, totalCost);
        vm.prank(buyer);
        adj.deposit{value: totalCost}(states[0], sigs[0], states[1], sigs[1], challengeDuration, vm.addr(0xA1), vm.addr(0xA2), delegateExpiry);

        // Assert channel created correctly
        {
            (address s, address b, , uint48 htn, , , uint32 cd, bool fin) = adj.channels(channelId);
            assertEq(s, seller);
            assertEq(b, buyer);
            assertEq(htn, 1);
            assertEq(cd, challengeDuration);
            assertFalse(fin);
        }
        assertEq(adj.holdings(channelId), totalCost);

        // Assert seller delegation registered
        {
            (uint48 sExp, bool sActive) = adj.delegations(channelId, vm.addr(0xA1));
            assertTrue(sActive);
            assertEq(sExp, delegateExpiry);
            assertEq(adj.delegateToMain(channelId, vm.addr(0xA1)), seller);
        }

        // Assert buyer delegation registered
        {
            (uint48 bExp, bool bActive) = adj.delegations(channelId, vm.addr(0xA2));
            assertTrue(bActive);
            assertEq(bExp, delegateExpiry);
            assertEq(adj.delegateToMain(channelId, vm.addr(0xA2)), buyer);
        }
    }

    function test_conclude_with_delegate_signatures() public {
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        uint256 sellerDelegatePk = 0xA1;
        uint256 buyerDelegatePk = 0xA2;
        address sellerDelegate = vm.addr(sellerDelegatePk);
        address buyerDelegate = vm.addr(buyerDelegatePk);
        uint48 delegateExpiry = uint48(block.timestamp + 1 days);

        (DataTransferAdjudicator.ChannelState[4] memory states, bytes[4] memory sigs) = _makeSetupStates();

        vm.deal(buyer, totalCost);
        vm.prank(buyer);
        adj.deposit{value: totalCost}(states[0], sigs[0], states[1], sigs[1], challengeDuration, sellerDelegate, buyerDelegate, delegateExpiry);

        // Create CONCLUDE states signed by delegates
        uint128 sellerBal = 5 * pricePerChunk;
        uint128 buyerBal = totalCost - sellerBal;
        uint48 startTurnNum = 14;

        DataTransferAdjudicator.ChannelState memory c0 = DataTransferAdjudicator.ChannelState({
            channelId: channelId,
            stateType: 2,
            turnNum: startTurnNum,
            sellerBalance: sellerBal,
            buyerBalance: buyerBal,
            chunkHash: bytes32(0),
            chunkIndex: 0,
            totalChunks: totalChunks,
            pricePerChunk: pricePerChunk,
            datasetId: datasetId
        });
        DataTransferAdjudicator.ChannelState memory c1 = DataTransferAdjudicator.ChannelState({
            channelId: channelId,
            stateType: 2,
            turnNum: startTurnNum + 1,
            sellerBalance: sellerBal,
            buyerBalance: buyerBal,
            chunkHash: bytes32(0),
            chunkIndex: 0,
            totalChunks: totalChunks,
            pricePerChunk: pricePerChunk,
            datasetId: datasetId
        });

        // turnNum 14 is even => seller's turn => sign with seller delegate
        // turnNum 15 is odd => buyer's turn => sign with buyer delegate
        bytes memory sigC0 = _signState(c0, sellerDelegatePk);
        bytes memory sigC1 = _signState(c1, buyerDelegatePk);

        adj.conclude(c0, sigC0, c1, sigC1);

        (, , , , , , , bool fin) = adj.channels(channelId);
        assertTrue(fin);
    }

    function test_wrong_mover_signature_reverts() public {
        _depositChannel();
        uint128 totalCost = uint128(totalChunks) * pricePerChunk;

        // State at turnNum 4 (even) should be signed by seller, but we sign with buyer
        DataTransferAdjudicator.ChannelState memory s4 = _makeGameState(4, 1, pricePerChunk, totalCost - pricePerChunk, keccak256("chunk-1"));
        DataTransferAdjudicator.ChannelState memory s5 = _makeGameState(5, 1, pricePerChunk, totalCost - pricePerChunk, keccak256("chunk-1"));

        bytes memory sig4_wrong = _signState(s4, buyerPk); // WRONG: buyer signs seller's turn
        bytes memory sig5 = _signState(s5, buyerPk);
        bytes memory cert = _signCertificate(channelId, 5, buyerPk);

        vm.expectRevert("Invalid sig on state0");
        vm.prank(buyer);
        adj.forceMove([s4, s5], [sig4_wrong, sig5], cert);
    }
}
