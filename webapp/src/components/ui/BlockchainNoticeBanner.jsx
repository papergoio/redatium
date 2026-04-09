import { useTranslation } from 'react-i18next';
import './BlockchainNoticeBanner.css';

function BlockchainNoticeBanner() {
  const { t } = useTranslation();

  return (
    <div className="blockchain-notice-banner">
      <div className="blockchain-notice-content">
        <div className="blockchain-notice-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
            <path d="M12 8V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <circle cx="12" cy="16" r="1" fill="currentColor"/>
          </svg>
        </div>
        <p className="blockchain-notice-text">
          {t('blockchainNotice.message', 'All requests need some time to process in the blockchain. Please wait at least 10 minutes before retrying any operation.')}
        </p>
      </div>
    </div>
  );
}

export default BlockchainNoticeBanner;
