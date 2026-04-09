import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import './TopBar.css';
import { useAuth } from '../../contexts/AuthContext';
import { formatWalletAddressShort } from '../../utils/addressFormatter';

/**
 * TopBar Component
 * Shared header across Dashboard and Browse Users pages
 * Contains: Search input, notification bell icon, user ID display, optional Request Data button
 */
function TopBar({
  onSearch,
  showRequestDataButton = false,
  onRequestData
}) {
  const { t } = useTranslation();
  const [searchValue, setSearchValue] = useState('');
  const { walletAddress } = useAuth();

  const handleSearchChange = (e) => {
    setSearchValue(e.target.value);
    if (onSearch) {
      onSearch(e.target.value);
    }
  };

  return (
    <div className="top-bar">
      <div className="top-bar-search">
        <input
          type="text"
          className="search-input"
          placeholder={t('topBar.searchPlaceholder')}
          value={searchValue}
          onChange={handleSearchChange}
        />
        <button className="search-icon-btn">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M9 17C13.4183 17 17 13.4183 17 9C17 4.58172 13.4183 1 9 1C4.58172 1 1 4.58172 1 9C1 13.4183 4.58172 17 9 17Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M19 19L14.65 14.65" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      </div>

      <div className="top-bar-actions">
        <button className="notification-btn" aria-label={t('topBar.notifications')}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M18 8C18 6.4087 17.3679 4.88258 16.2426 3.75736C15.1174 2.63214 13.5913 2 12 2C10.4087 2 8.88258 2.63214 7.75736 3.75736C6.63214 4.88258 6 6.4087 6 8C6 15 3 17 3 17H21C21 17 18 15 18 8Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M13.73 21C13.5542 21.3031 13.3019 21.5547 12.9982 21.7295C12.6946 21.9044 12.3504 21.9965 12 21.9965C11.6496 21.9965 11.3054 21.9044 11.0018 21.7295C10.6982 21.5547 10.4458 21.3031 10.27 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        <div className="user-id">{formatWalletAddressShort(walletAddress)}</div>

        {showRequestDataButton && (
          <button className="request-data-btn" onClick={onRequestData}>
            {t('topBar.requestData')}
          </button>
        )}
      </div>
    </div>
  );
}

export default TopBar;
