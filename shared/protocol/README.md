# @redatium/protocol

Shared state channel protocol logic for the Redatium data marketplace. This package contains the core types, encoding, state machine logic, and adapter interfaces used by both the webapp and backend to manage off-chain data exchange channels.

## What's Inside

- **Types** — `ChannelState`, `SignedState`, `ChannelConfig`, `StateType` enum
- **Encoding** — EIP-712 typed data encoding, keccak256 hashing, channel ID computation
- **Channel Logic** — State machine for setup, game (chunk exchange), and conclude phases
- **Transitions** — Validation of state transitions between turns
- **Adapter Interfaces** — `ISigner`, `IChainAdapter`, `ITransport`, `IClock` for platform-specific implementations

## Usage

```bash
npm install
npm run build
```

Import in consuming packages:

```typescript
import { createSetupStates, validTransition, hashState } from '@redatium/protocol';
```

## Testing

```bash
npm test
```

Tests cover encoding correctness, channel logic state machine, and transition validation.
