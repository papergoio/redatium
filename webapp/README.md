# Redatium Web App

Web portal for **Data Consumers** and **Platform Operators** to interact with the Redatium data marketplace — a decentralized platform for secure data exchange built on Ethereum state channels.

## Tech Stack

- **React 18** with Vite 5
- **MetaMask** wallet authentication (SIWE)
- **ethers.js 6** for blockchain interactions
- **SignalR** for real-time communication
- **i18next** for internationalization (English + Greek)
- **CSS Variables** design system with light/dark theme

## Prerequisites

- Node.js 18+
- MetaMask browser extension
- Access to a running Redatium API backend

## Getting Started

```bash
# Copy environment config
cp .env.example .env
# Edit .env with your API URL and contract addresses

# Install dependencies
npm install

# Start development server
npm run dev
```

The app runs at `http://localhost:5173`.

## Project Structure

```
src/
├── components/
│   ├── ui/           # Reusable UI elements (TopBar, StatusBadge, Pager, etc.)
│   ├── pages/        # Page components (Dashboard, BrowseUsers, Requests, etc.)
│   └── Layout.jsx    # Main layout with sidebar navigation
├── services/         # API service layer (singleton pattern)
│   ├── BaseService.js
│   ├── channel/      # State channel protocol
│   ├── disputes/     # Dispute resolution
│   ├── signing/      # Transaction signing
│   └── transport/    # WebRTC + SignalR transport
├── contexts/         # React contexts (Auth, Theme, Channel, Toast)
├── hooks/            # Custom hooks
├── locales/          # i18n translation files
├── config/           # Environment and i18n config
└── utils/            # Utility functions
```

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
