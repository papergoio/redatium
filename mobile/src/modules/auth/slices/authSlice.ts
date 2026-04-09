import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { logoutAction } from '../../../core/store/actions';

interface AuthState {
  isAuthenticated: boolean;
  token: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  error: string | null;
  biometricEnabled: boolean;
  biometricAuthenticatedThisSession: boolean; // Not persisted - tracks if user authenticated in current app session
  isExternalOperationInProgress: boolean; // Not persisted - tracks external operations (OAuth, wallet connect) to skip biometric
}

const initialState: AuthState = {
  isAuthenticated: false,
  token: null,
  refreshToken: null,
  isLoading: false,
  error: null,
  biometricEnabled: false,
  biometricAuthenticatedThisSession: false,
  isExternalOperationInProgress: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (state, action: PayloadAction<{ token: string; refreshToken: string }>) => {
      state.isAuthenticated = true;
      state.token = action.payload.token;
      state.refreshToken = action.payload.refreshToken;
      state.isLoading = false;
      state.error = null;
    },
    loginFailure: (state, action: PayloadAction<string>) => {
      state.isAuthenticated = false;
      state.token = null;
      state.refreshToken = null;
      state.isLoading = false;
      state.error = action.payload;
    },
    logout: (state) => {
      state.isAuthenticated = false;
      state.token = null;
      state.refreshToken = null;
      state.error = null;
    },
    refreshTokens: (state, action: PayloadAction<{ token: string; refreshToken: string }>) => {
      state.token = action.payload.token;
      state.refreshToken = action.payload.refreshToken;
    },
    setBiometricEnabled: (state, action: PayloadAction<boolean>) => {
      state.biometricEnabled = action.payload;
    },
    setBiometricAuthenticatedThisSession: (state, action: PayloadAction<boolean>) => {
      state.biometricAuthenticatedThisSession = action.payload;
    },
    setExternalOperationInProgress: (state, action: PayloadAction<boolean>) => {
      state.isExternalOperationInProgress = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logoutAction, () => initialState);
  },
});

export const {
  loginStart,
  loginSuccess,
  loginFailure,
  logout,
  refreshTokens,
  setBiometricEnabled,
  setBiometricAuthenticatedThisSession,
  setExternalOperationInProgress,
  clearError,
} = authSlice.actions;

export { authSlice };
export default authSlice.reducer;
