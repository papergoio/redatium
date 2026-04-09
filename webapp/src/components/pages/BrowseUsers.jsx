import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import DatasetService from '../../services/DatasetService';
import DataSharingRequestService from '../../services/DataSharingRequestService';
import config from '../../config/env';
import TopBar from '../ui/TopBar';
import FilterDropdown from '../ui/FilterDropdown';
import RatingStars from '../ui/RatingStars';
import Pager from '../ui/Pager';
import RequestDataModal from '../ui/RequestDataModal';
import './BrowseUsers.css';

function BrowseUsers() {
  const { t } = useTranslation();
  const { walletAddress } = useAuth();
  const [datasets, setDatasets] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedRows, setSelectedRows] = useState(new Set());

  // Request Data Modal state
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState('');
  const [blockchainTxHash, setBlockchainTxHash] = useState(null);

  // Get current user ID from connected wallet
  const currentUserId = walletAddress;

  // Dataset types for filter dropdown
  const [datasetTypes, setDatasetTypes] = useState([]);

  // Filter states
  const [typeFilter, setTypeFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [ratingsFilter, setRatingsFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20; 

  // Convert period selection to datetime range
  const getPeriodDates = (period) => {
    if (period === 'all') return { createdFrom: null, createdTo: null };

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    switch (period) {
      case 'today':
        return {
          createdFrom: today.toISOString(),
          createdTo: now.toISOString()
        };
      case 'week':
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);
        return {
          createdFrom: weekAgo.toISOString(),
          createdTo: now.toISOString()
        };
      case 'month':
        const monthAgo = new Date(today);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        return {
          createdFrom: monthAgo.toISOString(),
          createdTo: now.toISOString()
        };
      case 'year':
        const yearAgo = new Date(today);
        yearAgo.setFullYear(yearAgo.getFullYear() - 1);
        return {
          createdFrom: yearAgo.toISOString(),
          createdTo: now.toISOString()
        };
      default:
        return { createdFrom: null, createdTo: null };
    }
  };

  // Build filter options from dataset types
  const typeOptions = [
    { value: 'all', label: t('filters.allType') },
    ...datasetTypes.map(type => ({
      value: type.id,
      label: type.name
    }))
  ];

  const periodOptions = [
    { value: 'all', label: t('filters.period') },
    { value: 'today', label: t('filters.periods.today') },
    { value: 'week', label: t('filters.periods.week') },
    { value: 'month', label: t('filters.periods.month') },
    { value: 'year', label: t('filters.periods.year') }
  ];

  const ratingsOptions = [
    { value: 'all', label: t('filters.ratings') },
    { value: '5', label: t('filters.ratingOptions.5stars') },
    { value: '4', label: t('filters.ratingOptions.4plus') },
    { value: '3', label: t('filters.ratingOptions.3plus') },
    { value: '2', label: t('filters.ratingOptions.2plus') }
  ];

  // Fetch dataset types on component mount
  useEffect(() => {
    const fetchTypes = async () => {
      try {
        const types = await DatasetService.getDatasetTypes();
        setDatasetTypes(types);
      } catch (err) {
        console.error('Failed to fetch dataset types:', err);
      }
    };

    fetchTypes();
  }, []);

  // Fetch datasets when filters or page changes
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // Build filters object
        const periodDates = getPeriodDates(periodFilter);
        const filters = {
          pageLimit: pageSize,
          pageOffset: (currentPage - 1) * pageSize,
          datasetTypeId: typeFilter === 'all' ? null : typeFilter,
          minRating: ratingsFilter === 'all' ? null : parseInt(ratingsFilter),
          createdFrom: periodDates.createdFrom,
          createdTo: periodDates.createdTo,
          searchTerm: searchTerm || null,
          sortField: 'created',
          sortOrder: 'desc'
        };

        const result = await DatasetService.browseDatasets(filters);
        setDatasets(result.records || []);
        setTotalRecords(result.totalRecords || 0);
        setError(null);
      } catch (err) {
        console.error('Failed to fetch datasets:', err);
        setError(err.message || 'Failed to load data');
        setDatasets([]);
        setTotalRecords(0);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [typeFilter, periodFilter, ratingsFilter, searchTerm, currentPage]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, periodFilter, ratingsFilter, searchTerm]);

  // Reset selected items when filters change
  useEffect(() => {
    setSelectedRows(new Set());
  }, [typeFilter, periodFilter, ratingsFilter, searchTerm]);

  const handleSearch = (searchValue) => {
    setSearchTerm(searchValue);
  };

  const handleRequestData = () => {
    if (selectedRows.size === 0) {
      setError(t('requestData.noSelection'));
      return;
    }

    console.log('[BrowseUsers] Opening request modal for', selectedRows.size, 'datasets');
    setShowRequestModal(true);
  };

  const handleConfirmRequest = async (purpose, autoAccept) => {
    console.log('[BrowseUsers] Confirming request with purpose:', purpose, 'autoAccept:', autoAccept);

    // Reset state
    setIsProcessing(true);
    setProcessingStatus('Preparing blockchain transaction...');
    setBlockchainTxHash(null);
    setError(null);

    try {
      // Get selected dataset objects
      const selectedDatasets = datasets.filter(ds => selectedRows.has(ds.id));

      console.log('[BrowseUsers] Creating data sharing requests for', selectedDatasets.length, 'datasets');

      // Create data sharing requests — notifies each seller
      setProcessingStatus('Sending data request to seller...');
      const bulkRequests = selectedDatasets.map(ds => ({
        ownerId: ds.ownerId,
        datasetId: ds.id,
        purpose: purpose || '',
      }));

      await DataSharingRequestService.createBulkRequests({
        userId: currentUserId,
        requests: bulkRequests,
      });

      console.log('[BrowseUsers] Data sharing requests created successfully');

      setProcessingStatus('Request sent successfully!');
      setIsProcessing(false);
      setSelectedRows(new Set());

      // Close modal after a brief delay to show success
      setTimeout(() => {
        setShowRequestModal(false);
        setProcessingStatus('');
      }, 1500);

    } catch (err) {
      console.error('[BrowseUsers] Failed to submit data request:', err);
      setError(err.message || t('requestData.error'));
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  const handleCancelRequest = () => {
    console.log('[BrowseUsers] Request cancelled');
    setShowRequestModal(false);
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

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const allIds = datasets.map(dataset => dataset.id);
      setSelectedRows(new Set(allIds));
    } else {
      setSelectedRows(new Set());
    }
  };

  const handleSelectRow = (datasetId) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(datasetId)) {
      newSelected.delete(datasetId);
    } else {
      newSelected.add(datasetId);
    }
    setSelectedRows(newSelected);
  };

  return (
    <div className="browse-users">
      {/* Top Bar */}
      <TopBar onSearch={handleSearch} />

      {/* Page Title */}
      <h1 className="page-title">{t('browse.title')}</h1>

      {/* Filter Row */}
      <div className="browse-users-header">
        <div className="filter-row">
          <div className="filters">
            <FilterDropdown
              options={typeOptions}
              value={typeFilter}
              onChange={setTypeFilter}
              placeholder="All Type"
            />
            <FilterDropdown
              options={periodOptions}
              value={periodFilter}
              onChange={setPeriodFilter}
              placeholder="Period"
            />
            <FilterDropdown
              options={ratingsOptions}
              value={ratingsFilter}
              onChange={setRatingsFilter}
              placeholder="Ratings"
            />
          </div>
          <button
            className="request-data-btn"
            onClick={handleRequestData}
          >
            {t('browse.requestData')}
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="browse-table-container">
        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading-message">
            {t('browse.loading')}
          </div>
        ) : datasets.length === 0 ? (
          <div className="empty-message">
            {t('browse.noDatasets')}
          </div>
        ) : (
          <div className="browse-table">
            {/* Table Header */}
            <div className="browse-table-header">
              <div className="col-checkbox">
                <input
                  type="checkbox"
                  className="checkbox"
                  onChange={handleSelectAll}
                  checked={selectedRows.size === datasets.length && datasets.length > 0}
                />
              </div>
              <div className="col-user">{t('browse.user')}</div>
              <div className="col-data-type">{t('browse.dataType')}</div>
              <div className="col-subset">{t('browse.subset')}</div>
              <div className="col-ratings">{t('browse.ratings')}</div>
              <div className="col-price">{t('browse.price')}</div>
            </div>

            {/* Table Body */}
            <div className="browse-table-body">
              {datasets.map((dataset) => (
                <div
                  key={dataset.id}
                  className={`browse-table-row ${selectedRows.has(dataset.id) ? 'selected' : ''}`}
                >
                  <div className="col-checkbox">
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={selectedRows.has(dataset.id)}
                      onChange={() => handleSelectRow(dataset.id)}
                    />
                  </div>
                  <div className="col-user">{truncateWalletAddress(dataset.ownerUsername) || `#${dataset.ownerId?.substring(0, 8)}` || 'Unknown'}</div>
                  <div className="col-data-type">{dataset.type || dataset.name}</div>
                  <div className="col-subset">{dataset.description || t('browse.notAvailable')}</div>
                  <div className="col-ratings">
                    <RatingStars rating={Math.floor(dataset.averageRating || 0)} />
                  </div>
                  <div className="col-price">{dataset.price ? `${dataset.price.toFixed(2)}${config.CURRENCY_SYMBOL}` : t('browse.free')}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pagination */}
        {!loading && datasets.length > 0 && (
          <Pager
            currentPage={currentPage}
            totalPages={Math.ceil(totalRecords / pageSize)}
            onPageChange={setCurrentPage}
            totalRecords={totalRecords}
          />
        )}
      </div>

      {/* Request Data Modal */}
      <RequestDataModal
        isOpen={showRequestModal}
        onClose={handleCancelRequest}
        onConfirm={handleConfirmRequest}
        selectedDatasets={datasets.filter(ds => selectedRows.has(ds.id))}
        currentUserId={currentUserId}
        isProcessing={isProcessing}
        processingStatus={processingStatus}
        blockchainTxHash={blockchainTxHash}
      />
    </div>
  );
}

export default BrowseUsers;
