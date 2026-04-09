import './StatusBadge.css';

/**
 * StatusBadge Component
 * Status indicator with colored background
 */
function StatusBadge({ status, variant }) {
  // Auto-detect variant from status if not provided
  const getVariant = () => {
    if (variant) return variant;

    const statusLower = status?.toLowerCase() || '';
    if (statusLower.includes('complete') || statusLower.includes('success') || statusLower.includes('active')) {
      return 'success';
    }
    if (statusLower.includes('pending') || statusLower.includes('waiting')) {
      return 'pending';
    }
    if (statusLower.includes('error') || statusLower.includes('failed') || statusLower.includes('reject')) {
      return 'error';
    }
    return 'default';
  };

  const badgeVariant = getVariant();

  return (
    <span className={`status-badge status-badge-${badgeVariant}`}>
      {status}
    </span>
  );
}

export default StatusBadge;
