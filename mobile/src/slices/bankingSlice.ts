import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { NBGAccount, NBGCardAccount, NBGTransactionsResponse } from '../services/nbgService';
import { logoutAction } from '../core/store/actions';

export interface BankConnection {
  bankId: string;
  bankName: string;
  consentId: string;
  accessToken: string;
  expiresAt: string; // ISO date string
  connectedAt: string; // ISO date string
  status: 'connected' | 'expired' | 'revoked';
}

export interface AccountMetadata {
  resourceId: string;
  displayName?: string;
  name?: string;
  iban?: string;
  maskedPan?: string;
  type: 'bank' | 'card';
  currency?: string;
}

export interface StoredTransactionData {
  // Identification
  id: string; // Unique identifier for the stored data
  requestName: string; // Human-readable name like "Checking Account Transactions"

  // Bank and Account Info
  bankId: string;
  bankName: string;
  accountId: string; // Single account ID or 'combined' for multiple
  accountType: 'account' | 'card' | 'combined'; // Type of account
  accountsMetadata: AccountMetadata[]; // Array of accounts involved

  // Request Details
  dataType: 'transactions'; // Can be extended for other data types
  dateFrom?: string;
  dateTo?: string;
  requestedAt: string; // ISO date string

  // File Information
  filePath: string; // Path to stored JSON file
  fileName: string; // File name
  fileSize?: number; // File size in bytes

  // Data Summary
  totalTransactions: number;
  bookedTransactions?: number;
  pendingTransactions?: number;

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
  blockchainSubmitted?: boolean; // Whether data has been submitted to blockchain
  blockchainTransactionHash?: string; // Transaction hash if submitted
  blockchainSubmittedAt?: string; // ISO date string when submitted to blockchain
  blockchainError?: string; // Error message if submission failed

  // For backward compatibility and full data access
  data: any; // Actual transaction data (NBGTransactionsResponse or combined data)
}

export interface BankingState {
  // Connected banks
  connectedBanks: BankConnection[];

  // Current consent flow state
  isInitiatingConsent: boolean;
  isExchangingToken: boolean;
  currentConsentId: string | null;
  currentAuthorizationUrl: string | null;

  // Account management
  selectedBankId: string | null;
  accounts: NBGAccount[];
  cardAccounts: NBGCardAccount[];
  isLoadingAccounts: boolean;
  isLoadingCardAccounts: boolean;

  // Selected account/card for data requests
  selectedAccount: NBGAccount | null;
  selectedCardAccount: NBGCardAccount | null;

  // Transaction management
  isLoadingTransactions: boolean;
  storedTransactionData: StoredTransactionData[];

  // Errors
  error: string | null;
}

const initialState: BankingState = {
  connectedBanks: [],
  isInitiatingConsent: false,
  isExchangingToken: false,
  currentConsentId: null,
  currentAuthorizationUrl: null,
  selectedBankId: null,
  accounts: [],
  cardAccounts: [],
  isLoadingAccounts: false,
  isLoadingCardAccounts: false,
  selectedAccount: null,
  selectedCardAccount: null,
  isLoadingTransactions: false,
  storedTransactionData: [],
  error: null,
};

const bankingSlice = createSlice({
  name: 'banking',
  initialState,
  reducers: {
    // Initiate consent flow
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

    // Exchange token
    exchangeTokenStart(state) {
      state.isExchangingToken = true;
      state.error = null;
    },
    exchangeTokenSuccess(
      state,
      action: PayloadAction<{
        bankId: string;
        bankName: string;
        accessToken: string;
        expiresIn: number;
      }>,
    ) {
      state.isExchangingToken = false;
      state.error = null;

      // Calculate expiration date (expiresIn is in seconds, convert to milliseconds)
      const expiresAtMs = Date.now() + action.payload.expiresIn * 1000;
      const expiresAt = new Date(expiresAtMs);

      // Add new bank connection
      const newConnection: BankConnection = {
        bankId: action.payload.bankId,
        bankName: action.payload.bankName,
        consentId: state.currentConsentId!,
        accessToken: action.payload.accessToken,
        expiresAt: expiresAt.toISOString(),
        connectedAt: new Date().toISOString(),
        status: 'connected',
      };

      // Remove existing connection with same bankId if exists
      state.connectedBanks = state.connectedBanks.filter(
        (bank) => bank.bankId !== action.payload.bankId,
      );

      // Add new connection
      state.connectedBanks.push(newConnection);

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

    // Remove bank connection
    removeBankConnection(state, action: PayloadAction<string>) {
      state.connectedBanks = state.connectedBanks.filter(
        (bank) => bank.bankId !== action.payload,
      );
    },

    // Update bank connection status
    updateBankStatus(
      state,
      action: PayloadAction<{
        bankId: string;
        status: 'connected' | 'expired' | 'revoked';
      }>,
    ) {
      const bank = state.connectedBanks.find(
        (b) => b.bankId === action.payload.bankId,
      );
      if (bank) {
        bank.status = action.payload.status;
      }
    },

    // Clear all errors
    clearError(state) {
      state.error = null;
    },

    // Select bank for account management
    selectBank(state, action: PayloadAction<string>) {
      state.selectedBankId = action.payload;
      state.accounts = [];
      state.cardAccounts = [];
      state.selectedAccount = null;
      state.selectedCardAccount = null;
    },

    // Fetch accounts
    fetchAccountsStart(state) {
      state.isLoadingAccounts = true;
      state.error = null;
    },
    fetchAccountsSuccess(state, action: PayloadAction<NBGAccount[]>) {
      state.isLoadingAccounts = false;
      state.accounts = action.payload;
    },
    fetchAccountsFailure(state, action: PayloadAction<string>) {
      state.isLoadingAccounts = false;
      state.error = action.payload;
    },

    // Fetch card accounts
    fetchCardAccountsStart(state) {
      state.isLoadingCardAccounts = true;
      state.error = null;
    },
    fetchCardAccountsSuccess(state, action: PayloadAction<NBGCardAccount[]>) {
      state.isLoadingCardAccounts = false;
      state.cardAccounts = action.payload;
    },
    fetchCardAccountsFailure(state, action: PayloadAction<string>) {
      state.isLoadingCardAccounts = false;
      state.error = action.payload;
    },

    // Select account or card account
    selectAccount(state, action: PayloadAction<NBGAccount>) {
      state.selectedAccount = action.payload;
      state.selectedCardAccount = null; // Clear card selection
    },
    selectCardAccount(state, action: PayloadAction<NBGCardAccount>) {
      state.selectedCardAccount = action.payload;
      state.selectedAccount = null; // Clear account selection
    },
    clearSelection(state) {
      state.selectedAccount = null;
      state.selectedCardAccount = null;
    },

    // Fetch transactions
    fetchTransactionsStart(state) {
      state.isLoadingTransactions = true;
      state.error = null;
    },
    fetchTransactionsSuccess(state, action: PayloadAction<StoredTransactionData>) {
      state.isLoadingTransactions = false;
      // Add or update stored transaction data
      const existingIndex = state.storedTransactionData.findIndex(
        (data) => data.id === action.payload.id,
      );
      if (existingIndex >= 0) {
        state.storedTransactionData[existingIndex] = action.payload;
      } else {
        state.storedTransactionData.push(action.payload);
      }
    },
    fetchTransactionsFailure(state, action: PayloadAction<string>) {
      state.isLoadingTransactions = false;
      state.error = action.payload;
    },

    // Remove stored transaction data
    removeStoredTransaction(state, action: PayloadAction<string>) {
      state.storedTransactionData = state.storedTransactionData.filter(
        (data) => data.id !== action.payload,
      );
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
      const transaction = state.storedTransactionData.find(
        (data) => data.id === action.payload.id,
      );
      if (transaction) {
        transaction.monetizationEnabled = action.payload.monetizationEnabled;
        transaction.monetizationType = action.payload.monetizationType;
        transaction.price = action.payload.price;
        transaction.currency = action.payload.currency;
        transaction.monetizedAt = new Date().toISOString();
      }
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
      const transaction = state.storedTransactionData.find(
        (data) => data.id === action.payload.id,
      );
      if (transaction) {
        if (action.payload.blockchainPending !== undefined) {
          transaction.blockchainPending = action.payload.blockchainPending;
        }
        if (action.payload.blockchainSubmitted !== undefined) {
          transaction.blockchainSubmitted = action.payload.blockchainSubmitted;
        }
        if (action.payload.blockchainTransactionHash !== undefined) {
          transaction.blockchainTransactionHash = action.payload.blockchainTransactionHash;
        }
        if (action.payload.blockchainSubmittedAt !== undefined) {
          transaction.blockchainSubmittedAt = action.payload.blockchainSubmittedAt;
        }
        if (action.payload.blockchainError !== undefined) {
          transaction.blockchainError = action.payload.blockchainError;
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logoutAction, () => initialState);
  },
});

export const {
  initiateConsentStart,
  initiateConsentSuccess,
  initiateConsentFailure,
  exchangeTokenStart,
  exchangeTokenSuccess,
  exchangeTokenFailure,
  clearConsentFlow,
  removeBankConnection,
  updateBankStatus,
  clearError,
  selectBank,
  fetchAccountsStart,
  fetchAccountsSuccess,
  fetchAccountsFailure,
  fetchCardAccountsStart,
  fetchCardAccountsSuccess,
  fetchCardAccountsFailure,
  selectAccount,
  selectCardAccount,
  clearSelection,
  fetchTransactionsStart,
  fetchTransactionsSuccess,
  fetchTransactionsFailure,
  removeStoredTransaction,
  updateMonetization,
  updateBlockchainSubmission,
} = bankingSlice.actions;

export default bankingSlice.reducer;
