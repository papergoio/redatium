// Central factory that wires ChannelManager, DisputeHandler, ChainAdapter
// Consumers import from here instead of individual modules

import { ethers } from 'ethers';
import { ChannelManager } from './channel-manager.js';
import { channelStore } from './channel-store.js';
import { ChainAdapter } from '../chain/chain-adapter.js';
import { Ethers6Signer } from '../signing/ethers6-signer.js';
import { LocalSigner } from '../signing/local-signer.js';
import { DisputeHandler } from '../disputes/dispute-handler.js';
import config from '../../config/env.js';

let _instance = null;

export function getChannelManager() {
  return _instance;
}

/**
 * Initialize the channel manager with a connected ethers v6 signer.
 *
 * @param {ethers.Signer} signer - ethers v6 signer (from BrowserProvider.getSigner())
 * @param {object} [signalrConnection] - optional SignalR connection for dispute handler
 * @returns {{ manager: ChannelManager, disputeHandler: DisputeHandler, chainAdapter: ChainAdapter, channelStore }}
 */
export async function initChannelManager(signer, signalrConnection) {
  const provider = signer.provider;
  const ethers6Signer = new Ethers6Signer(signer);
  const chainAdapter = new ChainAdapter(provider, signer, config.STATE_CHANNEL_ADDRESS);

  const manager = new ChannelManager(ethers6Signer, chainAdapter, channelStore);
  const localSigner = new LocalSigner();
  manager.setLocalSigner(localSigner);
  const disputeHandler = new DisputeHandler(chainAdapter, channelStore, signalrConnection);

  _instance = { manager, disputeHandler, chainAdapter, channelStore, localSigner };
  return _instance;
}

export { ChannelManager } from './channel-manager.js';
