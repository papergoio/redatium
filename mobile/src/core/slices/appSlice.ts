import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { logoutAction } from '../store/actions';

interface AppState {
  theme: 'light' | 'dark' | 'system';
  language: string;
  isOnline: boolean;
  notifications: {
    enabled: boolean;
    sound: boolean;
    vibration: boolean;
  };
  loading: {
    global: boolean;
    screens: Record<string, boolean>;
  };
  lastSyncTime: string | null;
  // Session-only flags (not persisted)
  justCompletedOnboarding: boolean;
}

const initialState: AppState = {
  theme: 'system',
  language: 'en',
  isOnline: true,
  notifications: {
    enabled: true,
    sound: true,
    vibration: true,
  },
  loading: {
    global: false,
    screens: {},
  },
  lastSyncTime: null,
  justCompletedOnboarding: false,
};

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    setTheme: (state, action: PayloadAction<'light' | 'dark' | 'system'>) => {
      state.theme = action.payload;
    },
    setLanguage: (state, action: PayloadAction<string>) => {
      state.language = action.payload;
    },
    setOnlineStatus: (state, action: PayloadAction<boolean>) => {
      state.isOnline = action.payload;
    },
    updateNotificationSettings: (state, action: PayloadAction<Partial<AppState['notifications']>>) => {
      state.notifications = { ...state.notifications, ...action.payload };
    },
    setGlobalLoading: (state, action: PayloadAction<boolean>) => {
      state.loading.global = action.payload;
    },
    setScreenLoading: (state, action: PayloadAction<{ screen: string; loading: boolean }>) => {
      state.loading.screens[action.payload.screen] = action.payload.loading;
    },
    clearScreenLoading: (state, action: PayloadAction<string>) => {
      delete state.loading.screens[action.payload];
    },
    setLastSyncTime: (state, action: PayloadAction<string>) => {
      state.lastSyncTime = action.payload;
    },
    setJustCompletedOnboarding: (state, action: PayloadAction<boolean>) => {
      state.justCompletedOnboarding = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logoutAction, () => initialState);
  },
});

export const {
  setTheme,
  setLanguage,
  setOnlineStatus,
  updateNotificationSettings,
  setGlobalLoading,
  setScreenLoading,
  clearScreenLoading,
  setLastSyncTime,
  setJustCompletedOnboarding,
} = appSlice.actions;

export default appSlice.reducer;
