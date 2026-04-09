# Redatium Mobile App

React Native mobile application for the Redatium data marketplace. Enables **Data Providers** to manage their data wallets, share datasets via state channels, and interact with the platform through a native mobile experience.

## Tech Stack

- **React Native 0.78** with TypeScript
- **WalletConnect v2** Universal Provider for multi-wallet support
- **Ethers.js 5** for Ethereum interactions (Sepolia testnet)
- **Redux Toolkit** with Redux Persist for state management
- **React Navigation** (stack, bottom tabs, material top tabs)
- **i18next** for internationalization
- **React Native Biometrics** for secure authentication

## Prerequisites

- Node.js >= 18
- Watchman (macOS): `brew install watchman`
- For iOS: Xcode 14+, CocoaPods (`sudo gem install cocoapods`)
- For Android: Android Studio, JDK 17, Android SDK API 31+
- [Alchemy API key](https://dashboard.alchemy.com/) for blockchain interactions
- [WalletConnect Project ID](https://cloud.walletconnect.com/) for wallet connections

## Getting Started

```bash
# Copy environment config and fill in your keys
cp .env.example .env

# Install JS dependencies
npm install

# Install Ruby gems for CocoaPods (iOS)
bundle install

# Install iOS native dependencies
cd ios && pod install && cd ..

# Start Metro bundler
npm start

# Run on Android / iOS (in separate terminal)
npm run android
npm run ios
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Description | Where to get it |
|----------|-------------|-----------------|
| `ALCHEMY_API_KEY` | Ethereum node provider | [dashboard.alchemy.com](https://dashboard.alchemy.com/) |
| `WALLETCONNECT_PROJECT_ID` | Wallet connection infra | [cloud.walletconnect.com](https://cloud.walletconnect.com/) |
| `REACT_APP_API_BASE_URL` | Backend API URL (ngrok for dev) | Your running ngrok tunnel |
| `REGISTRATION_CONTRACT_ADDRESS` | User registration contract | Deployment output |
| `REDATIUM_CONTRACT_ADDRESS` | Data sharing contract | Deployment output |
| `REQUIRED_CHAIN_ID` | Target network (`0xaa36a7` = Sepolia) | — |

## Project Structure

```
src/
├── core/           # Store, slices, navigation
├── modules/        # Feature modules (home, wallet, requests, dataWallet, profile, auth, onboarding)
├── shared/         # Shared components, hooks, styles
├── services/       # API and blockchain services
├── wallet/         # WalletConnect integration
├── theme/          # Theme configuration
└── localization/   # i18next translations
```

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start Metro bundler |
| `npm run android` | Build and run on Android |
| `npm run ios` | Build and run on iOS |
| `npm run lint` | Run ESLint |
| `npm test` | Run Jest tests |

## Troubleshooting

**Metro won't start** — Kill existing processes: `lsof -ti:8081 | xargs kill -9`, then `npm start -- --reset-cache`

**Network request failed** — Check `REACT_APP_API_BASE_URL` in `.env`, verify ngrok is running

**Wallet won't connect** — Verify `WALLETCONNECT_PROJECT_ID` in `.env`, ensure wallet app is installed

**Balance doesn't load** — Check `ALCHEMY_API_KEY` in `.env`, ensure Sepolia is enabled in Alchemy dashboard

**Android build fails** — `cd android && ./gradlew clean && cd ..`, verify JDK 17 and `ANDROID_HOME`

**iOS build fails** — `cd ios && pod deintegrate && pod install && cd ..`, verify Xcode 14+

**Full cache clear:**
```bash
watchman watch-del-all
npm start -- --reset-cache
rm -rf node_modules && npm install
cd ios && pod deintegrate && pod install && cd ..
cd android && ./gradlew clean && cd ..
```
