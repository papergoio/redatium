import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatWalletAddressShort } from '../../utils/addressFormatter';
import logo from '../../assets/logo.png';
import loginPreview from '../../assets/loginPreview.png';
import metamaskIcon from '../../assets/secondlogoMeta.png';
import './WalletConnectSuccess.css';

function WalletConnectSuccess({ walletAddress }) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handleGoToDashboard = () => {
    navigate('/');
  };

  return (
    <div className="wallet-success-page">
      {/* Left Panel - Decorative */}
      <div className="wallet-success-left">
        <img src={loginPreview} alt="Success Preview" className="success-preview-image" />
      </div>

      {/* Right Panel - Success Message */}
      <div className="wallet-success-right">
        <div className="success-form">
          {/* Redatium Logo */}
          <div className="success-brand">
            <img src={logo} alt="Redatium Logo" className="success-brand-icon" />
            <span className="success-brand-name">Redatium</span>
          </div>

          {/* Heading Card */}
          <div className="success-heading-card">
            <h2 className="success-heading">{t('wallet.success.title')}</h2>
            <p className="success-subtext">{t('wallet.success.subtitle')}</p>
          </div>

          {/* Actions Card */}
          <div className="success-actions-card">
            {/* Wallet Address Display */}
            <div className="wallet-address-display">
              <img
                src={metamaskIcon}
                alt="MetaMask"
                className="wallet-address-icon"
              />
              <span className="wallet-address-text">
                {formatWalletAddressShort(walletAddress)}
              </span>
            </div>

            {/* Go to Dashboard Button */}
            <button
              className="dashboard-btn"
              onClick={handleGoToDashboard}
            >
              {t('wallet.success.goToDashboard')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WalletConnectSuccess;
