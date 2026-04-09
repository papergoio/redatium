import { useEffect } from 'react';
import './ConfirmModal.css';

function ConfirmModal({ isOpen, title, message, details, onConfirm, onCancel, confirmText = 'Confirm', cancelText = 'Cancel', variant = 'default' }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', handleEsc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div className="confirm-modal-overlay" onClick={onCancel}>
      <div className="confirm-modal-container" onClick={e => e.stopPropagation()}>
        <h2 className="confirm-modal-title">{title}</h2>
        <p className="confirm-modal-message">{message}</p>
        {details && (
          <div className="confirm-modal-details">
            {details.map((detail, i) => (
              <div key={i} className="confirm-modal-detail-row">
                <span className="confirm-modal-detail-label">{detail.label}</span>
                <span className="confirm-modal-detail-value">{detail.value}</span>
              </div>
            ))}
          </div>
        )}
        <div className="confirm-modal-buttons">
          {cancelText && (
            <button className="confirm-modal-cancel" onClick={onCancel}>
              {cancelText}
            </button>
          )}
          <button className={`confirm-modal-confirm ${variant === 'success' ? 'confirm-modal-confirm-success' : ''}`} onClick={onConfirm}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmModal;
