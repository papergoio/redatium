import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MetaMaskProvider } from '@metamask/sdk-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ChannelProvider } from './contexts/ChannelContext';
import { ToastProvider } from './contexts/ToastContext';
import Layout from './components/Layout';
import Dashboard from './components/pages/Dashboard';
import BrowseUsers from './components/pages/BrowseUsers';
import Requests from './components/pages/Requests';
import ChannelManagement from './components/pages/ChannelManagement';
import WalletConnect from './components/pages/WalletConnect';
import './App.css';

// Protected Route Component
function ProtectedRoute({ children }) {
  const { isConnected } = useAuth();

  if (!isConnected) {
    return <Navigate to="/connect" replace />;
  }

  return <Layout>{children}</Layout>;
}

function AppRoutes() {
  const { isConnected } = useAuth();

  return (
    <Routes>
      <Route
        path="/connect"
        element={<WalletConnect />}
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/browse"
        element={
          <ProtectedRoute>
            <BrowseUsers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/requests"
        element={
          <ProtectedRoute>
            <Requests />
          </ProtectedRoute>
        }
      />
      <Route
        path="/channel"
        element={
          <ProtectedRoute>
            <ChannelManagement />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

function App() {
  return (
    <MetaMaskProvider
      debug={false}
      sdkOptions={{
        dappMetadata: {
          name: 'Redatium',
          url: window.location.href,
        },
        enableAnalytics: false,
      }}
    >
      <AuthProvider>
        <ToastProvider>
          <ChannelProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </ChannelProvider>
        </ToastProvider>
      </AuthProvider>
    </MetaMaskProvider>
  );
}

export default App;
