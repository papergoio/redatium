import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { persistStore, persistReducer, createMigrate } from 'redux-persist';
import AsyncStorage from '@react-native-async-storage/async-storage';
// import { createSensitiveStorage } from 'redux-persist-sensitive-storage';

import userReducer from '../../modules/profile/slices/userSlice';
import authReducer from '../../modules/auth/slices/authSlice';
import appReducer from '../slices/appSlice';
import walletReducer from '../../modules/wallet/slices/walletSlice';
import healthDataReducer from '../../slices/healthDataSlice';
import bankingReducer from '../../slices/bankingSlice';
import notificationsReducer from '../slices/notificationsSlice';
import {requestsReducer} from '../../modules/requests/slices';

// Wallet-specific persist config - only persist the 'persist' field
const walletPersistConfig = {
  key: 'wallet',
  storage: AsyncStorage,
  whitelist: ['persist'], // Only persist the 'persist' object, not hasActiveProvider
};

// const sensitiveStorage = createSensitiveStorage({
//   encrypt: true,
//   showModal: true,
// });

// Auth slice persistence config - exclude session-only state
const authPersistConfig = {
  key: 'auth',
  storage: AsyncStorage,
  blacklist: ['biometricAuthenticatedThisSession'], // Don't persist session state
};

const rootReducer = combineReducers({
  user: userReducer,
  auth: persistReducer(authPersistConfig, authReducer),
  app: appReducer,
  wallet: persistReducer(walletPersistConfig, walletReducer),
  healthData: healthDataReducer,
  banking: bankingReducer,
  notifications: notificationsReducer,
  requests: requestsReducer,
});

// Migrations for Redux Persist
const migrations = {
  // Version 1: Migrate old healthData structure to new structure
  1: (state: any) => {
    if (state.healthData) {
      // If old datasets exist, convert to new storedHealthData format
      if (state.healthData.datasets && !Array.isArray(state.healthData.storedHealthData)) {
        state.healthData.storedHealthData = state.healthData.datasets.map((dataset: any) => ({
          ...dataset,
          requestName: dataset.description || `Health Data - ${new Date(dataset.timestamp).toLocaleDateString()}`,
          sourceId: 'health-connect',
          sourceName: 'Health Connect',
          dataTypes: dataset.dataTypes || [],
          dateFrom: dataset.timestamp,
          dateTo: dataset.timestamp,
          requestedAt: dataset.timestamp,
          totalRecords: dataset.recordCount || 0,
          recordsMetadata: [],
          status: 'completed',
          data: {},
        }));
      }
      // Ensure all required fields exist
      if (!state.healthData.connectedSources) {
        state.healthData.connectedSources = [];
      }
      if (!state.healthData.storedHealthData) {
        state.healthData.storedHealthData = [];
      }
      // Initialize isInitialized flag if it doesn't exist
      if (state.healthData.isInitialized === undefined) {
        state.healthData.isInitialized = false;
      }
      // Keep datasets as alias
      state.healthData.datasets = state.healthData.storedHealthData;
    }
    return state;
  },
};

const persistConfig = {
  timeout: 10000,
  key: 'redatium',
  version: 1, // Increment version when migrations change
  storage: AsyncStorage,
  whitelist: ['healthData', 'banking', 'requests'], // Persist wallet, health data, banking, and requests slices
  migrate: createMigrate(migrations, { debug: __DEV__ }),
};

const persistedReducer = persistReducer(persistConfig, rootReducer as any);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          'persist/PERSIST',
          'persist/REHYDRATE',
          'persist/PURGE',
          'persist/FLUSH',
          'persist/PAUSE',
          'persist/REGISTER',
        ],
      },
    }),
  devTools: __DEV__,
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
