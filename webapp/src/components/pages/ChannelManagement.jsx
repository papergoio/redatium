import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useChannel } from '../../contexts/ChannelContext';
import { ethers } from 'ethers';
import TopBar from '../ui/TopBar';
import StatusBadge from '../ui/StatusBadge';
import './ChannelManagement.css';

function ChannelManagement() {
  const { t } = useTranslation();
  const {
    channels,
    activeChannel,
    channelBalance,
    loading,
    error,
    closeChannel,
    challengeChannel,
    finalizeAndWithdrawChannel,
    withdrawChannel,
    refreshChannels,
  } = useChannel();

  const [expandedChannels, setExpandedChannels] = useState({});
  const [showAllChannels, setShowAllChannels] = useState(false);
  const [actionInProgress, setActionInProgress] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [autoFinalizeFailed, setAutoFinalizeFailed] = useState(false);
  const [autoFinalizeInProgress, setAutoFinalizeInProgress] = useState(false);

  // Countdown timer for challenged channels
  useEffect(() => {
    if (!activeChannel?.finalizesAt) {
      setCountdown(null);
      return;
    }

    const status = activeChannel.status;
    if (status !== 'Challenged' && status !== 1) {
      setCountdown(null);
      return;
    }

    const updateCountdown = () => {
      const now = Math.floor(Date.now() / 1000);
      const remaining = activeChannel.finalizesAt - now;
      setCountdown(remaining > 0 ? remaining : 0);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [activeChannel?.finalizesAt, activeChannel?.status]);

  // Auto-finalize when challenge expires
  useEffect(() => {
    if (!activeChannel || !isChallenged(activeChannel.status)) return;
    if (countdown !== 0 || autoFinalizeInProgress || autoFinalizeFailed) return;

    const doAutoFinalize = async () => {
      setAutoFinalizeInProgress(true);
      try {
        await finalizeAndWithdrawChannel(activeChannel.channelId);
        console.log('[ChannelManagement] Auto-finalize succeeded');
        await refreshChannels();
      } catch (err) {
        console.warn('[ChannelManagement] Auto-finalize failed:', err.message);
        setAutoFinalizeFailed(true);
      } finally {
        setAutoFinalizeInProgress(false);
      }
    };

    doAutoFinalize();
  }, [countdown, activeChannel, autoFinalizeInProgress, autoFinalizeFailed]);

  const toggleChannel = (channelId) => {
    setExpandedChannels(prev => ({
      ...prev,
      [channelId]: !prev[channelId],
    }));
  };

  const getStatusVariant = (status) => {
    switch (status) {
      case 'Open': case 0: return 'success';
      case 'Challenged': case 1: return 'pending';
      case 'Finalized': case 2: return 'error';
      case 'Completed': case 3: return 'success';
      default: return 'pending';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 0: return 'Open';
      case 1: return 'Challenged';
      case 2: return 'Finalized';
      case 3: return 'Completed';
      default: return status;
    }
  };

  const isOpen = (status) => status === 'Open' || status === 0;
  const isChallenged = (status) => status === 'Challenged' || status === 1;
  const isFinalized = (status) => status === 'Finalized' || status === 2;

  const formatBalance = (wei) => {
    if (!wei) return '0.0000';
    try {
      return parseFloat(ethers.formatEther(wei)).toFixed(4);
    } catch {
      return '0.0000';
    }
  };

  const truncateAddress = (addr) => {
    if (!addr) return '';
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  const formatCountdown = (seconds) => {
    if (seconds === null || seconds === undefined) return '';
    if (seconds <= 0) return 'Expired';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s.toString().padStart(2, '0')}s`;
  };

  const handleAction = async (action, fn, ...args) => {
    setActionInProgress(action);
    try {
      await fn(...args);
    } catch {
      // error is set by the context
    } finally {
      setActionInProgress(null);
    }
  };

  const renderActiveChannelActions = () => {
    if (!activeChannel) return null;
    const status = activeChannel.status;
    const busy = actionInProgress !== null || loading;
    const isCompleted = activeChannel.completed || activeChannel.withdrawn;

    // Completed — no actions
    if (isCompleted) {
      return null;
    }

    // Finalized — auto-withdrawal in progress, fallback "Withdraw Funds" button
    if (isFinalized(status)) {
      return (
        <div className="channel-card-actions">
          <button
            className="channel-action-btn channel-action-btn--primary"
            onClick={() => handleAction('withdraw', withdrawChannel, activeChannel.channelId)}
            disabled={busy}
          >
            {actionInProgress === 'withdraw' ? 'Withdrawing...' : 'Withdraw Funds'}
          </button>
        </div>
      );
    }

    // Challenged — behavior depends on whether timer has expired
    if (isChallenged(status)) {
      const expired = countdown !== null && countdown <= 0;

      if (expired) {
        // Expired: auto-finalize in progress or fallback button
        if (autoFinalizeInProgress) {
          return (
            <div className="channel-card-actions">
              <span className="channel-auto-finalize-spinner">
                Auto-finalizing and withdrawing...
              </span>
            </div>
          );
        }
        if (autoFinalizeFailed) {
          return (
            <div className="channel-card-actions">
              <div className="channel-auto-finalize-alert">
                Automatic withdrawal failed — click to retry manually.
              </div>
              <button
                className="channel-action-btn channel-action-btn--primary"
                onClick={() => handleAction('withdraw', finalizeAndWithdrawChannel, activeChannel.channelId)}
                disabled={busy}
              >
                {actionInProgress === 'withdraw' ? 'Withdrawing...' : 'Withdraw Funds'}
              </button>
            </div>
          );
        }
        return (
          <div className="channel-card-actions">
            <span className="channel-auto-finalize-spinner">
              Auto-finalizing and withdrawing...
            </span>
          </div>
        );
      }

      // Active challenge: countdown only, no action button
      return (
        <div className="channel-card-actions">
          {countdown !== null && (
            <span className="channel-countdown">
              Auto-finalizing when timer expires — resolves in ~{formatCountdown(countdown)}
            </span>
          )}
        </div>
      );
    }

    // Open — "Close Channel" primary button + "Raise Dispute" secondary link
    if (isOpen(status)) {
      return (
        <div className="channel-card-actions">
          <button
            className="channel-action-btn channel-action-btn--primary"
            onClick={() => handleAction('close', closeChannel)}
            disabled={busy}
          >
            {actionInProgress === 'close' ? 'Closing...' : 'Close Channel'}
          </button>
          <button
            className="channel-action-btn channel-action-btn--link"
            onClick={() => handleAction('challenge', challengeChannel)}
            disabled={busy}
          >
            {actionInProgress === 'challenge' ? 'Opening dispute...' : 'Raise Dispute'}
          </button>
        </div>
      );
    }

    return null;
  };

  const renderStatusGuidance = () => {
    if (!activeChannel) return null;
    const status = activeChannel.status;
    const isCompleted = activeChannel.completed || activeChannel.withdrawn;

    if (isCompleted) {
      return (
        <div className="channel-guidance channel-guidance--completed">
          Channel completed. Funds have been returned to your wallet.
        </div>
      );
    }

    if (isOpen(status)) {
      return (
        <div className="channel-guidance">
          <strong>Close Channel</strong> — cooperative close, both parties agree on the final split. Instant payout.
          <br />
          <strong>Raise Dispute</strong> — if the transfer failed, submit the last co-signed state on-chain. After the timeout expires, your funds are automatically returned.
        </div>
      );
    }

    if (isChallenged(status)) {
      const expired = countdown !== null && countdown <= 0;
      if (expired) {
        if (autoFinalizeFailed) {
          return (
            <div className="channel-guidance channel-guidance--warning">
              Automatic finalization failed. Use the button below to withdraw your funds manually (1 transaction).
            </div>
          );
        }
        return (
          <div className="channel-guidance channel-guidance--success">
            Challenge timeout expired. Automatically finalizing and withdrawing your funds...
          </div>
        );
      }
      return (
        <div className="channel-guidance channel-guidance--warning">
          Challenge is active. The counterparty has {formatCountdown(countdown)} to respond.
          When the timer expires, your funds will be automatically returned — no action needed.
        </div>
      );
    }

    if (isFinalized(status)) {
      return (
        <div className="channel-guidance channel-guidance--success">
          Channel is finalized. Click <strong>Withdraw Funds</strong> to transfer your allocation back to your wallet.
        </div>
      );
    }

    return null;
  };

  const getActiveCardClass = () => {
    if (!activeChannel) return 'channel-card';
    const status = activeChannel.status;
    if (isChallenged(status)) return 'channel-card channel-card--challenged';
    if (isFinalized(status)) return 'channel-card channel-card--finalized';
    return 'channel-card channel-card--active';
  };

  return (
    <div className="channel-management">
      <TopBar onSearch={() => {}} />

      <div className="channel-content">
        <div className="channel-management-header">
          <h1 className="page-title">Payment Channels</h1>
        </div>

        {error && <div className="channel-error">{error}</div>}

        {/* Active Channel */}
        {activeChannel && (
          <div className="channel-section">
            <h2 className="channel-section-title">Active Channel</h2>
            <div className={getActiveCardClass()}>
              <div className="channel-card-row">
                <span className="channel-card-label">Channel ID</span>
                <span className="channel-card-value channel-card-value--mono">
                  {truncateAddress(activeChannel.channelId)}
                </span>
              </div>
              <div className="channel-card-row">
                <span className="channel-card-label">Status</span>
                <StatusBadge
                  status={getStatusLabel(activeChannel.status)}
                  variant={getStatusVariant(activeChannel.status)}
                />
              </div>
              <div className="channel-card-row">
                <span className="channel-card-label">Your Balance</span>
                <span className="channel-card-value channel-card-value--highlight">
                  {formatBalance(channelBalance)} ETH
                </span>
              </div>
              {isChallenged(activeChannel.status) && activeChannel.finalizesAt > 0 && (
                <div className="channel-card-row">
                  <span className="channel-card-label">Challenge Expires</span>
                  <span className={`channel-card-value ${countdown <= 0 ? 'channel-card-value--expired' : 'channel-card-value--countdown'}`}>
                    {countdown !== null && countdown <= 0
                      ? 'Expired — ready to finalize'
                      : formatCountdown(countdown)}
                  </span>
                </div>
              )}
              {renderStatusGuidance()}
              {renderActiveChannelActions()}
            </div>
          </div>
        )}

        {/* All Channels */}
        <div className="channel-section">
          <button
            className="channel-section-toggle"
            onClick={() => setShowAllChannels(!showAllChannels)}
          >
            <h2 className="channel-section-title">
              All Channels
              {channels.length > 0 && (
                <span className="channel-count">{channels.length}</span>
              )}
            </h2>
            <span className={`channel-section-chevron ${showAllChannels ? 'channel-section-chevron--open' : ''}`}>
              &#9662;
            </span>
          </button>
          {!showAllChannels ? null : channels.length === 0 ? (
            <div className="channel-empty">No channels found. Open one above to get started.</div>
          ) : (
            <div className="channel-list">
              {channels.map((ch) => {
                const key = ch.channelId || ch.id;
                const isExpanded = expandedChannels[key];
                return (
                  <div
                    key={key}
                    className={`channel-list-item ${isExpanded ? 'channel-list-item--expanded' : ''}`}
                  >
                    <button
                      className="channel-list-header"
                      onClick={() => toggleChannel(key)}
                    >
                      <div className="channel-list-summary">
                        <span className="channel-card-value channel-card-value--mono">
                          {truncateAddress(ch.channelId)}
                        </span>
                        <StatusBadge
                          status={getStatusLabel(ch.status)}
                          variant={getStatusVariant(ch.status)}
                        />
                        <span className="channel-list-balance">
                          {formatBalance(ch.allocation0)} ETH
                        </span>
                      </div>
                      <span className={`channel-list-chevron ${isExpanded ? 'channel-list-chevron--open' : ''}`}>
                        &#9662;
                      </span>
                    </button>
                    {isExpanded && (
                      <div className="channel-list-details">
                        <div className="channel-card-row">
                          <span className="channel-card-label">Channel ID</span>
                          <span className="channel-card-value channel-card-value--mono">
                            {ch.channelId}
                          </span>
                        </div>
                        <div className="channel-card-row">
                          <span className="channel-card-label">Type</span>
                          <span className="channel-card-value">{ch.channelType || 'P2P'}</span>
                        </div>
                        <div className="channel-card-row">
                          <span className="channel-card-label">Status</span>
                          <StatusBadge
                            status={getStatusLabel(ch.status)}
                            variant={getStatusVariant(ch.status)}
                          />
                        </div>
                        <div className="channel-card-row">
                          <span className="channel-card-label">Your Allocation</span>
                          <span className="channel-card-value">
                            {formatBalance(ch.allocation0)} ETH
                          </span>
                        </div>
                        <div className="channel-card-row">
                          <span className="channel-card-label">Counterparty Allocation</span>
                          <span className="channel-card-value">
                            {formatBalance(ch.allocation1)} ETH
                          </span>
                        </div>
                        <div className="channel-card-row">
                          <span className="channel-card-label">Turn Number</span>
                          <span className="channel-card-value">{ch.latestTurnNum || 0}</span>
                        </div>
                        <div className="channel-card-row">
                          <span className="channel-card-label">Created</span>
                          <span className="channel-card-value">
                            {ch.created ? new Date(ch.created).toLocaleDateString() : 'N/A'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ChannelManagement;
