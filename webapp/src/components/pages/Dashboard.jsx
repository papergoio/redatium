import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DatasetService from '../../services/DatasetService';
import DataTransactionService from '../../services/DataTransactionService';
import DataSharingRequestService from '../../services/DataSharingRequestService';
import config from '../../config/env';
import TopBar from '../ui/TopBar';
import StatusBadge from '../ui/StatusBadge';
import DataLobbyModal from '../ui/DataLobbyModal';
import './Dashboard.css';

function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [datasets, setDatasets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [sharingRequests, setSharingRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [error, setError] = useState(null);
  const [selectedDataType, setSelectedDataType] = useState(null);
  const [isLobbyOpen, setIsLobbyOpen] = useState(false);

  // Filter states for Recent Activity
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch dataset types and transactions on component mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // Fetch dataset types (for data consumers - they don't own datasets, they buy them)
        const datasetTypesData = await DatasetService.getDatasetTypes();
        // Ensure datasetTypesData is an array
        setDatasets(Array.isArray(datasetTypesData) ? datasetTypesData : []);

        // Fetch recent activity (top 20 transactions)
        const transactionsData = await DataTransactionService.getRecentActivity();
        // Ensure transactionsData is an array
        setTransactions(Array.isArray(transactionsData) ? transactionsData : []);

        setError(null);
      } catch (err) {
        console.error('Failed to fetch data:', err);
        setError(err.message || 'Failed to load data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Fetch data sharing requests
  useEffect(() => {
    const fetchSharingRequests = async () => {
      try {
        setLoadingRequests(true);
        console.log('Fetching data sharing requests...');
        const requests = await DataSharingRequestService.getAllRequests();
        console.log('Received sharing requests:', requests);
        // Store all requests - we'll filter them when displaying in the lobby
        setSharingRequests(Array.isArray(requests) ? requests : []);
        console.log('Sharing requests state updated:', Array.isArray(requests) ? requests.length : 0, 'requests');
      } catch (err) {
        console.error('Failed to fetch sharing requests:', err);
        console.error('Error details:', err.message, err.stack);
        // Don't show error to user for sharing requests - they're optional
      } finally {
        setLoadingRequests(false);
      }
    };

    fetchSharingRequests();
  }, []);

  const handleSearch = (searchValue) => {
    setSearchTerm(searchValue);
  };

  const handleRequestData = () => {
    navigate('/browse');
  };

  // Get count of pending requests for a specific data type
  const getPendingCount = (dataType) => {
    if (!sharingRequests || sharingRequests.length === 0) {
      return 0;
    }

    return sharingRequests.filter(request => {
      const typeMatches = request.datasetType === dataType;
      const isPending = request.status === 'pending';
      return typeMatches && isPending;
    }).length;
  };

  // Process lobby data from API - filter sharing requests by dataset type
  const getLobbyData = (dataType) => {
    if (!sharingRequests || sharingRequests.length === 0) {
      return [];
    }

    console.log('[getLobbyData] Filtering for dataType:', dataType);
    console.log('[getLobbyData] All sharing requests:', sharingRequests);

    // Filter and map sharing requests for the selected data type
    // Show ALL requests (pending, approved, denied, cancelled) for this type
    const filtered = sharingRequests
      .filter(request => {
        // Only include if dataset type matches (from joined data)
        const typeMatches = request.datasetType === dataType;

        console.log(`[getLobbyData] Request ${request.id}:`, {
          datasetType: request.datasetType,
          datasetName: request.datasetName,
          status: request.status,
          typeMatches,
          included: typeMatches
        });

        return typeMatches;
      })
      .map(request => {
        return {
          id: request.id,
          requestId: request.id, // Keep request ID for API calls
          ownerId: request.ownerId, // Owner ID for transfers
          datasetId: request.datasetId, // Dataset ID for transfers
          user: truncateWalletAddress(request.ownerUsername) || `#${request.ownerId.substring(0, 8)}` || 'Unknown', // Show truncated data owner username
          price: request.price || 0, // Get price from joined MonetizationSettings table
          dataType: request.datasetName || 'Unknown',
          status: request.status // Show actual status from API
        };
      });

    console.log('[getLobbyData] Filtered results:', filtered);
    return filtered;
  };

  const handleCardClick = (dataType) => {
    console.log('Card clicked:', dataType);
    console.log('Total sharing requests:', sharingRequests.length);
    console.log('Total datasets:', datasets.length);
    const lobbyData = getLobbyData(dataType);
    console.log('Lobby data for', dataType, ':', lobbyData);
    setSelectedDataType(dataType);
    setIsLobbyOpen(true);
  };

  const handleCloseLobby = () => {
    setIsLobbyOpen(false);
    setSelectedDataType(null);
  };

  const handleTransferComplete = async () => {
    console.log('[Dashboard] Transfer complete, refreshing data...');
    try {
      // Refresh sharing requests to update lobby data
      const requests = await DataSharingRequestService.getAllRequests();
      setSharingRequests(Array.isArray(requests) ? requests : []);

      // Refresh recent activity
      const transactionsData = await DataTransactionService.getRecentActivity();
      setTransactions(Array.isArray(transactionsData) ? transactionsData : []);

      console.log('[Dashboard] Data refreshed successfully');
    } catch (err) {
      console.error('[Dashboard] Failed to refresh data:', err);
    }
  };

  // Helper function to truncate wallet address
  const truncateWalletAddress = (address) => {
    if (!address) return 'Unknown';
    // If it's a wallet address (starts with 0x), truncate it
    if (address.startsWith('0x') && address.length > 10) {
      return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
    }
    // If it's a GUID, show truncated version
    if (address.length > 10 && address.includes('-')) {
      return `#${address.substring(0, 8)}`;
    }
    return address;
  };

  // Combine transactions and requests for Recent Activity
  const getCombinedActivity = () => {
    const combinedActivity = [];

    // Add transactions
    if (transactions && transactions.length > 0) {
      transactions.forEach(transaction => {
        combinedActivity.push({
          id: transaction.id,
          type: 'transaction',
          user: truncateWalletAddress(transaction.sellerUsername) || `#${transaction.sellerId?.substring(0, 8)}`,
          price: transaction.amount,
          dataType: transaction.datasetType || 'Unknown',
          status: transaction.status,
          created: transaction.created
        });
      });
    }

    // Add requests
    if (sharingRequests && sharingRequests.length > 0) {
      sharingRequests.forEach(request => {
        combinedActivity.push({
          id: request.id,
          type: 'request',
          user: truncateWalletAddress(request.ownerUsername) || `#${request.ownerId?.substring(0, 8)}`,
          price: request.price || 0,
          dataType: request.datasetName || request.datasetType || 'Unknown',
          status: request.status,
          created: request.created
        });
      });
    }

    // Sort by created timestamp (descending - newest first)
    combinedActivity.sort((a, b) => new Date(b.created) - new Date(a.created));

    // Return top 20 items
    return combinedActivity.slice(0, 20);
  };

  // Filter the combined activity based on search
  const getFilteredActivity = () => {
    let filtered = getCombinedActivity();

    // Filter by search term
    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      filtered = filtered.filter(activity =>
        activity.user.toLowerCase().includes(lowerSearch) ||
        activity.dataType.toLowerCase().includes(lowerSearch) ||
        activity.status.toLowerCase().includes(lowerSearch)
      );
    }

    return filtered;
  };

  const recentActivity = getFilteredActivity();

  return (
    <div className="dashboard">
      {/* Top Bar */}
      <TopBar
        onSearch={handleSearch}
        showRequestDataButton={true}
        onRequestData={handleRequestData}
      />

      {/* Page Title */}
      <h1 className="page-title">{t('dashboard.title')}</h1>

      {/* Datasets Cards */}
      {error && (
        <div className="error-message" style={{
          padding: '1rem',
          backgroundColor: 'var(--error-bg, #fee)',
          color: 'var(--error-text, #c00)',
          borderRadius: '8px',
          marginBottom: '1rem'
        }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          {t('dashboard.loading')}
        </div>
      ) : datasets.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
          {t('dashboard.noDatasets')}
        </div>
      ) : (
        <div className="stats-grid">
          {datasets.map((datasetType) => {
            const pendingCount = getPendingCount(datasetType.name);
            return (
              <div
                key={datasetType.id}
                className="stat-card"
                onClick={() => handleCardClick(datasetType.name)}
              >
                <div className="stat-icon-wrapper">
                  {datasetType.machineName === 'financial_data' || datasetType.name?.toLowerCase().includes('financial') ? (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M21 8H3M21 12H3M16 16H3M21 4H3C1.89543 4 1 4.89543 1 6V18C1 19.1046 1.89543 20 3 20H21C22.1046 20 23 19.1046 23 18V6C23 4.89543 22.1046 4 21 4Z" stroke="#5B4FE5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  ) : datasetType.machineName === 'health_data' || datasetType.name?.toLowerCase().includes('health') ? (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M10 2H14V10H22V14H14V22H10V14H2V10H10V2Z" stroke="#5B4FE5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  ) : (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M20 7H4C2.89543 7 2 7.89543 2 9V19C2 20.1046 2.89543 21 4 21H20C21.1046 21 22 20.1046 22 19V9C22 7.89543 21.1046 7 20 7Z" stroke="#5B4FE5" strokeWidth="2"/>
                      <path d="M16 21V5C16 4.46957 15.7893 3.96086 15.4142 3.58579C15.0391 3.21071 14.5304 3 14 3H10C9.46957 3 8.96086 3.21071 8.58579 3.58579C8.21071 3.96086 8 4.46957 8 5V21" stroke="#5B4FE5" strokeWidth="2"/>
                    </svg>
                  )}
                </div>
                <h3 className="stat-title">{datasetType.name}</h3>
                <p className="stat-value">{pendingCount} {t('dashboard.pending')}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Activity */}
      <div className="recent-activity">
        <h2 className="section-title">{t('dashboard.recentActivity')}</h2>
        <div className="activity-table">
          <div className="table-header">
            <div className="col-user">{t('dashboard.user')}</div>
            <div className="col-price">{t('dashboard.price')}</div>
            <div className="col-data-type">{t('dashboard.dataType')}</div>
            <div className="col-status">{t('dashboard.status')}</div>
          </div>
          <div className="table-body">
            {loading || loadingRequests ? (
              <div style={{ padding: '1rem', textAlign: 'center' }}>
                {t('dashboard.loading')}
              </div>
            ) : recentActivity.length === 0 ? (
              <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                {t('dashboard.noTransactions')}
              </div>
            ) : (
              recentActivity.map((activity) => (
                <div key={`${activity.type}-${activity.id}`} className="table-row">
                  <div className="col-user">{activity.user}</div>
                  <div className="col-price">{activity.price.toFixed(2)}{config.CURRENCY_SYMBOL}</div>
                  <div className="col-data-type">{activity.dataType || t('dashboard.unknownType')}</div>
                  <div className="col-status">
                    <StatusBadge status={activity.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Data Lobby Modal */}
      <DataLobbyModal
        isOpen={isLobbyOpen}
        onClose={handleCloseLobby}
        dataType={selectedDataType}
        lobbyData={selectedDataType ? getLobbyData(selectedDataType) : []}
        onTransferComplete={handleTransferComplete}
      />
    </div>
  );
}

export default Dashboard;
