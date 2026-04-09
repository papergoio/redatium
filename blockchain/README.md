# SOLIDUS Data Marketplace - Blockchain Module

Gasless meta-transaction smart contract for secure data marketplace transactions on Ethereum Sepolia testnet.

## Quick Start

### Option 1: Test Locally (No Setup Required) ✅

```bash
# Install dependencies
npm install

# Run smart contract tests
npm test

# Run UI tests with Playwright
cd dummy-ui && python3 -m http.server 8080 &
npx playwright test
```

**No private keys or configuration needed for local testing!**

### Option 2: Deploy to Sepolia (Requires Setup) ⚠️

See [CLAUDE.md](./CLAUDE.md) for complete instructions on:
- Getting Alchemy API access
- Creating a test wallet
- Getting free Sepolia ETH
- Configuring environment variables

## Project Structure

```
blockchain/
├── contracts/              # Smart contracts
│   └── SolidusDataMarketplace.sol
├── test/                   # Hardhat tests
│   └── SolidusDataMarketplace.test.js
├── dummy-ui/               # Test UI for MetaMask integration
│   └── index.html
├── src/                    # Frontend helpers (config, read, write)
├── scripts/                # Deployment scripts
│   ├── deploy.js
│   ├── deploy-redatium.js
│   └── verify.js
├── script/                 # Foundry deployment scripts
├── lib/                    # Foundry dependencies (forge-std, OpenZeppelin)
├── .env.example            # Environment template
├── foundry.toml            # Foundry configuration
└── package.json            # npm configuration
```

## Available Commands

```bash
# Development
npm install          # Install dependencies
npm run compile      # Compile contracts
npm test             # Run Hardhat tests
npm run clean        # Clean build artifacts

# Deployment
npm run deploy:sepolia  # Deploy to Sepolia testnet
npm run verify          # Verify contract on Etherscan

# Testing
npx playwright test           # Run UI tests
npx playwright test --headed  # Run with visible browser
npx hardhat test             # Run smart contract tests
```

## What You Need

### For Local Testing (Immediate)
- ✅ Node.js installed
- ✅ npm installed
- ✅ That's it!

### For Sepolia Deployment (Optional)
- 📝 Alchemy account (free)
- 🔑 Sepolia test wallet
- 💰 Sepolia test ETH (free from faucets)
- 🔍 Etherscan API key (optional)

## Setup for Deployment

### Step 1: Create `.env` File

```bash
cp .env.example .env
```

### Step 2: Fill in Your Values

```env
ALCHEMY_API_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY
SEPOLIA_PRIVATE_KEY=0xyour_private_key_here
ETHERSCAN_API_KEY=your_etherscan_api_key
PLATFORM_WALLET_ADDRESS=0xyour_wallet_address
```

### Step 3: Get Test ETH

Visit any Sepolia faucet:
- https://sepoliafaucet.com (Alchemy - easiest)
- https://www.alchemy.com/faucets/ethereum-sepolia (Alchemy)
- https://faucet.quicknode.com/ethereum/sepolia (QuickNode)

### Step 4: Deploy

```bash
npm run deploy:sepolia
```

📖 **For detailed setup instructions, see [CLAUDE.md](./CLAUDE.md)**

## Features

### Smart Contract Features
- ✅ Gasless meta-transactions (users don't pay gas)
- ✅ EIP-712 structured message signing
- ✅ Replay attack prevention with nonces
- ✅ OpenZeppelin security standards
- ✅ Comprehensive event logging
- ✅ Platform wallet configuration

### Testing Features
- ✅ 18 comprehensive Hardhat tests (100% coverage)
- ✅ 8 Playwright UI tests with MetaMask
- ✅ Automated MetaMask interaction
- ✅ Transaction signing simulation
- ✅ Form validation testing

## Architecture

### Gasless Transaction Flow

```
1. User fills transaction form in UI
   ├─ Transaction ID (auto-generated)
   ├─ Dataset hash
   ├─ Seller address
   ├─ Amount (ETH)
   └─ Nonce (from smart contract)

2. User signs message with MetaMask (FREE - no gas)
   └─ Creates cryptographic signature

3. Platform submits to blockchain (platform pays gas)
   └─ Smart contract verifies signature
   └─ Records transaction on-chain

4. Database updated from blockchain events
   └─ Event-driven synchronization
```

### Security Features

- **Signature Verification:** ECDSA signature recovery ensures only buyer can authorize
- **Nonce Management:** Prevents replay attacks
- **Address Validation:** Prevents buyer=seller scenarios
- **Reentrancy Protection:** OpenZeppelin's ReentrancyGuard
- **Event Logging:** Complete audit trail

## Testing

### Run Hardhat Tests

```bash
npm test

# Expected output:
# ✅ SolidusDataMarketplace
#   Deployment
#     ✓ Should deploy successfully
#     ✓ Should set correct platform wallet
#   ... (18 tests total)
```

### Run Playwright Tests

```bash
# Terminal 1: Start UI server
cd dummy-ui
python3 -m http.server 8080

# Terminal 2: Run tests
npx playwright test

# Expected output:
# ✅ should load dummy UI successfully
# ✅ should connect MetaMask to dApp
# ✅ should sign message and display signature
# ... (8 tests total)
```

## Troubleshooting

### Common Issues

**"Private key not found"**
```bash
# Check .env file exists and has correct format
ls -la .env
cat .env | grep SEPOLIA_PRIVATE_KEY
```

**"Insufficient funds"**
```bash
# Get more test ETH from faucets
# Wait 1-2 minutes for transaction to confirm
# Check balance at: https://sepolia.etherscan.io/address/YOUR_ADDRESS
```

**"Playwright browser not found"**
```bash
npx playwright install
```

**"MetaMask extension missing"**
```bash
node tests/playwright/setup-metamask.js
```

📖 **For more troubleshooting, see [CLAUDE.md](./CLAUDE.md)**

## Documentation

- [CLAUDE.md](./CLAUDE.md) - Complete setup and technical guide
- [Hardhat Docs](https://hardhat.org) - Hardhat framework
- [OpenZeppelin](https://docs.openzeppelin.com/contracts) - Security libraries

## Smart Contract Details

**Contract:** `SolidusDataMarketplace.sol`

**Network:** Sepolia Testnet (Chain ID: 11155111)

**Key Functions:**
- `recordDataTransaction()` - Records a signed transaction
- `getMessageHash()` - Creates EIP-712 message hash
- `getNonce()` - Gets current nonce for user
- `isTransactionProcessed()` - Checks if transaction exists

**Events:**
- `DataTransactionRecorded` - Emitted on successful transaction

## Security Warnings

⚠️ **NEVER commit private keys to git!**

- Always use `.env` for secrets
- Create separate wallets for testnet/mainnet
- Never share private keys or seed phrases
- Use hardware wallets for mainnet
- Test thoroughly on testnet first

## License

MIT

## Support

For questions or issues:
1. Check [CLAUDE.md](./CLAUDE.md) for detailed instructions
2. Check error messages carefully
3. Verify `.env` configuration
4. Ensure sufficient Sepolia ETH balance

---

**Remember:** This is testnet software. Always test thoroughly before any mainnet deployment!
