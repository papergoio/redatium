# Redatium

A decentralized data marketplace platform that empowers individuals to control, manage, and monetize their personal data securely and transparently. Built on Ethereum state channels for off-chain data exchange with on-chain dispute resolution.

**Website:** [redatium.org](https://redatium.org) | **Developer Guide:** [redatium.org/Redatium-developer-guide.html](https://redatium.org/Redatium-developer-guide.html)

## Architecture

The platform consists of five components:

| Component | Tech Stack | Description |
|-----------|-----------|-------------|
| [**backend/**](./backend) | ASP.NET Core 8.0, PostgreSQL, Dapper | REST API — user management, data sources, datasets, transactions, blockchain event listening |
| [**webapp/**](./webapp) | React 18, Vite 5, ethers.js | Web portal for data consumers and platform operators |
| [**mobile/**](./mobile) | React Native 0.78, TypeScript, Redux Toolkit | Mobile app for data providers — wallet, data sharing, health data integration |
| [**blockchain/**](./blockchain) | Solidity, Hardhat, Foundry | Smart contracts — gasless meta-transactions, state channel adjudicator, user registry |
| [**shared/**](./shared/protocol) | TypeScript | Shared state channel protocol logic (types, encoding, transitions) used by webapp and mobile |

## Prerequisites

- **Backend**: [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0), [Docker](https://www.docker.com/) (for PostgreSQL)
- **Webapp**: Node.js 18+
- **Mobile**: Node.js 18+, React Native CLI, Xcode / Android Studio
- **Blockchain**: Node.js 18+, [Foundry](https://book.getfoundry.sh/)
- **Accounts**: [Alchemy](https://dashboard.alchemy.com/) (RPC), [WalletConnect](https://cloud.walletconnect.com/) (mobile wallet connections)

## Getting Started

Each component has its own setup. Start with the backend and blockchain, then run a frontend:

```bash
# 1. Backend — start database and API
cd backend && docker-compose up -d
psql -U postgres -h localhost -d SOLIDUS -f Redatium.Api/Database/recreate_database.sql
psql -U postgres -h localhost -d SOLIDUS -f Redatium.Api/Database/seed_database.sql
cd Redatium.Api && dotnet run

# 2. Webapp
cd webapp && cp .env.example .env  # fill in your values
npm install && npm run dev

# 3. Mobile
cd mobile && cp .env.example .env  # fill in your values
npm install && npm start
```

## Environment Configuration

Each component requires its own environment config with API keys and contract addresses:

| Folder | Config File | Template |
|--------|------------|----------|
| `webapp/` | `.env` | `.env.example` |
| `mobile/` | `.env` | `.env.example` |
| `blockchain/` | `.env` | `.env.example` |
| `backend/` | `appsettings.Development.json` | `appsettings.json` (tracked with placeholders) |

Copy the template, fill in your real values. See each component's README for details.

## Documentation

- Each component has its own `README.md` and `CLAUDE.md` with setup and architecture details

## License

MIT
