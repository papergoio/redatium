import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import config from '../../config/env';
import './RequestDataModal.css';

/**
 * Request Data Modal Component
 * Shows a confirmation modal when user wants to request access to datasets
 *
 * Props:
 * - isOpen: boolean - whether modal is visible
 * - onClose: function - callback when modal is closed
 * - onConfirm: function(purpose, autoAccept) - callback when Confirm is clicked (purpose always empty string)
 * - selectedDatasets: array - array of dataset objects { id, name, type, price, ownerId, ownerUsername }
 * - currentUserId: string - current user's ID
 * - isProcessing: boolean - whether blockchain transaction is in progress
 * - processingStatus: string - current status message (e.g., "Waiting for blockchain confirmation...")
 * - blockchainTxHash: string - blockchain transaction hash (if available)
 */
function RequestDataModal({
  isOpen,
  onClose,
  onConfirm,
  selectedDatasets,
  currentUserId,
  isProcessing = false,
  processingStatus = '',
  blockchainTxHash = null
}) {
  const { t } = useTranslation();
  const [autoAccept, setAutoAccept] = useState(false);
  const groupsRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  // Handle ESC key to close
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // Prevent body scroll when modal is open
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // Mouse wheel horizontal scroll
  useEffect(() => {
    const groupsContainer = groupsRef.current;
    if (!groupsContainer) return;

    const handleWheel = (e) => {
      if (e.deltaY !== 0) {
        e.preventDefault();
        groupsContainer.scrollLeft += e.deltaY;
      }
    };

    groupsContainer.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      groupsContainer.removeEventListener('wheel', handleWheel);
    };
  }, [isOpen]);

  // Mouse drag scroll handlers
  const handleMouseDown = (e) => {
    if (!groupsRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - groupsRef.current.offsetLeft);
    setScrollLeft(groupsRef.current.scrollLeft);
    groupsRef.current.style.cursor = 'grabbing';
  };

  const handleMouseLeave = () => {
    if (!groupsRef.current) return;
    setIsDragging(false);
    groupsRef.current.style.cursor = 'grab';
  };

  const handleMouseUp = () => {
    if (!groupsRef.current) return;
    setIsDragging(false);
    groupsRef.current.style.cursor = 'grab';
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !groupsRef.current) return;
    e.preventDefault();
    const x = e.pageX - groupsRef.current.offsetLeft;
    const walk = (x - startX) * 2; // Scroll speed multiplier
    groupsRef.current.scrollLeft = scrollLeft - walk;
  };

  // Handle click outside modal
  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleConfirm = () => {
    if (onConfirm) {
      onConfirm('', autoAccept); // Pass empty string for purpose
    }
    // Reset form
    setAutoAccept(false);
  };

  const handleCancel = () => {
    setAutoAccept(false);
    onClose();
  };

  // Helper to get icon based on data type
  const getDataTypeIcon = (dataType) => {
    const typeLower = dataType.toLowerCase();

    if (typeLower.includes('financial') || typeLower.includes('bank')) {
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M21 8H3M21 12H3M16 16H3M21 4H3C1.89543 4 1 4.89543 1 6V18C1 19.1046 1.89543 20 3 20H21C22.1046 20 23 19.1046 23 18V6C23 4.89543 22.1046 4 21 4Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      );
    } else if (typeLower.includes('health') || typeLower.includes('medical')) {
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M10 2H14V10H22V14H14V22H10V14H2V10H10V2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      );
    } else {
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 7H4C2.89543 7 2 7.89543 2 9V19C2 20.1046 2.89543 21 4 21H20C21.1046 21 22 20.1046 22 19V9C22 7.89543 21.1046 7 20 7Z" stroke="currentColor" strokeWidth="2"/>
          <path d="M16 21V5C16 4.46957 15.7893 3.96086 15.4142 3.58579C15.0391 3.21071 14.5304 3 14 3H10C9.46957 3 8.96086 3.21071 8.58579 3.58579C8.21071 3.96086 8 4.46957 8 5V21" stroke="currentColor" strokeWidth="2"/>
        </svg>
      );
    }
  };

  if (!isOpen || !selectedDatasets || selectedDatasets.length === 0) return null;

  return (
    <div className="request-data-modal-overlay" onClick={handleOverlayClick}>
      <div className="request-data-modal-container">
        {/* Modal Title */}
        <h2 className="request-data-modal-title">Request Data</h2>

        {/* Description */}
        <p className="request-data-modal-description">
          You are requesting access to the following data types
        </p>

        {/* Individual Dataset Cards */}
        <div
          className="request-data-groups"
          ref={groupsRef}
          onMouseDown={handleMouseDown}
          onMouseLeave={handleMouseLeave}
          onMouseUp={handleMouseUp}
          onMouseMove={handleMouseMove}
        >
          {selectedDatasets.map((dataset) => (
            <div key={dataset.id} className="request-data-group-card">
              {/* Icon */}
              <div className="request-data-group-icon">
                {getDataTypeIcon(dataset.type || dataset.name || 'Unknown')}
              </div>

              {/* Dataset Name */}
              <h3 className="request-data-group-title">{dataset.type || dataset.name || 'Unknown'}</h3>

              {/* Description */}
              <p className="request-data-group-requests">
                {dataset.description || dataset.name || ''}
              </p>

              {/* Price */}
              <p className="request-data-group-price">
                {!dataset.price || dataset.price === 0
                  ? 'Free'
                  : `${dataset.price.toFixed(2)}${config.CURRENCY_SYMBOL}`
                }
              </p>
            </div>
          ))}
        </div>

        {/* Auto-accept Toggle */}
        <div className="request-data-toggle-group">
          <label className="request-data-toggle-label">
            <input
              type="checkbox"
              className="request-data-toggle-input"
              checked={autoAccept}
              onChange={(e) => setAutoAccept(e.target.checked)}
              disabled={isProcessing}
            />
            <span className="request-data-toggle-slider"></span>
            <span className="request-data-toggle-text">
              {t('requestData.autoAccept')}
            </span>
          </label>
        </div>

        {/* Processing Status */}
        {isProcessing && (
          <div className="request-data-processing-status">
            <div className="processing-spinner"></div>
            <p className="processing-status-text">{processingStatus}</p>
            {blockchainTxHash && (
              <p className="blockchain-tx-hash">
                TX: {blockchainTxHash.substring(0, 10)}...{blockchainTxHash.substring(blockchainTxHash.length - 8)}
              </p>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="request-data-actions">
          <button
            className="request-data-confirm-button"
            onClick={handleConfirm}
            disabled={isProcessing}
          >
            {isProcessing ? 'Processing...' : t('requestData.confirm')}
          </button>
          <button
            className="request-data-cancel-button"
            onClick={handleCancel}
            disabled={isProcessing}
          >
            {t('requestData.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default RequestDataModal;
