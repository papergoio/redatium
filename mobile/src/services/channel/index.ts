import { ChannelManager } from './channel-manager';
import { channelStore } from './channel-store';
import { ChainAdapter } from '../chain/chain-adapter';
import { Ethers5Signer } from '../signing/ethers5-signer';
import { LocalSigner } from '../signing/local-signer';
import { DisputeHandler } from '../disputes/dispute-handler';

export { ChannelManager, channelStore, ChainAdapter, Ethers5Signer, DisputeHandler };

let _instance: {
  manager: ChannelManager;
  disputeHandler: DisputeHandler;
  chainAdapter: ChainAdapter;
  channelStore: typeof channelStore;
  localSigner: LocalSigner;
} | null = null;

export function getChannelManager() {
  return _instance;
}

/**
 * Initialize the channel manager with a connected ethers v5 signer.
 *
 * @param signer - ethers v5 Signer (from WalletConnect or local wallet)
 * @param provider - ethers v5 Provider for read-only calls
 * @param signalrConnection - optional SignalR connection for dispute handler
 */
export async function initChannelManager(
  signer: any,
  provider: any,
  signalrConnection?: any,
) {
  const ethers5Signer = new Ethers5Signer(signer);
  const chainAdapter = new ChainAdapter(provider, signer);
  const manager = new ChannelManager(ethers5Signer, chainAdapter, channelStore);
  const localSigner = new LocalSigner();
  manager.setLocalSigner(localSigner);
  const disputeHandler = new DisputeHandler(chainAdapter, channelStore, signalrConnection);

  _instance = { manager, disputeHandler, chainAdapter, channelStore, localSigner };
  return _instance;
}
