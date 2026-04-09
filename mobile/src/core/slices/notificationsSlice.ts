import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { logoutAction } from '../store/actions';
import { Notification } from '../../services/NotificationService';

interface NotificationsState {
  items: Notification[];
  loading: boolean;
  error: string | null;
  lastFetchTime: string | null;
  unreadCount: number;
}

const initialState: NotificationsState = {
  items: [],
  loading: false,
  error: null,
  lastFetchTime: null,
  unreadCount: 0,
};

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    fetchNotificationsStart: (state) => {
      state.loading = true;
      state.error = null;
    },
    fetchNotificationsSuccess: (state, action: PayloadAction<Notification[]>) => {
      state.items = action.payload;
      state.loading = false;
      state.error = null;
      state.lastFetchTime = new Date().toISOString();
      // Calculate unread count
      state.unreadCount = action.payload.filter(n => !n.read).length;
    },
    fetchNotificationsFailure: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    markNotificationAsRead: (state, action: PayloadAction<string>) => {
      const notification = state.items.find(n => n.id === action.payload);
      if (notification && !notification.read) {
        notification.read = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },
    markAllAsRead: (state) => {
      state.items.forEach(n => {
        n.read = true;
      });
      state.unreadCount = 0;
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
  fetchNotificationsStart,
  fetchNotificationsSuccess,
  fetchNotificationsFailure,
  markNotificationAsRead,
  markAllAsRead,
  clearError,
} = notificationsSlice.actions;

export default notificationsSlice.reducer;
