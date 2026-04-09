import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {getWebTorrentSeeder} from '../services/WebTorrentSeeder';
import ChannelService from '../services/ChannelService';
import DataSharingRequestService from '../services/DataSharingRequestService';
import stateChannelEngine, {
  StateChannelEngine,
  ChannelState,
  StateType,
} from '../services/StateChannelEngine';


/**
 * Transfer session — tracks an active state-channel-based data transfer.
 * Replaces the old SeedingSession model.
 */
export interface TransferSession {
  requestId: string;
  channelId: string | null;
  magnetUri: string;
  fileName: string;
  fileSize: number;
  status: 'seeding' | 'completed' | 'terminated' | 'error';
  startTime: number;
  peerCount: number;
  chunksCompleted: number;
  totalChunks: number;
  buyerBalance: string;
  sellerBalance: string;
  error?: string;
}

/** Backward-compatible alias */
export type SeedingSession = TransferSession;

interface TransferContextType {
  activeSessions: TransferSession[];
  startSeeding: (session: {
    requestId: string;
    magnetUri: string;
    fileName: string;
    fileSize: number;
    channelId?: string;
    totalChunks?: number;
  }) => Promise<void>;
  stopSeeding: (requestId: string) => Promise<void>;
  getSeedingStatus: (requestId: string) => TransferSession | undefined;
  getTransferProgress: (requestId: string) => { chunksCompleted: number; totalChunks: number; percent: number } | null;
}

const TransferContext = createContext<TransferContextType | undefined>(undefined);

const STORAGE_KEY = '@redatium:transfer_sessions';
const POLL_INTERVAL = 10000;

export const TransferProvider: React.FC<{children: ReactNode}> = ({children}) => {
  const [activeSessions, setActiveSessions] = useState<TransferSession[]>([]);
  const seederRef = useRef(getWebTorrentSeeder());
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const statusIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const engineRef = useRef<StateChannelEngine>(stateChannelEngine);

  // Load persisted sessions on mount
  useEffect(() => {
    loadPersistedSessions();
  }, []);

  // Save sessions to AsyncStorage whenever they change
  useEffect(() => {
    persistSessions(activeSessions);
  }, [activeSessions]);

  // Subscribe to engine events for progress tracking
  useEffect(() => {
    const engine = engineRef.current;

    const onChunkSent = (data: { chunk: any; signedState: any }) => {
      const state: ChannelState = data.signedState.state;
      updateSessionFromEngineState(state);
    };

    const onChunkReceived = (data: { chunk: any; ackState: any }) => {
      const state: ChannelState = data.ackState.state;
      updateSessionFromEngineState(state);
    };

    const onPaymentAcked = (data: { ackState: any; isComplete: boolean }) => {
      const state: ChannelState = data.ackState.state;
      updateSessionFromEngineState(state);

      if (data.isComplete) {
        const channelId = engine.getChannelId();
        if (channelId) {
          markSessionCompleteByChannelId(channelId);
        }
      }
    };

    const onChannelConcluded = () => {
      const channelId = engine.getChannelId();
      if (channelId) {
        markSessionTerminatedByChannelId(channelId);
      }
    };

    engine.on('chunkSent', onChunkSent);
    engine.on('chunkReceived', onChunkReceived);
    engine.on('paymentAcked', onPaymentAcked);
    engine.on('channelConcluded', onChannelConcluded);

    return () => {
      engine.off('chunkSent', onChunkSent);
      engine.off('chunkReceived', onChunkReceived);
      engine.off('paymentAcked', onPaymentAcked);
      engine.off('channelConcluded', onChannelConcluded);
    };
  }, []);

  // Start/stop polling based on active sessions
  useEffect(() => {
    if (activeSessions.some(s => s.status === 'seeding')) {
      startCompletionPolling();
      startStatusPolling();
    } else {
      stopCompletionPolling();
      stopStatusPolling();
    }

    return () => {
      stopCompletionPolling();
      stopStatusPolling();
    };
  }, [activeSessions.length]);

  /**
   * Update a session's chunk progress from an engine state.
   */
  const updateSessionFromEngineState = (state: ChannelState) => {
    setActiveSessions(prev =>
      prev.map(session => {
        if (session.channelId === state.channelId) {
          return {
            ...session,
            chunksCompleted: state.chunkIndex,
            buyerBalance: state.buyerBalance,
            sellerBalance: state.sellerBalance,
          };
        }
        return session;
      }),
    );
  };

  const markSessionCompleteByChannelId = (channelId: string) => {
    setActiveSessions(prev =>
      prev.map(session =>
        session.channelId === channelId
          ? { ...session, status: 'completed' as const }
          : session,
      ),
    );

    // Auto-cleanup after delay
    setTimeout(() => {
      setActiveSessions(prev => prev.filter(s => s.channelId !== channelId));
    }, 5000);
  };

  const markSessionTerminatedByChannelId = (channelId: string) => {
    setActiveSessions(prev =>
      prev.map(session =>
        session.channelId === channelId
          ? { ...session, status: 'terminated' as const }
          : session,
      ),
    );

    // Auto-cleanup after delay
    setTimeout(() => {
      setActiveSessions(prev => prev.filter(s => s.channelId !== channelId));
    }, 5000);
  };

  const loadPersistedSessions = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const sessions = JSON.parse(stored) as TransferSession[];
        const active = sessions.filter(s => s.status === 'seeding');
        console.log('[TransferContext] Loaded persisted sessions:', active.length, '(filtered from', sessions.length, ')');
        setActiveSessions(active);
      }
    } catch (error) {
      console.error('[TransferContext] Failed to load persisted sessions:', error);
    }
  };

  const persistSessions = async (sessions: TransferSession[]) => {
    try {
      const toStore = sessions.filter(s => s.status === 'seeding');
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
    } catch (error) {
      console.error('[TransferContext] Failed to persist sessions:', error);
    }
  };

  const startCompletionPolling = () => {
    if (pollIntervalRef.current) return;
    console.log('[TransferContext] Starting completion polling');
    pollIntervalRef.current = setInterval(async () => {
      await checkAllSessionsForCompletion();
    }, POLL_INTERVAL);
  };

  const stopCompletionPolling = () => {
    if (pollIntervalRef.current) {
      console.log('[TransferContext] Stopping completion polling');
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  };

  const startStatusPolling = () => {
    if (statusIntervalRef.current) return;
    console.log('[TransferContext] Starting status polling');
    statusIntervalRef.current = setInterval(() => {
      updatePeerCounts();
    }, 1000);
  };

  const stopStatusPolling = () => {
    if (statusIntervalRef.current) {
      console.log('[TransferContext] Stopping status polling');
      clearInterval(statusIntervalRef.current);
      statusIntervalRef.current = null;
    }
  };

  const updatePeerCounts = () => {
    const status = seederRef.current.getStatus();
    setActiveSessions(prevSessions =>
      prevSessions.map(session => ({
        ...session,
        peerCount: status.numPeers,
      })),
    );
  };

  const checkAllSessionsForCompletion = async () => {
    const sessionsToCheck = activeSessions.filter(s => s.status === 'seeding');

    for (const session of sessionsToCheck) {
      try {
        const purchase = await ChannelService.getPurchaseById(session.requestId);
        if (purchase && purchase.status === 'Completed') {
          console.log('[TransferContext] Purchase completed, stopping seeding for:', session.requestId);
          await stopSeeding(session.requestId);
          continue;
        }
      } catch {
        // Not a VirtualEscrow purchase -- try DataSharingRequest
      }

      try {
        const request = await DataSharingRequestService.getRequestById(session.requestId);
        if (request && (request.status === 'completed' || request.transferStatus === 'completed')) {
          console.log('[TransferContext] DataSharingRequest completed, stopping seeding for:', session.requestId);
          await stopSeeding(session.requestId);
        }
      } catch {
        // Request not found -- ignore
      }
    }
  };

  /**
   * Start a new transfer session.
   */
  const startSeeding = async (session: {
    requestId: string;
    magnetUri: string;
    fileName: string;
    fileSize: number;
    channelId?: string;
    totalChunks?: number;
  }): Promise<void> => {
    console.log('[TransferContext] Starting transfer session:', session.requestId);

    // Resolve channelId from engine if not provided
    const channelId = session.channelId || engineRef.current.getChannelId() || null;
    const channel = engineRef.current.getChannel();
    const totalChunks = session.totalChunks || channel?.totalChunks || 0;

    const newSession: TransferSession = {
      requestId: session.requestId,
      channelId,
      magnetUri: session.magnetUri,
      fileName: session.fileName,
      fileSize: session.fileSize,
      status: 'seeding',
      startTime: Date.now(),
      peerCount: 0,
      chunksCompleted: 0,
      totalChunks,
      buyerBalance: channel?.totalPrice || '0',
      sellerBalance: '0',
    };

    setActiveSessions(prev => [...prev, newSession]);
  };

  /**
   * Stop a transfer session.
   */
  const stopSeeding = async (requestId: string): Promise<void> => {
    console.log('[TransferContext] Stopping transfer session:', requestId);

    if (activeSessions.filter(s => s.status === 'seeding').length <= 1) {
      seederRef.current.stopSeeding();
    }

    setActiveSessions(prev =>
      prev.map(session =>
        session.requestId === requestId
          ? { ...session, status: 'completed' as const }
          : session,
      ),
    );

    // Remove completed session after delay
    setTimeout(() => {
      setActiveSessions(prev =>
        prev.filter(session => session.requestId !== requestId),
      );
    }, 3000);
  };

  /**
   * Get transfer status for a specific request (backward-compatible).
   */
  const getSeedingStatus = (requestId: string): TransferSession | undefined => {
    return activeSessions.find(session => session.requestId === requestId);
  };

  /**
   * Get chunk progress for a specific request.
   */
  const getTransferProgress = (requestId: string): { chunksCompleted: number; totalChunks: number; percent: number } | null => {
    const session = activeSessions.find(s => s.requestId === requestId);
    if (!session || session.totalChunks === 0) return null;
    return {
      chunksCompleted: session.chunksCompleted,
      totalChunks: session.totalChunks,
      percent: Math.round((session.chunksCompleted / session.totalChunks) * 100),
    };
  };

  const value: TransferContextType = {
    activeSessions,
    startSeeding,
    stopSeeding,
    getSeedingStatus,
    getTransferProgress,
  };

  return (
    <TransferContext.Provider value={value}>
      {children}
    </TransferContext.Provider>
  );
};

/**
 * Hook to use the Transfer context
 */
export const useTransfer = (): TransferContextType => {
  const context = useContext(TransferContext);
  if (!context) {
    throw new Error('useTransfer must be used within a TransferProvider');
  }
  return context;
};
