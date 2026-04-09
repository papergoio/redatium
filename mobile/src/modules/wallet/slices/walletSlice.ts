import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { logoutAction } from '../../../core/store/actions';

interface WalletState {
  // Persisted - essential only
  persist: {
    account: string | null; // Wallet address
    balance: string | null; // Wallet balance - persist for offline viewing
    isRegistered: boolean; // Whether user is registered on blockchain
  };
  // Non-persisted - populated on reconnect
  chainId: string | null;
  isConnected: boolean;
  hasActiveProvider: boolean; // True only when actively connected via MetaMask app
  isConnecting: boolean;
  error: string | null;
  // Registration state
  isRegistering: boolean;
  registrationTxHash: string | null;
  registrationError: string | null;
}

const initialState: WalletState = {
  persist: {
    account: null,
    balance: null,
    isRegistered: false,
  },
  chainId: null,
  isConnected: false,
  hasActiveProvider: false,
  isConnecting: false,
  error: null,
  isRegistering: false,
  registrationTxHash: null,
  registrationError: null,
};

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    setConnecting: (state, action: PayloadAction<boolean>) => {
      state.isConnecting = action.payload;
      if (action.payload) {
        state.error = null;
      }
    },
    setWalletConnected: (state, action: PayloadAction<{
      account: string;
      chainId: string;
    }>) => {
      console.log('🔵 walletSlice: setWalletConnected called with:', action.payload);
      state.persist.account = action.payload.account;
      state.chainId = action.payload.chainId;
      state.isConnected = true;
      state.hasActiveProvider = true; // Active connection via MetaMask app
      state.isConnecting = false;
      state.error = null;
      console.log('🔵 walletSlice: Updated state.persist.account to:', state.persist.account);
    },
    setBalance: (state, action: PayloadAction<string>) => {
      state.persist.balance = action.payload;
    },
    setChainId: (state, action: PayloadAction<string>) => {
      state.chainId = action.payload;
    },
    setWalletError: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
      state.isConnecting = false;
    },
    clearWalletError: (state) => {
      state.error = null;
    },
    setRegistering: (state, action: PayloadAction<boolean>) => {
      state.isRegistering = action.payload;
      if (action.payload) {
        state.registrationError = null;
      }
    },
    setRegistered: (state, action: PayloadAction<boolean>) => {
      state.persist.isRegistered = action.payload;
      state.isRegistering = false;
      state.registrationError = null;
    },
    setRegistrationTxHash: (state, action: PayloadAction<string>) => {
      state.registrationTxHash = action.payload;
    },
    setRegistrationError: (state, action: PayloadAction<string>) => {
      state.registrationError = action.payload;
      state.isRegistering = false;
    },
    clearRegistrationError: (state) => {
      state.registrationError = null;
    },
    disconnectWallet: (state) => {
      // Clear everything except persisted account, balance, and registration status
      state.chainId = null;
      state.isConnected = false;
      state.hasActiveProvider = false;
      state.isConnecting = false;
      state.error = null;
      state.isRegistering = false;
      state.registrationTxHash = null;
      state.registrationError = null;
    },
    clearWalletData: (state) => {
      // Complete reset including persisted account, balance, and registration
      state.persist.account = null;
      state.persist.balance = null;
      state.persist.isRegistered = false;
      state.chainId = null;
      state.isConnected = false;
      state.hasActiveProvider = false;
      state.isConnecting = false;
      state.error = null;
      state.isRegistering = false;
      state.registrationTxHash = null;
      state.registrationError = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logoutAction, () => initialState);
  },
});

export const {
  setConnecting,
  setWalletConnected,
  setBalance,
  setChainId,
  setWalletError,
  clearWalletError,
  setRegistering,
  setRegistered,
  setRegistrationTxHash,
  setRegistrationError,
  clearRegistrationError,
  disconnectWallet,
  clearWalletData,
} = walletSlice.actions;

export { walletSlice };
export default walletSlice.reducer;
