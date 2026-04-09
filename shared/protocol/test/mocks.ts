import type { ISigner } from '../src/signer-adapter.js';
import type { IChainAdapter, GasEstimate } from '../src/chain-adapter.js';
import type { ITransport, ProtocolMessage } from '../src/transport-adapter.js';
import type { IClock } from '../src/clock.js';
import type { ChannelConfig, ChannelState, SignedState } from '../src/types.js';

// =========================================================
// MockSigner
// =========================================================

export class MockSigner implements ISigner {
  constructor(private address: string) {}

  async getAddress(): Promise<string> {
    return this.address;
  }

  async signTypedData(
    _domain: Record<string, unknown>,
    _types: Record<string, Array<{ name: string; type: string }>>,
    _value: Record<string, unknown>
  ): Promise<string> {
    // Return a deterministic 65-byte fake signature based on address
    return '0x' + this.address.slice(2).padEnd(128, '0') + '1b';
  }
}

// =========================================================
// MockChain
// =========================================================

const defaultGas: GasEstimate = {
  gasLimit: 100000n,
  gasPrice: 1000000000n,
  totalCostWei: 100000000000000n,
};

export class MockChain implements IChainAdapter {
  public channels: Map<string, any> = new Map();
  public challenges: Map<string, { expiry: number; turnNum: number }> = new Map();
  public deposits: Array<{ channelId: string; value: bigint }> = [];
  public concludes: Array<{ channelId: string }> = [];
  public withdrawals: Array<{ channelId: string }> = [];

  async estimateDeposit(): Promise<GasEstimate> { return defaultGas; }

  async deposit(_config: ChannelConfig, _setupStates: [SignedState, SignedState], _challengeDuration: number, value: bigint): Promise<string> {
    this.deposits.push({ channelId: _setupStates[0].state.channelId, value });
    return '0xtxhash_deposit';
  }

  async estimateForceMove(): Promise<GasEstimate> { return defaultGas; }
  async forceMove(states: [SignedState, SignedState], _certificate: string): Promise<string> {
    const channelId = states[0].state.channelId;
    this.challenges.set(channelId, { expiry: Date.now() + 3600, turnNum: states[1].state.turnNum });
    return '0xtxhash_forcemove';
  }

  async estimateRespondWithMove(): Promise<GasEstimate> { return defaultGas; }
  async respondWithMove(_challengeState: ChannelState, _response: SignedState): Promise<string> {
    this.challenges.delete(_response.state.channelId);
    return '0xtxhash_respond';
  }

  async estimateRefute(): Promise<GasEstimate> { return defaultGas; }
  async refute(_laterState: SignedState): Promise<string> {
    this.challenges.delete(_laterState.state.channelId);
    return '0xtxhash_refute';
  }

  async estimateConclude(): Promise<GasEstimate> { return defaultGas; }
  async conclude(states: [SignedState, SignedState]): Promise<string> {
    this.concludes.push({ channelId: states[0].state.channelId });
    return '0xtxhash_conclude';
  }

  async estimateWithdraw(): Promise<GasEstimate> { return defaultGas; }
  async withdraw(channelId: string): Promise<string> {
    this.withdrawals.push({ channelId });
    return '0xtxhash_withdraw';
  }

  async registerDelegation(): Promise<string> { return '0xtxhash_register'; }
  async rotateDelegation(): Promise<string> { return '0xtxhash_rotate'; }
  async revokeDelegation(): Promise<string> { return '0xtxhash_revoke'; }

  async getChannel(channelId: string): Promise<any> {
    return this.channels.get(channelId) ?? null;
  }

  async getChallenge(channelId: string): Promise<{ expiry: number; turnNum: number } | null> {
    return this.challenges.get(channelId) ?? null;
  }
}

// =========================================================
// MockTransport
// =========================================================

export class MockTransport implements ITransport {
  private messageHandlers: Array<(msg: ProtocolMessage) => void> = [];
  private disconnectHandlers: Array<() => void> = [];
  private reconnectHandlers: Array<() => void> = [];
  public sent: ProtocolMessage[] = [];

  send(msg: ProtocolMessage): void {
    this.sent.push(msg);
  }

  onMessage(handler: (msg: ProtocolMessage) => void): void {
    this.messageHandlers.push(handler);
  }

  onDisconnect(handler: () => void): void {
    this.disconnectHandlers.push(handler);
  }

  onReconnect(handler: () => void): void {
    this.reconnectHandlers.push(handler);
  }

  // Test helpers
  simulateMessage(msg: ProtocolMessage): void {
    for (const handler of this.messageHandlers) {
      handler(msg);
    }
  }

  simulateDisconnect(): void {
    for (const handler of this.disconnectHandlers) {
      handler();
    }
  }

  simulateReconnect(): void {
    for (const handler of this.reconnectHandlers) {
      handler();
    }
  }
}

// =========================================================
// MockClock
// =========================================================

export class MockClock implements IClock {
  private _time: number;

  constructor(initialTime: number = 1700000000) {
    this._time = initialTime;
  }

  now(): number {
    return this._time;
  }

  advance(seconds: number): void {
    this._time += seconds;
  }

  set(time: number): void {
    this._time = time;
  }
}
