import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { logoutAction } from '../core/store/actions';

// Health data source connection (similar to BankConnection)
export interface HealthSourceConnection {
  sourceId: string;
  sourceName: string; // e.g., "Health Connect", "Apple Health", "Google Fit"
  consentId: string;
  accessToken?: string;
  expiresAt?: string; // ISO date string
  connectedAt: string; // ISO date string
  status: 'connected' | 'expired' | 'revoked';
  dataTypes: string[]; // e.g., ["steps", "heart_rate", "sleep"]
}

// Metadata for health data records
export interface HealthRecordMetadata {
  dataType: string; // "steps", "heart_rate", "sleep", "activity", etc.
  recordCount: number;
  dateFrom: string;
  dateTo: string;
  unit?: string; // "count", "bpm", "hours", etc.
}

// Stored health data (similar to StoredTransactionData)
export interface StoredHealthData {
  // Identification
  id: string; // Unique identifier
  requestName: string; // Human-readable name like "October Steps Data"

  // Source Info
  sourceId: string;
  sourceName: string; // "Health Connect", "Apple Health", etc.

  // Request Details
  dataTypes: string[]; // Array of data types (steps, heart_rate, etc.)
  dateFrom?: string;
  dateTo?: string;
  requestedAt: string; // ISO date string

  // File Information
  filePath: string; // Path to stored JSON file
  fileName: string; // File name
  fileSize?: number; // File size in bytes

  // Data Summary
  totalRecords: number;
  recordsMetadata: HealthRecordMetadata[]; // Breakdown by data type

  // Status
  status: 'completed' | 'failed' | 'partial';
  errorMessage?: string;

  // Monetization
  monetizationEnabled?: boolean;
  monetizationType?: 'monthly' | 'yearly' | 'one-time' | null;
  price?: number;
  currency?: 'ETH' | 'USD';
  monetizedAt?: string; // ISO date string when monetization was set

  // Blockchain Submission
  blockchainPending?: boolean; // Whether blockchain submission is in progress
  blockchainSubmitted?: boolean;
  blockchainTransactionHash?: string;
  blockchainSubmittedAt?: string;
  blockchainError?: string;

  // Transaction tracking
  soldInTransaction?: boolean; // Whether this dataset has been sold
  transactionHash?: string; // Optional blockchain transaction hash

  // For backward compatibility and full data access
  data: any; // Actual health data
}

export interface HealthDataState {
  // Connected health sources
  connectedSources: HealthSourceConnection[];

  // Current consent flow state
  isInitiatingConsent: boolean;
  isExchangingToken: boolean;
  currentConsentId: string | null;
  currentAuthorizationUrl: string | null;

  // Source management
  selectedSourceId: string | null;
  availableDataTypes: string[]; // Available data types from selected source
  isLoadingDataTypes: boolean;

  // Selected data types for data requests
  selectedDataTypes: string[];

  // Health data management
  isLoadingHealthData: boolean;
  storedHealthData: StoredHealthData[];
  isInitialized: boolean; // Track if health data has been loaded from filesystem

  // Legacy dataset support (for backward compatibility)
  datasets: StoredHealthData[]; // Alias to storedHealthData
  totalStorageUsed: number;
  selectedDatasetId: string | null;

  // Errors
  error: string | null;
}

const initialState: HealthDataState = {
  connectedSources: [],
  isInitiatingConsent: false,
  isExchangingToken: false,
  currentConsentId: null,
  currentAuthorizationUrl: null,
  selectedSourceId: null,
  availableDataTypes: [],
  isLoadingDataTypes: false,
  selectedDataTypes: [],
  isLoadingHealthData: false,
  storedHealthData: [],
  isInitialized: false,
  datasets: [], // Alias
  totalStorageUsed: 0,
  selectedDatasetId: null,
  error: null,
};

const healthDataSlice = createSlice({
  name: 'healthData',
  initialState,
  reducers: {
    // ===== Consent Flow =====
    initiateConsentStart(state) {
      state.isInitiatingConsent = true;
      state.error = null;
      state.currentConsentId = null;
      state.currentAuthorizationUrl = null;
    },
    initiateConsentSuccess(
      state,
      action: PayloadAction<{ consentId: string; authorizationUrl: string }>,
    ) {
      state.isInitiatingConsent = false;
      state.currentConsentId = action.payload.consentId;
      state.currentAuthorizationUrl = action.payload.authorizationUrl;
      state.error = null;
    },
    initiateConsentFailure(state, action: PayloadAction<string>) {
      state.isInitiatingConsent = false;
      state.error = action.payload;
      state.currentConsentId = null;
      state.currentAuthorizationUrl = null;
    },

    // Exchange token after OAuth callback
    exchangeTokenStart(state) {
      state.isExchangingToken = true;
      state.error = null;
    },
    exchangeTokenSuccess(
      state,
      action: PayloadAction<{
        sourceId: string;
        sourceName: string;
        accessToken?: string;
        expiresIn?: number;
        dataTypes: string[];
      }>,
    ) {
      state.isExchangingToken = false;
      state.error = null;

      // Calculate expiration date if provided
      const expiresAt = action.payload.expiresIn
        ? new Date(Date.now() + action.payload.expiresIn * 1000).toISOString()
        : undefined;

      // Add new source connection
      const newConnection: HealthSourceConnection = {
        sourceId: action.payload.sourceId,
        sourceName: action.payload.sourceName,
        consentId: state.currentConsentId!,
        accessToken: action.payload.accessToken,
        expiresAt,
        connectedAt: new Date().toISOString(),
        status: 'connected',
        dataTypes: action.payload.dataTypes,
      };

      // Remove existing connection with same sourceId if exists
      state.connectedSources = state.connectedSources.filter(
        (source) => source.sourceId !== action.payload.sourceId,
      );

      // Add new connection
      state.connectedSources.push(newConnection);

      // Clear current consent flow state
      state.currentConsentId = null;
      state.currentAuthorizationUrl = null;
    },
    exchangeTokenFailure(state, action: PayloadAction<string>) {
      state.isExchangingToken = false;
      state.error = action.payload;
    },

    // Clear consent flow state (e.g., when user cancels)
    clearConsentFlow(state) {
      state.currentConsentId = null;
      state.currentAuthorizationUrl = null;
      state.error = null;
    },

    // ===== Source Management =====
    removeSourceConnection(state, action: PayloadAction<string>) {
      state.connectedSources = state.connectedSources.filter(
        (source) => source.sourceId !== action.payload,
      );
      // Also remove associated health data
      state.storedHealthData = state.storedHealthData.filter(
        (data) => data.sourceId !== action.payload,
      );
      state.datasets = state.storedHealthData; // Keep alias in sync
    },

    updateSourceStatus(
      state,
      action: PayloadAction<{
        sourceId: string;
        status: 'connected' | 'expired' | 'revoked';
      }>,
    ) {
      const source = state.connectedSources.find(
        (s) => s.sourceId === action.payload.sourceId,
      );
      if (source) {
        source.status = action.payload.status;
      }
    },

    // Select source for data management
    selectSource(state, action: PayloadAction<string>) {
      state.selectedSourceId = action.payload;
      state.selectedDataTypes = [];
      const source = state.connectedSources.find(
        (s) => s.sourceId === action.payload,
      );
      state.availableDataTypes = source?.dataTypes || [];
    },

    // Fetch available data types
    fetchDataTypesStart(state) {
      state.isLoadingDataTypes = true;
      state.error = null;
    },
    fetchDataTypesSuccess(state, action: PayloadAction<string[]>) {
      state.isLoadingDataTypes = false;
      state.availableDataTypes = action.payload;
    },
    fetchDataTypesFailure(state, action: PayloadAction<string>) {
      state.isLoadingDataTypes = false;
      state.error = action.payload;
    },

    // Select data types for data request
    selectDataTypes(state, action: PayloadAction<string[]>) {
      state.selectedDataTypes = action.payload;
    },
    toggleDataType(state, action: PayloadAction<string>) {
      const dataType = action.payload;
      if (state.selectedDataTypes.includes(dataType)) {
        state.selectedDataTypes = state.selectedDataTypes.filter((t) => t !== dataType);
      } else {
        state.selectedDataTypes.push(dataType);
      }
    },
    clearDataTypeSelection(state) {
      state.selectedDataTypes = [];
    },

    // ===== Health Data Fetching =====
    fetchHealthDataStart(state) {
      state.isLoadingHealthData = true;
      state.error = null;
    },
    fetchHealthDataSuccess(state, action: PayloadAction<StoredHealthData>) {
      state.isLoadingHealthData = false;
      // Ensure array exists
      if (!state.storedHealthData) {
        state.storedHealthData = [];
      }
      // Add or update stored health data
      const existingIndex = state.storedHealthData.findIndex(
        (data) => data.id === action.payload.id,
      );
      if (existingIndex >= 0) {
        state.storedHealthData[existingIndex] = action.payload;
      } else {
        state.storedHealthData.unshift(action.payload); // Add to beginning
      }
      // Update storage calculation
      state.totalStorageUsed = state.storedHealthData.reduce(
        (total, data) => total + (data.fileSize || 0),
        0,
      );
      // Keep datasets alias in sync
      state.datasets = state.storedHealthData;
    },
    fetchHealthDataFailure(state, action: PayloadAction<string>) {
      state.isLoadingHealthData = false;
      state.error = action.payload;
    },

    // ===== Stored Health Data Management =====
    removeStoredHealthData(state, action: PayloadAction<string>) {
      const data = state.storedHealthData.find((d) => d.id === action.payload);
      if (data) {
        state.totalStorageUsed -= data.fileSize || 0;
      }
      state.storedHealthData = state.storedHealthData.filter(
        (data) => data.id !== action.payload,
      );
      state.datasets = state.storedHealthData; // Keep alias in sync
      if (state.selectedDatasetId === action.payload) {
        state.selectedDatasetId = null;
      }
    },

    // Update monetization settings
    updateMonetization(
      state,
      action: PayloadAction<{
        id: string;
        monetizationEnabled: boolean;
        monetizationType: 'monthly' | 'yearly' | 'one-time' | null;
        price: number;
        currency: 'ETH' | 'USD';
      }>,
    ) {
      const healthData = state.storedHealthData.find(
        (data) => data.id === action.payload.id,
      );
      if (healthData) {
        healthData.monetizationEnabled = action.payload.monetizationEnabled;
        healthData.monetizationType = action.payload.monetizationType;
        healthData.price = action.payload.price;
        healthData.currency = action.payload.currency;
        healthData.monetizedAt = new Date().toISOString();
      }
      // Keep datasets alias in sync
      state.datasets = state.storedHealthData;
    },

    // Update blockchain submission status
    updateBlockchainSubmission(
      state,
      action: PayloadAction<{
        id: string;
        blockchainPending?: boolean;
        blockchainSubmitted?: boolean;
        blockchainTransactionHash?: string;
        blockchainSubmittedAt?: string;
        blockchainError?: string;
      }>,
    ) {
      const healthData = state.storedHealthData.find(
        (data) => data.id === action.payload.id,
      );
      if (healthData) {
        if (action.payload.blockchainPending !== undefined) {
          healthData.blockchainPending = action.payload.blockchainPending;
        }
        if (action.payload.blockchainSubmitted !== undefined) {
          healthData.blockchainSubmitted = action.payload.blockchainSubmitted;
        }
        if (action.payload.blockchainTransactionHash !== undefined) {
          healthData.blockchainTransactionHash = action.payload.blockchainTransactionHash;
        }
        if (action.payload.blockchainSubmittedAt !== undefined) {
          healthData.blockchainSubmittedAt = action.payload.blockchainSubmittedAt;
        }
        if (action.payload.blockchainError !== undefined) {
          healthData.blockchainError = action.payload.blockchainError;
        }
      }
      // Keep datasets alias in sync
      state.datasets = state.storedHealthData;
    },

    // Mark dataset as sold in a transaction
    markDatasetAsSold(
      state,
      action: PayloadAction<{ id: string; transactionHash?: string }>,
    ) {
      const healthData = state.storedHealthData.find(
        (d) => d.id === action.payload.id,
      );
      if (healthData) {
        healthData.soldInTransaction = true;
        if (action.payload.transactionHash) {
          healthData.transactionHash = action.payload.transactionHash;
        }
      }
      // Keep datasets alias in sync
      state.datasets = state.storedHealthData;
    },

    // ===== Legacy Dataset Actions (for backward compatibility) =====
    addHealthDataset: (state, action: PayloadAction<StoredHealthData>) => {
      // Ensure arrays exist (defensive programming for Redux persist)
      if (!state.storedHealthData) {
        state.storedHealthData = [];
      }
      state.storedHealthData.unshift(action.payload);
      state.totalStorageUsed += action.payload.fileSize || 0;
      state.datasets = state.storedHealthData;
    },

    updateHealthDataset: (
      state,
      action: PayloadAction<{ id: string; updates: Partial<StoredHealthData> }>,
    ) => {
      const index = state.storedHealthData.findIndex((d) => d.id === action.payload.id);
      if (index !== -1) {
        state.storedHealthData[index] = {
          ...state.storedHealthData[index],
          ...action.payload.updates,
        };
      }
      state.datasets = state.storedHealthData;
    },

    deleteHealthDataset: (state, action: PayloadAction<string>) => {
      const data = state.storedHealthData.find((d) => d.id === action.payload);
      if (data) {
        state.totalStorageUsed -= data.fileSize || 0;
      }
      state.storedHealthData = state.storedHealthData.filter(
        (d) => d.id !== action.payload,
      );
      state.datasets = state.storedHealthData;
      if (state.selectedDatasetId === action.payload) {
        state.selectedDatasetId = null;
      }
    },

    updateDatasetPrice: (
      state,
      action: PayloadAction<{ id: string; price: number }>,
    ) => {
      const healthData = state.storedHealthData.find((d) => d.id === action.payload.id);
      if (healthData) {
        healthData.price = action.payload.price;
      }
      state.datasets = state.storedHealthData;
    },

    selectDataset: (state, action: PayloadAction<string | null>) => {
      state.selectedDatasetId = action.payload;
    },

    setTotalStorageUsed: (state, action: PayloadAction<number>) => {
      state.totalStorageUsed = action.payload;
    },

    loadHealthDatasets: (state, action: PayloadAction<StoredHealthData[]>) => {
      state.storedHealthData = action.payload;
      state.datasets = action.payload;
      state.totalStorageUsed = action.payload.reduce(
        (total, data) => total + (data.fileSize || 0),
        0,
      );
      state.isInitialized = true;
    },

    clearAllDatasets: (state) => {
      state.storedHealthData = [];
      state.datasets = [];
      state.totalStorageUsed = 0;
      state.selectedDatasetId = null;
    },

    // ===== Error Management =====
    clearError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Clear all health data on logout
    builder.addCase(logoutAction, () => initialState);
  },
});

export const {
  // Consent flow
  initiateConsentStart,
  initiateConsentSuccess,
  initiateConsentFailure,
  exchangeTokenStart,
  exchangeTokenSuccess,
  exchangeTokenFailure,
  clearConsentFlow,

  // Source management
  removeSourceConnection,
  updateSourceStatus,
  selectSource,
  fetchDataTypesStart,
  fetchDataTypesSuccess,
  fetchDataTypesFailure,
  selectDataTypes,
  toggleDataType,
  clearDataTypeSelection,

  // Health data fetching
  fetchHealthDataStart,
  fetchHealthDataSuccess,
  fetchHealthDataFailure,

  // Stored health data
  removeStoredHealthData,
  updateMonetization,
  updateBlockchainSubmission,
  markDatasetAsSold,

  // Legacy actions
  addHealthDataset,
  updateHealthDataset,
  deleteHealthDataset,
  updateDatasetPrice,
  selectDataset,
  setTotalStorageUsed,
  loadHealthDatasets,
  clearAllDatasets,

  // Error management
  clearError,
} = healthDataSlice.actions;

export default healthDataSlice.reducer;
