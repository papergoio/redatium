import { useEffect } from 'react';
import './WaitingModal.css';

/**
 * Waiting/Loading Modal Component
 * Shows a loading animation while processing transactions
 *
 * Props:
 * - isOpen: boolean - whether modal is visible
 * - onCancel: function - callback when Cancel button is clicked
 * - message: string (optional) - custom message to display
 * - title: string (optional) - custom title to display (default: 'Waiting to Connect')
 */
function WaitingModal({ isOpen, onCancel, message, title }) {
  // Handle ESC key to cancel
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && onCancel) {
        onCancel();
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
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const defaultMessage = 'Waiting for secure connection to be established. Please do not close the window.';
  const defaultTitle = 'Waiting to Connect';

  return (
    <div className="waiting-modal-overlay">
      <div className="waiting-modal-container">
        <h2 className="waiting-modal-title">{title || defaultTitle}</h2>

        {/* Loading Animation - Two bouncing squares */}
        <div className="waiting-animation">
          <div className="waiting-square waiting-square-1"></div>
          <div className="waiting-square waiting-square-2"></div>
        </div>

        <p className="waiting-modal-message">
          {message || defaultMessage}
        </p>

        <button
          className="waiting-cancel-button"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export default WaitingModal;
