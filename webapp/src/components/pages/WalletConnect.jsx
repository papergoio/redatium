import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import WalletConnectLoading from './WalletConnectLoading';
import WalletConnectSuccess from './WalletConnectSuccess';
import WalletConnectRegistration from './WalletConnectRegistration';
import logo from '../../assets/logo.png';
import loginPreview from '../../assets/loginPreview.png';
import metamaskIcon from '../../assets/metamaskLogo.png';
import './WalletConnect.css';

function WalletConnect() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { connect, isConnected, isRegistering } = useAuth();
  const [error, setError] = useState(null);
  const [connectionPhase, setConnectionPhase] = useState('idle'); // idle, loading, registering, success
  const [connectedAddress, setConnectedAddress] = useState(null);
  const isConnectingRef = useRef(false);

  // Only redirect to dashboard if user is already authenticated on page load (not during connection flow)
  useEffect(() => {
    // Only redirect if:
    // 1. Already connected (from localStorage)
    // 2. In idle phase (not connecting)
    // 3. NOT in the middle of a connection attempt
    if (isConnected && connectionPhase === 'idle' && !isConnectingRef.current) {
      navigate('/');
    }
  }, [isConnected, connectionPhase, navigate]);

  const handleConnect = async () => {
    setError(null);

    // Mark that connection is in progress (synchronous - prevents race conditions)
    isConnectingRef.current = true;

    // Show loading screen
    setConnectionPhase('loading');

    // Attempt to connect (includes registration check)
    const result = await connect();

    if (result.success) {
      setConnectedAddress(result.address);

      if (result.needsRegistration) {
        setConnectionPhase('registering');
      } else {
        setConnectionPhase('success');
      }
    } else {
      // Connection failed
      setConnectionPhase('idle'); // Return to initial screen
      setError(result.error || 'Failed to connect wallet');
      isConnectingRef.current = false; // Reset flag on failure
    }
  };

  // Show registration screen
  if (connectionPhase === 'registering') {
    return (
      <WalletConnectRegistration
        walletAddress={connectedAddress}
        onComplete={() => setConnectionPhase('success')}
      />
    );
  }

  // Show loading screen
  if (connectionPhase === 'loading') {
    return <WalletConnectLoading isRegistering={isRegistering} />;
  }

  // Show success screen
  if (connectionPhase === 'success') {
    return <WalletConnectSuccess walletAddress={connectedAddress} />;
  }

  return (
    <div className="wallet-connect-page">
      {/* Left Panel - Decorative */}
      <div className="wallet-connect-left">
        <img src={loginPreview} alt="Login Preview" className="login-preview-image" />
      </div>

      {/* Right Panel - Login Form */}
      <div className="wallet-connect-right">
        <div className="login-form">
          {/* Redatium Logo */}
          <div className="brand">
            <img src={logo} alt="Redatium Logo" className="brand-icon" />
            <span className="brand-name">Redatium</span>
          </div>

          {/* Heading */}
          <div className="heading-card">
            <h2 className="form-heading">{t('wallet.connect.title')}</h2>
            <p className="form-subtext">{t('wallet.connect.subtitle')}</p>
          </div>

          {/* Actions Card */}
          <div className="actions-card">
            {/* Wallet Options */}
            <div className="wallet-options">
              <button className="wallet-option" disabled>
                <img
                  src={metamaskIcon}
                  alt="MetaMask"
                  className="wallet-icon"
                />
                <span>{t('wallet.connect.metamask')}</span>
              </button>
            </div>

            {/* Error Message */}
            {error && (
              <div className="error-message">
                {error}
              </div>
            )}

            {/* Connect Button */}
            <button
              className="connect-btn"
              onClick={handleConnect}
            >
              {t('wallet.connect.connectButton')}
            </button>

            {/* Terms and Privacy */}
            <p className="legal-text">
              {t('wallet.connect.termsPrefix')}{' '}
              <a href="#" className="legal-link">{t('wallet.connect.termsLink')}</a> {t('wallet.connect.termsAnd')}{' '}
              <a href="#" className="legal-link">{t('wallet.connect.privacyLink')}</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WalletConnect;
