/**
 * Requests Slice
 * Manages processing state for data sharing requests during blockchain confirmation
 */

import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {RootState} from '../../../core/store';

// 2 minutes in milliseconds
const PROCESSING_TIMEOUT_MS = 2 * 60 * 1000;

export type ProcessingRequest = {
  requestId: string;
  transactionHash: string;
  startTime: number; // Unix timestamp in ms
  expiresAt: number; // Unix timestamp in ms
  action: 'approved' | 'rejected';
};

type ProcessingRequestsMap = {
  [requestId: string]: ProcessingRequest;
};

interface RequestsState {
  processingRequests: ProcessingRequestsMap;
}

const initialState: RequestsState = {
  processingRequests: {},
};

const requestsSlice = createSlice({
  name: 'requests',
  initialState,
  reducers: {
    /**
     * Add a request to processing state
     */
    addProcessingRequest: (
      state,
      action: PayloadAction<{
        requestId: string;
        transactionHash: string;
        action: 'approved' | 'rejected';
      }>,
    ) => {
      const {requestId, transactionHash, action: requestAction} = action.payload;
      const now = Date.now();
      const expiresAt = now + PROCESSING_TIMEOUT_MS;

      state.processingRequests[requestId] = {
        requestId,
        transactionHash,
        startTime: now,
        expiresAt,
        action: requestAction,
      };

      console.log(
        `[RequestsSlice] Added processing request: ${requestId} (${requestAction}) - expires at ${new Date(expiresAt).toLocaleTimeString()}`,
      );
    },

    /**
     * Remove a request from processing state
     */
    removeProcessingRequest: (state, action: PayloadAction<string>) => {
      const requestId = action.payload;
      if (state.processingRequests[requestId]) {
        delete state.processingRequests[requestId];
        console.log(`[RequestsSlice] Removed processing request: ${requestId}`);
      }
    },

    /**
     * Clear all expired processing requests
     */
    clearExpiredRequests: state => {
      const now = Date.now();
      let clearedCount = 0;

      Object.keys(state.processingRequests).forEach(requestId => {
        if (state.processingRequests[requestId].expiresAt <= now) {
          delete state.processingRequests[requestId];
          clearedCount++;
        }
      });

      if (clearedCount > 0) {
        console.log(
          `[RequestsSlice] Cleared ${clearedCount} expired processing requests`,
        );
      }
    },

    /**
     * Clear all processing requests (for debugging or logout)
     */
    clearAllProcessingRequests: state => {
      const count = Object.keys(state.processingRequests).length;
      state.processingRequests = {};
      console.log(`[RequestsSlice] Cleared all ${count} processing requests`);
    },
  },
});

// Actions
export const {
  addProcessingRequest,
  removeProcessingRequest,
  clearExpiredRequests,
  clearAllProcessingRequests,
} = requestsSlice.actions;

// Selectors
export const selectProcessingRequests = (state: RootState) =>
  state.requests.processingRequests;

export const selectIsRequestProcessing = (requestId: string) => (state: RootState) => {
  const processingRequest = state.requests.processingRequests[requestId];
  if (!processingRequest) {
    return false;
  }

  // Check if expired
  const now = Date.now();
  if (processingRequest.expiresAt <= now) {
    return false;
  }

  return true;
};

export const selectRequestProcessingState = (requestId: string) => (state: RootState) => {
  const processingRequest = state.requests.processingRequests[requestId];
  if (!processingRequest) {
    return null;
  }

  // Check if expired
  const now = Date.now();
  if (processingRequest.expiresAt <= now) {
    return null;
  }

  // Calculate time remaining in seconds
  const timeRemainingMs = processingRequest.expiresAt - now;
  const timeRemainingSeconds = Math.ceil(timeRemainingMs / 1000);

  return {
    action: processingRequest.action,
    transactionHash: processingRequest.transactionHash,
    timeRemainingSeconds,
    expiresAt: processingRequest.expiresAt,
  };
};

// Reducer
export default requestsSlice.reducer;
