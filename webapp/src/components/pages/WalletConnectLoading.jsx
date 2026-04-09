import { useTranslation } from 'react-i18next';
import logo from '../../assets/logo.png';
import loginPreview from '../../assets/loginPreview.png';
import metamaskIcon from '../../assets/metamaskLogo.png';
import './WalletConnectLoading.css';

function WalletConnectLoading({ isRegistering = false }) {
  const { t } = useTranslation();

  return (
    <div className="wallet-loading-page">
      {/* Left Panel - Image with Purple Overlay */}
      <div className="wallet-loading-left">
        <img src={loginPreview} alt="Login Preview" className="loading-preview-image" />
        <div className="loading-purple-overlay"></div>
      </div>

      {/* Right Panel - Form with Loading Modal */}
      <div className="wallet-loading-right">
        <div className="loading-form">
          {/* Redatium Logo */}
          <div className="loading-brand">
            <img src={logo} alt="Redatium Logo" className="loading-brand-icon" />
            <span className="loading-brand-name">Redatium</span>
          </div>

          {/* Heading */}
          <div className="loading-heading-card">
            <h2 className="loading-form-heading">{t('wallet.connect.title')}</h2>
            <p className="loading-form-subtext">{t('wallet.connect.subtitle')}</p>
          </div>

          {/* Actions Card - Dimmed */}
          <div className="loading-actions-card">
            {/* Wallet Options */}
            <div className="loading-wallet-options">
              <button className="loading-wallet-option" disabled>
                <img
                  src={metamaskIcon}
                  alt="MetaMask"
                  className="loading-wallet-icon"
                />
                <span>{t('wallet.connect.metamask')}</span>
              </button>
            </div>

            {/* Connect Button - Disabled */}
            <button className="loading-connect-btn" disabled>
              {t('wallet.connect.connectButton')}
            </button>

            {/* Terms and Privacy */}
            <p className="loading-legal-text">
              {t('wallet.connect.termsPrefix')}{' '}
              <a href="#" className="loading-legal-link">{t('wallet.connect.termsLink')}</a> {t('wallet.connect.termsAnd')}{' '}
              <a href="#" className="loading-legal-link">{t('wallet.connect.privacyLink')}</a>
            </p>
          </div>
        </div>

        {/* Loading Modal Overlay */}
        <div className="loading-modal">
          <div className="loading-dots">
            <span className="dot"></span>
            <span className="dot"></span>
            <span className="dot"></span>
          </div>
          <p className="loading-text">
            {isRegistering ? 'Registering your account...' : t('wallet.loading.title')}
          </p>
          {isRegistering && (
            <p className="loading-subtext" style={{ marginTop: '8px', fontSize: '13px', opacity: 0.8 }}>
              Please approve the transaction in MetaMask
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default WalletConnectLoading;
