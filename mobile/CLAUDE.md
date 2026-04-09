# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a React Native mobile application called "Redatium" built with TypeScript. The app is a Web3 wallet application featuring blockchain integration with WalletConnect v2 Universal Provider, Ethers.js for Ethereum interactions, and comprehensive state management using Redux Toolkit with persistence.

## Development Commands

### Environment Setup
- **Install dependencies**: `npm install`
- **iOS dependencies**: `cd ios && pod install && cd ..` (CocoaPods must be installed)
- **Node version**: Requires Node.js >= 18

### Running the App
- **Start Metro bundler**: `npm start`
- **Run on Android**: `npm run android`
- **Run on iOS**: `npm run ios`
- **Reset Metro cache**: `npm start -- --reset-cache`

### Development Tools
- **Linting**: `npm run lint`
- **Testing**: `npm test`

### Platform-Specific Setup
For iOS development:
1. Ensure Xcode and CocoaPods are installed
2. Install pods: `cd ios && pod install && cd ..`
3. Project uses standard React Native iOS configuration with minimum iOS version from React Native defaults

## Architecture

### State Management
The app uses Redux Toolkit with Redux Persist for state management:
- **Store configuration**: `src/store/index.ts` - Main store setup with persistence using AsyncStorage
- **Store provider**: `src/store/provider.tsx` - React provider wrapper with PersistGate
- **Typed hooks**: `src/store/hooks.ts` - Type-safe Redux hooks (useAppDispatch, useAppSelector)

### Redux Slices
- **App slice**: `src/slices/appSlice.ts` - Global app state (theme, language, notifications, loading states, network status)
- **Auth slice**: `src/slices/authSlice.ts` - Authentication state
- **User slice**: `src/slices/userSlice.ts` - User profile data

### Wallet Integration
Comprehensive Web3 wallet functionality built on WalletConnect v2:
- **Wallet service**: `src/wallet/WalletConnectService.ts` - Ethereum blockchain operations using WalletConnect Universal Provider and Ethers.js v5
- **Wallet hooks**: `src/wallet/useMetaMask.ts` - React hooks for wallet state management (name retained for compatibility)
- **Wallet provider**: `src/wallet/WalletProvider.tsx` - Context provider wrapper
- **Features**:
  - Multi-wallet support (MetaMask, Trust Wallet, Rainbow, etc.)
  - Balance queries with automatic network switching
  - Transaction sending with deep linking support
  - Message signing (EIP-191, EIP-712)
  - Network switching with user prompts
  - Session persistence and reconnection
  - Background/foreground state handling
- **Configuration**: WalletConnect Project ID and Alchemy API key in `.env` file

### Internationalization
The app uses i18next for internationalization:
- **i18n configuration**: `src/localization/i18n.ts` - Setup with AsyncStorage persistence
- **Localization provider**: `src/localization/LocalizationProvider.tsx` - Context wrapper
- **Translations**: `src/localization/translations/en.ts` - English translations (add more languages here)
- **Language preference**: Stored in AsyncStorage and synced with Redux state

### Build Configuration
- **Metro config**: Custom resolver for crypto polyfills (crypto, stream, buffer)
- **TypeScript**: Extends @react-native/typescript-config
- **ESLint**: Custom rules disabling inline styles and explicit any warnings

### Key Dependencies
- **React Native**: 0.78.3 with React 19.0.0
- **Navigation**: React Navigation (stack, bottom tabs, material top tabs)
- **State**: Redux Toolkit with Redux Persist using AsyncStorage
- **Wallet**: WalletConnect v2 Universal Provider (@walletconnect/universal-provider) with Ethers.js v5.7.2
- **UI Components**: Gorhom Bottom Sheet, React Native Modal
- **Security**: React Native Biometrics for authentication
- **HTTP**: Native fetch API (no Axios) for API calls
- **Reactive Programming**: Cycle.js with redux-cycles middleware
- **Crypto**: Comprehensive polyfills for React Native crypto operations

### Project Structure
```
src/
├── store/          # Redux store configuration and providers
├── slices/         # Redux Toolkit slices for state management
├── wallet/         # Web3 wallet integration (services, hooks, components)
├── screens/        # Application screens including WalletScreen
├── components/     # Reusable UI components (cards, buttons, common, modals, navigation)
├── navigation/     # Navigation configuration (Root, Tab, Onboarding)
├── theme/          # Theme configuration and provider
├── localization/   # i18next configuration and translations
└── (other dirs)    # Additional app modules
```

### Provider Hierarchy
The app wraps components in the following provider hierarchy (from App.tsx):
1. SafeAreaProvider (from react-native-safe-area-context)
2. StoreProvider (Redux with persistence)
3. WalletProvider (WalletConnect integration)
4. LocalizationProvider (i18next)
5. ThemeProvider (app theming)
6. NavigationContainer (React Navigation)

### Environment Configuration
- **WalletConnect Config**: Configure WalletConnect Project ID and Alchemy API key in `.env` file
- **Required Environment Variables** (see `.env.example` for full list):
  - `WALLETCONNECT_PROJECT_ID`: From https://cloud.walletconnect.com/
  - `ALCHEMY_API_KEY`: From https://dashboard.alchemy.com
  - `REACT_APP_API_BASE_URL`: Backend API endpoint (ngrok for development)
  - `REQUIRED_CHAIN_ID`: Target blockchain network (e.g., `0xaa36a7` for Sepolia)
  - `REGISTRATION_CONTRACT_ADDRESS`: User registration smart contract
  - `REDATIUM_CONTRACT_ADDRESS`: Data sharing smart contract
- **Crypto Polyfills**: Configured in `metro.config.js` for Web3 compatibility
- **Theme management**: Supports light/dark/system preferences
- **Persistent storage**: Uses AsyncStorage for session persistence

### Development Notes
- App supports both iOS and Android platforms with proper crypto polyfills
- TypeScript for type safety throughout wallet and state management
- Biometric authentication capabilities for enhanced security
- Comprehensive loading states for both global and screen-specific operations
- Metro bundler configured for Web3 dependencies with proper Node.js polyfills
- **WalletConnect Integration**:
  - Deep linking configured in AndroidManifest.xml with `redatium://` scheme
  - Session persistence with automatic reconnection on app launch
  - Background/foreground state handling to prevent connection issues
  - Read-only Alchemy provider for balance queries (faster than wallet requests)
  - Support for multiple wallet apps (MetaMask, Trust Wallet, Rainbow, etc.)