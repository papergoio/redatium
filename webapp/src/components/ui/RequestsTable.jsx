import { useTranslation } from 'react-i18next';
import config from '../../config/env';
import './RequestsTable.css';

/**
 * Shared table component for displaying data sharing requests
 * Used in both DataLobbyModal and Requests page
 */
function RequestsTable({
  requests,
  onTransferNow,
  showActions = true,
  emptyMessage
}) {
  const { t } = useTranslation();

  // Map status values for display
  const getDisplayStatus = (status) => {
    const statusMap = {
      'approved': 'ready',
      'pending': 'pending',
      'completed': 'completed',
      'expired': 'expired',
      'cancelled': 'cancelled'
    };
    return statusMap[status] || status;
  };

  // Determine if Transfer Now button should be shown
  const shouldShowTransferButton = (request) => {
    return request.status === 'approved';
  };

  return (
    <div className="requests-table">
      <div className="requests-table-header">
        <div className="requests-col-dataset">Dataset</div>
        <div className="requests-col-date">Date</div>
        <div className="requests-col-price">{t('dashboard.price')}</div>
        <div className="requests-col-status">{t('dashboard.status')}</div>
      </div>
      <div className="requests-table-body">
        {requests && requests.length > 0 ? (
          requests.map((request) => (
            <div key={request.id} className="requests-table-row">
              <div className="requests-col-dataset">{request.datasetName || request.dataType}</div>
              <div className="requests-col-date">
                {request.created ? new Date(request.created).toLocaleDateString() : '—'}
              </div>
              <div className="requests-col-price">
                {request.price === 0 ? t('lobby.free') : `${request.price}${config.CURRENCY_SYMBOL}`}
              </div>
              <div className="requests-col-status">
                {shouldShowTransferButton(request) ? (
                  <div className="requests-status-with-badge">
                    <button
                      className="requests-transfer-now-button"
                      onClick={() => onTransferNow(request)}
                    >
                      {t('lobby.transferNow')}
                    </button>
                  </div>
                ) : (
                  <div className="requests-status-with-badge">
                    <span className={`requests-status-badge requests-status-${getDisplayStatus(request.status)}`}>
                      {t(`requests.status.${getDisplayStatus(request.status)}`, getDisplayStatus(request.status))}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="requests-no-data">
            {emptyMessage || t('dashboard.noTransactions')}
          </div>
        )}
      </div>
    </div>
  );
}

export default RequestsTable;
