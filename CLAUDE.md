# CLAUDE.md — Redatium Platform

This file provides guidance to Claude Code when working across the Redatium monorepo.

## What This Is

Redatium (codename SOLIDUS) is a decentralized data marketplace where individuals control, share, and monetize their personal data. The platform uses Ethereum state channels for off-chain data exchange with on-chain dispute resolution, and supports PSD2 open banking integration for financial data.

## Repository Structure

```
redatium/
├── backend/          # ASP.NET Core 8.0 Web API (C#, PostgreSQL, Dapper)
├── webapp/           # React 18 web portal (Vite, ethers.js)
├── mobile/           # React Native 0.78 mobile app (TypeScript, Redux Toolkit)
├── blockchain/       # Solidity smart contracts (Hardhat + Foundry)
├── shared/protocol/  # Shared TypeScript state channel protocol library
└── documents/        # Requirements and specifications
```

Each component has its own `CLAUDE.md` with detailed architecture — refer to those for component-specific work.

## How Components Connect

- **Backend** serves both **webapp** and **mobile** via REST API
- **shared/protocol** provides state channel types and logic used by **webapp** and **mobile**
- **blockchain** smart contracts are called by **backend** (via Nethereum) and **mobile/webapp** (via ethers.js)
- **Backend** listens for blockchain events and syncs state to PostgreSQL

## Running Each Component

```bash
# Backend (from backend/)
docker-compose up -d              # Start PostgreSQL
cd Redatium.Api && dotnet run     # Start API on localhost:5032

# Webapp (from webapp/)
npm install && npm run dev        # Start on localhost:5173

# Mobile (from mobile/)
npm install && npm start          # Start Metro bundler
npm run android                   # or: npm run ios

# Blockchain (from blockchain/)
npm install
npx hardhat test                  # Run contract tests
npx hardhat run scripts/deploy.js --network sepolia  # Deploy

# Shared protocol (from shared/protocol/)
npm install && npm run build      # Build
npm test                          # Run tests
```

## Environment Configuration

Each component needs its own config file with API keys and contract addresses:

| Folder | Config File | Template | Gitignored |
|--------|------------|----------|------------|
| webapp/ | `.env` | `.env.example` | Yes |
| mobile/ | `.env` | `.env.example` | Yes |
| blockchain/ | `.env` | `.env.example` | Yes |
| backend/ | `appsettings.Development.json` | `appsettings.json` | Yes |

Pattern: copy template, fill in real values. `.env` files are never committed.

## Key Architectural Decisions

- **State channels**: Off-chain data exchange between buyer and seller, with on-chain adjudicator for disputes. Protocol logic is in `shared/protocol/`, implementations in `webapp/src/services/channel/` and `mobile/src/services/`
- **Gasless meta-transactions**: Users sign messages (free), platform wallet submits to blockchain and pays gas
- **PSD2 open banking**: Financial data integration via NBG sandbox API, adapter pattern in backend (`Adapters/Psd2Adapter.cs`)
- **Service singletons**: Webapp services are exported as singleton instances extending BaseService
- **Safe execution**: Backend wraps all service methods in `SafeExecutor.ExecuteAsync()` for consistent error handling
- **Dapper over EF**: Lightweight ORM with raw SQL for performance; schema managed via numbered SQL scripts

## Tech Stack Summary

| Component | Language | Key Libraries |
|-----------|----------|--------------|
| Backend | C# / .NET 8.0 | Dapper, Nethereum, JWT Bearer, NLog, Npgsql |
| Webapp | JavaScript | React 18, Vite, ethers.js, i18next, SignalR |
| Mobile | TypeScript | React Native, Redux Toolkit, WalletConnect v2, ethers.js v5 |
| Blockchain | Solidity | OpenZeppelin, Hardhat, Foundry |
| Shared | TypeScript | @noble/hashes, Vitest |

## Database

PostgreSQL 16, started via `docker-compose up -d` from `backend/`. Schema scripts in `backend/Redatium.Api/Database/Scripts/` (numbered, executed in order by `recreate_database.sql`). Seed data in `Database/Seeds/`.

## When Working Across Components

- Changing a contract ABI? Update both `webapp/src/services/` and `mobile/src/services/` consumers
- Changing the state channel protocol? Update `shared/protocol/`, then rebuild and test in both webapp and mobile
- Adding a new API endpoint? Update backend controller + service, then add calls in webapp/mobile service layers
- Contract addresses change after deployment? Update all `.env` files and `backend/appsettings.Development.json`
