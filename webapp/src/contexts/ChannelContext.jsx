import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import ChannelService from '../services/ChannelService';
import SignalRService from '../services/SignalRService';
import StateStorageService from '../services/StateStorageService';
import { initChannelManager, getChannelManager } from '../services/channel/index.js';

const ChannelContext = createContext(null);

export function ChannelProvider({ children }) {
  const { isConnected: isWalletConnected, walletAddress } = useAuth();
  const { addToast } = useToast();

  const [channels, setChannels] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  const [channelBalance, setChannelBalance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [channelOpening, setChannelOpening] = useState(false);

  // Fetch channels when wallet connects
  useEffect(() => {
    if (!isWalletConnected || !walletAddress) {
      setChannels([]);
      setActiveChannel(null);
      setChannelBalance(null);
      return;
    }

    const fetchChannels = async () => {
      try {
        setLoading(true);
        const result = await ChannelService.getMyChannels();
        setChannels(result);

        // Pick the most relevant channel: Open > Challenged > Finalized
        const activeStatuses = ['Open', 0, 'Challenged', 1, 'Finalized', 2];
        const active = result
          .filter(c => activeStatuses.includes(c.status))
          .sort((a, b) => {
            const statusOrder = (s) => {
              if (s === 'Open' || s === 0) return 0;
              if (s === 'Challenged' || s === 1) return 1;
              if (s === 'Finalized' || s === 2) return 2;
              return 3;
            };
            return statusOrder(a.status) - statusOrder(b.status);
          })[0];

        if (active) {
          // For challenged/finalized channels, fetch on-chain data for finalizesAt
          if (active.status === 'Challenged' || active.status === 1 ||
              active.status === 'Finalized' || active.status === 2) {
            try {
              const onChain = await ChannelService.getChannelOnChain(active.channelId);
              active.finalizesAt = onChain.finalizesAt;
              active.onChainStatus = onChain.status;
              console.log('[ChannelContext] On-chain finalizesAt:', onChain.finalizesAt, 'status:', onChain.status);
            } catch (err) {
              console.warn('[ChannelContext] On-chain query failed:', err.message);
            }
          }
          setActiveChannel(active);
          setChannelBalance(active.allocation0);
        }
      } catch (err) {
        console.warn('[ChannelContext] Failed to fetch channels:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchChannels();
  }, [isWalletConnected, walletAddress]);

  // Manage SignalR connection lifecycle
  useEffect(() => {
    if (!isWalletConnected || !walletAddress) return;

    SignalRService.connect(walletAddress).catch(err =>
      console.warn('[ChannelContext] SignalR connect failed:', err)
    );

    // Listen for state countersigned events to update balance
    const unsubState = SignalRService.onStateCountersigned((data) => {
      console.log('[ChannelContext] State countersigned:', data);

      // Persist the countersigned state locally for dispute safety
      if (data?.channelId && data?.signature0 && data?.signature1) {
        StateStorageService.saveLatestState(data.channelId, {
          channelId: data.channelId,
          turnNum: data.turnNum,
          allocation0: data.allocation0,
          allocation1: data.allocation1,
          isFinal: data.isFinal,
          signature0: data.signature0,
          signature1: data.signature1,
        });
      }

      // Refresh channel data
      refreshChannels();
    });

    const unsubChallenge = SignalRService.onChallengeDetected(async (data) => {
      console.log('[ChannelContext] Challenge detected:', data);
      addToast('Dispute opened.', { variant: 'warning' });
      refreshChannels();

      // Auto-refute: if we have a higher co-signed state, submit it on-chain
      if (data.channelId && data.turnNum !== undefined) {
        try {
          const localState = StateStorageService.getLatestState(data.channelId);
          if (localState?.signature0 && localState?.signature1 && localState.turnNum > data.turnNum) {
            console.log('[ChannelContext] Auto-refuting challenge with turnNum:', localState.turnNum, '> challenge:', data.turnNum);
            const txHash = await ChannelService.refuteWithHigherStateDirect(data.channelId, data.turnNum);
            console.log('[ChannelContext] Auto-refute tx:', txHash);
          }
        } catch (err) {
          console.warn('[ChannelContext] Auto-refute failed:', err.message);
        }
      }
    });

    const unsubFinalized = SignalRService.onChannelFinalized((data) => {
      console.log('[ChannelContext] Channel finalized:', data);
      addToast('Channel closed. Funds returned.', { variant: 'success' });
      refreshChannels();
    });

    return () => {
      unsubState();
      unsubChallenge();
      unsubFinalized();
      SignalRService.disconnect();
    };
  }, [isWalletConnected, walletAddress]);

  const refreshChannels = useCallback(async () => {
    if (!walletAddress) return;
    try {
      const result = await ChannelService.getMyChannels();
      setChannels(result);

      // Pick the most relevant channel as active: prefer Open, then Challenged, then Finalized
      const activeStatuses = ['Open', 0, 'Challenged', 1, 'Finalized', 2];
      const active = result
        .filter(c => activeStatuses.includes(c.status))
        .sort((a, b) => {
          // Priority: Open (0) > Challenged (1) > Finalized (2)
          const statusOrder = (s) => {
            if (s === 'Open' || s === 0) return 0;
            if (s === 'Challenged' || s === 1) return 1;
            if (s === 'Finalized' || s === 2) return 2;
            return 3;
          };
          return statusOrder(a.status) - statusOrder(b.status);
        })[0];

      console.log('[ChannelContext] Active channel:', active?.channelId, 'status:', active?.status, 'type:', typeof active?.status);
      if (active) {
        // For challenged/finalized channels, fetch on-chain data for finalizesAt
        if (active.status === 'Challenged' || active.status === 1 ||
            active.status === 'Finalized' || active.status === 2) {
          try {
            const onChain = await ChannelService.getChannelOnChain(active.channelId);
            active.finalizesAt = onChain.finalizesAt;
            active.onChainStatus = onChain.status;
            console.log('[ChannelContext] On-chain finalizesAt:', onChain.finalizesAt, 'status:', onChain.status);
          } catch (err) {
            console.warn('[ChannelContext] On-chain query failed:', err.message);
          }
        }
        setActiveChannel(active);
        setChannelBalance(active.allocation0);
      } else {
        setActiveChannel(null);
        setChannelBalance(null);
      }
    } catch (err) {
      console.warn('[ChannelContext] Refresh failed:', err);
    }
  }, [walletAddress]);

  /**
   * Open a new P2P channel directly with a seller
   * @param {string} sellerAddress - Ethereum address of the seller
   * @param {string} depositAmountEth - Amount of ETH to deposit
   */
  const openChannel = useCallback(async (sellerAddress, depositAmountEth) => {
    setLoading(true);
    setError(null);
    try {
      const result = await ChannelService.openChannel(sellerAddress, depositAmountEth);
      console.log('[ChannelContext] P2P channel opened:', result.channelId);
      setChannelOpening(true);

      // Quick poll: give backend a few seconds to index the channel, but don't block
      // the download flow. The channel is already open on-chain.
      const maxAttempts = 3;
      for (let i = 0; i < maxAttempts; i++) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        try {
          const channelList = await ChannelService.getMyChannels();
          const openCh = channelList.find(c =>
            (c.status === 'Open' || c.status === 0) && c.channelId === result.channelId
          );
          if (openCh) {
            console.log('[ChannelContext] Backend confirmed P2P channel:', openCh.channelId);
            setChannels(channelList);
            setActiveChannel(openCh);
            setChannelBalance(openCh.allocation0);
            setChannelOpening(false);
            return result;
          }
        } catch (err) {
          console.warn('[ChannelContext] Poll attempt failed:', err);
        }
      }

      // Proceed anyway — channel is open on-chain, backend will catch up
      console.log('[ChannelContext] Proceeding without backend confirmation (channel is on-chain)');
      setChannelOpening(false);
      return result;
    } catch (err) {
      setError(err.message);
      setChannelOpening(false);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [refreshChannels]);

  /**
   * Initiate a P2P dataset purchase.
   *
   * With the new ForceMove workflow the on-chain deposit happens AFTER the
   * setup-state exchange (inside useWebTorrentReceiver), so this function only
   * prepares an ethers v6 signer and returns channel config.  MetaMask will
   * prompt once for the deposit when the peer connection is established and
   * the 4-state setup handshake is complete.
   *
   * @param {Object} dataset - { ownerAddress, price, id }
   * @returns {Object} Channel options consumed by useWebTorrentReceiver
   */
  const initiatePurchase = useCallback(async (dataset) => {
    setError(null);
    try {
      const sellerAddress = dataset.ownerAddress || dataset.ownerUsername;
      const priceEth = dataset.price;
      const totalPriceWei = ethers.parseEther(priceEth.toString()).toString();

      // Get MetaMask signer (no gas — just unlocks the wallet)
      const browserProvider = new ethers.BrowserProvider(window.ethereum);
      const signer = await browserProvider.getSigner();
      const buyerAddress = await signer.getAddress();

      // Initialise (or reuse) the ChannelManager singleton
      const existing = getChannelManager();
      if (!existing) {
        await initChannelManager(signer);
      }

      // datasetId as bytes32 (pad or hash the dataset UUID)
      const datasetId = dataset.id && dataset.id.startsWith('0x')
        ? dataset.id
        : ethers.keccak256(ethers.toUtf8Bytes(dataset.id || 'unknown'));

      return {
        // New ForceMove fields
        signer,
        buyerAddress,
        sellerAddress,
        totalPrice: totalPriceWei,
        channelNonce: Date.now(),
        datasetId,
        // Legacy fields kept so the downloadState initialiser doesn't break
        channelId: null,        // computed in performForceMoveSetup
        chunkPrice: null,       // computed after BITFIELD
        channelService: null,   // no longer used
        stateStorageService: null,
      };
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }, []);

  /**
   * Close a P2P channel cooperatively after all chunks are received
   * @param {string} channelId - The channel to close
   */
  const closePurchase = useCallback(async (channelId) => {
    setLoading(true);
    setError(null);
    try {
      await ChannelService.requestClose(channelId);
      console.log('[ChannelContext] P2P channel close submitted:', channelId);
      await refreshChannels();
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [refreshChannels]);

  /**
   * Close the active channel cooperatively
   */
  const closeChannel = useCallback(async () => {
    if (!activeChannel) throw new Error('No active channel');
    setLoading(true);
    setError(null);
    try {
      await ChannelService.requestClose(activeChannel.channelId);
      console.log('[ChannelContext] Channel close requested');
      addToast('Channel closed. Funds returned.', { variant: 'success' });
      await refreshChannels();
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [activeChannel, refreshChannels]);

  /**
   * Raise a dispute (forceMove) against the active channel.
   * Uses the ChannelManager's forceMove via ChainAdapter.
   */
  const challengeChannel = useCallback(async () => {
    if (!activeChannel) throw new Error('No active channel');
    setLoading(true);
    setError(null);
    try {
      const manager = getChannelManager();
      if (manager) {
        // Use ChannelManager's state history for forceMove
        const history = manager.getStateHistory();
        if (history.length >= 2) {
          const { ChainAdapter } = await import('../services/chain/chain-adapter.js');
          const browserProvider = new ethers.BrowserProvider(window.ethereum);
          const signer = await browserProvider.getSigner();
          const chain = new ChainAdapter(browserProvider, signer);
          const states = [history[history.length - 2], history[history.length - 1]];
          const txHash = await chain.forceMove(states, '0x');
          console.log('[ChannelContext] ForceMove submitted:', txHash);
          addToast('Dispute opened.', { variant: 'warning' });
          await refreshChannels();
          return txHash;
        }
      }
      // Fallback to legacy ChannelService
      const txHash = await ChannelService.submitForceMove(null, activeChannel);
      console.log('[ChannelContext] Legacy forceMove submitted:', txHash);
      await refreshChannels();
      return txHash;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [activeChannel, refreshChannels]);

  /**
   * Finalize and withdraw from a challenged channel after timeout expires.
   * Uses the combined finalizeAndWithdraw for 1-prompt resolution.
   */
  const finalizeAndWithdrawChannel = useCallback(async (channelId) => {
    setLoading(true);
    setError(null);
    try {
      const { ChainAdapter } = await import('../services/chain/chain-adapter.js');
      const browserProvider = new ethers.BrowserProvider(window.ethereum);
      const signer = await browserProvider.getSigner();
      const chain = new ChainAdapter(browserProvider, signer);
      const txHash = await chain.finalizeAndWithdraw(channelId || activeChannel?.channelId);
      console.log('[ChannelContext] FinalizeAndWithdraw tx:', txHash);
      addToast('Dispute resolved. Funds returned.', { variant: 'success', duration: 8000 });
      await refreshChannels();
      return txHash;
    } catch (err) {
      addToast('Action needed: withdraw your funds', { variant: 'error', duration: 10000 });
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [activeChannel, addToast, refreshChannels]);

  /**
   * Withdraw funds from a finalized channel (fallback when auto-withdraw failed).
   */
  const withdrawChannel = useCallback(async (channelId) => {
    setLoading(true);
    setError(null);
    try {
      const { ChainAdapter } = await import('../services/chain/chain-adapter.js');
      const browserProvider = new ethers.BrowserProvider(window.ethereum);
      const signer = await browserProvider.getSigner();
      const chain = new ChainAdapter(browserProvider, signer);
      const txHash = await chain.withdraw(channelId || activeChannel?.channelId);
      console.log('[ChannelContext] Withdraw tx:', txHash);
      addToast('Funds withdrawn to your wallet.', { variant: 'success' });
      await refreshChannels();
      return txHash;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [activeChannel, refreshChannels]);

  /**
   * Check if the buyer has an open channel (for BrowseUsers integration)
   */
  const hasOpenChannel = activeChannel != null;

  return (
    <ChannelContext.Provider
      value={{
        channels,
        activeChannel,
        channelBalance,
        hasOpenChannel,
        channelOpening,
        loading,
        error,
        openChannel,
        closeChannel,
        challengeChannel,
        finalizeAndWithdrawChannel,
        withdrawChannel,
        refreshChannels,
        initiatePurchase,
        purchaseDataset: initiatePurchase,
        closePurchase,
      }}
    >
      {children}
    </ChannelContext.Provider>
  );
}

export function useChannel() {
  const context = useContext(ChannelContext);
  if (!context) {
    throw new Error('useChannel must be used within a ChannelProvider');
  }
  return context;
}
