import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import {useTheme} from '../../../theme/useTheme';
import {useTranslation} from '../../../localization/useTranslation';
import {CompanyLogo} from '../../../shared/components/ui/CompanyLogo';
import {CurrencyAmount} from '../../../shared/components/ui/CurrencyAmount';
import {colors} from '../../../theme/palette';

export type RequestStatus = 'pending' | 'accepted' | 'expired' | 'waiting' | 'completed';

interface ProcessingState {
  action: 'approved' | 'rejected';
  transactionHash: string;
  timeRemainingSeconds: number;
  expiresAt: number;
}

interface RequestCardProps {
  companyName: string;
  companyId: string;
  dataType: string;
  datasetName?: string;
  createdAt?: string;
  price: number;
  status: RequestStatus;
  message?: string;
  onAccept?: (price?: number) => void;
  onDecline?: () => void;
  onTransferNow?: () => void;
  onCancel?: () => void;
  onStopTransfer?: () => void;
  expiresIn?: number; // in seconds
  txLoading?: boolean; // transaction is in progress
  txHash?: string | null; // transaction hash after success
  processingState?: ProcessingState | null; // blockchain processing state (2-minute lock)
  transferComplete?: boolean; // whether file transfer is complete
  requestId?: string; // request ID for display
  style?: ViewStyle;
}

export const RequestCard: React.FC<RequestCardProps> = ({
  companyName,
  companyId,
  dataType,
  datasetName,
  createdAt,
  price,
  status,
  message,
  onAccept,
  onDecline,
  onTransferNow,
  onCancel,
  onStopTransfer,
  expiresIn = 600, // 10 minutes default
  txLoading = false,
  txHash = null,
  processingState = null,
  transferComplete = false,
  requestId,
  style,
}) => {
  const {theme} = useTheme();
  const {t, formatCurrency} = useTranslation();
  const [timeLeft, setTimeLeft] = useState(expiresIn);
  const [processingTimeLeft, setProcessingTimeLeft] = useState(
    processingState?.timeRemainingSeconds || 0,
  );
  const [priceInput, setPriceInput] = useState(price > 0 ? price.toString() : '');
  const [showPriceInput, setShowPriceInput] = useState(status === 'pending' && price === 0);

  useEffect(() => {
    if (status === 'accepted' || status === 'pending') {
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 0) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [status]);

  // Timer for processing state countdown
  useEffect(() => {
    if (processingState) {
      setProcessingTimeLeft(processingState.timeRemainingSeconds);

      const timer = setInterval(() => {
        setProcessingTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [processingState]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    if (minutes === 1) {
      return '1 minute';
    }
    return `${minutes} minutes`;
  };

  const formatProcessingTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins > 0) {
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    }
    return `${secs}s`;
  };

  const getCardBackground = () => {
    switch (status) {
      case 'completed':
        return '#D4EDDA';
      case 'accepted':
        return '#DFF3E4';
      case 'waiting':
        return '#FFF4E4';
      default:
        return '#DFF3E4'; // Light mint green for pending requests
    }
  };

  const renderContent = () => {
    // Show processing state if request is being processed on blockchain
    if (processingState) {
      const isApproved = processingState.action === 'approved';
      return (
        <>
          <View style={[styles.contentWrapper, { backgroundColor: '#FFF9E6' }]}>
            <View style={styles.processingContent}>
              <View style={styles.logoContainer}>
                <CompanyLogo companyId={companyId} size={56} />
                <View style={styles.statusDot}>
                  <ActivityIndicator size={10} color={colors.indigoBlue} />
                </View>
              </View>
              <View style={styles.processingInfo}>
                <Text style={styles.processingTitle}>
                  {isApproved ? '✓ Request Approved' : '✗ Request Declined'}
                </Text>
                <Text style={styles.processingMessage}>
                  Waiting for blockchain confirmation...
                </Text>
                <Text style={styles.processingTime}>
                  Time remaining: {formatProcessingTime(processingTimeLeft)}
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.actionContainer}>
            {isApproved ? (
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  styles.disabledButton,
                  { backgroundColor: '#E8E4F7' },
                ]}
                disabled={true}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.primaryButtonText,
                    { color: colors.indigoBlue },
                  ]}
                >
                  Transfer Now
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.primaryButton, styles.disabledButton, { backgroundColor: '#FFE5E5' }]}
                disabled={true}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.primaryButtonText,
                    { color: '#FF4444' },
                  ]}
                >
                  Request Declined
                </Text>
              </TouchableOpacity>
            )}
          </View>
          {processingState.transactionHash && (
            <Text style={styles.txHashText}>
              TX: {processingState.transactionHash.slice(0, 10)}...
              {processingState.transactionHash.slice(-8)}
            </Text>
          )}
        </>
      );
    }

    if (status === 'completed') {
      return (
        <>
          <View style={[styles.contentWrapper, { backgroundColor: '#D4EDDA' }]}>
            <View style={styles.acceptedContent}>
              <View style={styles.logoContainer}>
                <CompanyLogo companyId={companyId} size={56} />
                <View style={styles.statusDot}>
                  <Text style={{ fontSize: 12 }}>✅</Text>
                </View>
              </View>
              <View style={styles.acceptedInfo}>
                <Text style={styles.acceptedMessage}>
                  <Text style={styles.companyNameBold}>{datasetName || dataType}</Text>
                  {' — Transaction complete.'}
                </Text>
                {createdAt && (
                  <Text style={[styles.processingMessage, { marginTop: 4 }]}>
                    {new Date(createdAt).toLocaleDateString()}
                  </Text>
                )}
              </View>
            </View>
          </View>
        </>
      );
    }

    if (status === 'accepted' || status === 'waiting') {
      return (
        <>
          <View style={[styles.contentWrapper, { backgroundColor: getCardBackground() }]}>
            <View style={styles.acceptedContent}>
              <View style={styles.logoContainer}>
                <CompanyLogo companyId={companyId} size={56} />
                {status === 'accepted' && (
                  <View style={styles.statusDot}>
                    <View style={styles.onlineDot} />
                  </View>
                )}
              </View>
              <View style={styles.acceptedInfo}>
                <Text style={styles.acceptedMessage}>
                  <Text style={styles.companyNameBold}>{companyName}</Text>
                  {status === 'accepted'
                    ? ' has confirmed and is ready to receive your data!'
                    : ' has received your offer. Waiting for final confirmation.'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 8 }}>
                  {createdAt && (
                    <Text style={styles.processingMessage}>
                      {new Date(createdAt).toLocaleDateString()}
                    </Text>
                  )}
                  {price > 0 && (
                    <CurrencyAmount amount={price} size="small" color={colors.indigoBlue} />
                  )}
                </View>
              </View>
            </View>
          </View>
          <View style={styles.actionContainer}>
            {status === 'waiting' && onStopTransfer ? (
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: '#FF6B6B' }]}
                onPress={onStopTransfer}
                disabled={txLoading}
                activeOpacity={0.8}
              >
                {txLoading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color={colors.white} />
                    <Text style={[styles.primaryButtonText, { color: colors.white, marginLeft: 8 }]}>
                      Closing...
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.primaryButtonText, { color: colors.white }]}>
                    Stop Transfer
                  </Text>
                )}
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    status === 'waiting' && styles.disabledButton,
                    { backgroundColor: status === 'waiting' ? '#E8E4F7' : colors.indigoBlue },
                  ]}
                  onPress={onTransferNow}
                  disabled={status === 'waiting'}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.primaryButtonText,
                      { color: status === 'waiting' ? colors.indigoBlue : colors.white },
                    ]}
                  >
                    Transfer Now
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={onCancel}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryButtonText}>
                    Cancel
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
          <Text style={styles.expiresText}>
            Expires in {formatTime(timeLeft)}
          </Text>
        </>
      );
    }

    if (status === 'expired') {
      return (
        <>
          <View style={[styles.contentWrapper, { backgroundColor: '#F5F5F5' }]}>
            <View style={styles.acceptedContent}>
              <View style={styles.logoContainer}>
                <CompanyLogo companyId={companyId} size={56} />
                <View style={styles.statusDot}>
                  <Text style={{ fontSize: 12 }}>⏰</Text>
                </View>
              </View>
              <View style={styles.acceptedInfo}>
                <Text style={styles.acceptedMessage}>
                  <Text style={styles.companyNameBold}>{datasetName || dataType}</Text>
                  {' — Purchase expired.'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 8 }}>
                  {createdAt && (
                    <Text style={styles.processingMessage}>
                      {new Date(createdAt).toLocaleDateString()}
                    </Text>
                  )}
                  {price > 0 && (
                    <CurrencyAmount amount={price} size="small" color={colors.textSecondary} />
                  )}
                </View>
              </View>
            </View>
          </View>
        </>
      );
    }

    const handleAccept = () => {
      if (showPriceInput) {
        const parsedPrice = parseFloat(priceInput);
        if (isNaN(parsedPrice) || parsedPrice <= 0) {
          return; // Don't proceed if price is invalid
        }
        onAccept?.(parsedPrice);
      } else {
        onAccept?.();
      }
    };

    return (
      <>
        <View style={[styles.contentWrapper, { backgroundColor: getCardBackground() }]}>
          <View style={styles.requestContent}>
            <View style={styles.logoContainer}>
              <CompanyLogo companyId={companyId} size={56} />
              <View style={styles.statusDot}>
                <View style={styles.onlineDot} />
              </View>
            </View>
            <View style={styles.requestInfo}>
              <Text style={styles.requestText}>
                <Text style={styles.companyNameBold}>{companyName}</Text>
                {' is requesting access to '}
                <Text style={styles.dataTypeBold}>{dataType}</Text>
                {price > 0 && (
                  <>
                    {' for '}
                    <CurrencyAmount
                      amount={price}
                      size="small"
                      color={colors.indigoBlue}
                    />
                  </>
                )}
              </Text>
            </View>
          </View>
        </View>
        {showPriceInput && (
          <View style={styles.priceInputContainer}>
            <Text style={styles.priceLabel}>Set Price (ETH)</Text>
            <View style={styles.priceInputWrapper}>
              <TextInput
                style={styles.priceInput}
                value={priceInput}
                onChangeText={setPriceInput}
                placeholder="0.0"
                placeholderTextColor="#A8A8A8"
                keyboardType="decimal-pad"
                editable={!txLoading}
              />
              <Text style={styles.ethSymbol}>ETH</Text>
            </View>
          </View>
        )}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[
              styles.acceptButton,
              (txLoading || (showPriceInput && (!priceInput || parseFloat(priceInput) <= 0))) && styles.disabledButton
            ]}
            onPress={handleAccept}
            activeOpacity={0.8}
            disabled={txLoading || (showPriceInput && (!priceInput || parseFloat(priceInput) <= 0))}
          >
            {txLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={colors.indigoBlue} />
                <Text style={[styles.acceptButtonText, styles.loadingText]}>
                  Processing...
                </Text>
              </View>
            ) : (
              <Text style={styles.acceptButtonText}>Accept Offer</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.declineButton, txLoading && styles.disabledButton]}
            onPress={onDecline}
            activeOpacity={0.8}
            disabled={txLoading}
          >
            <Text style={styles.declineButtonText}>Decline Offer</Text>
          </TouchableOpacity>
        </View>
        {txHash && (
          <Text style={styles.txHashText}>
            Transaction: {txHash.slice(0, 10)}...{txHash.slice(-8)}
          </Text>
        )}
      </>
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: '#FFFFFF',
          borderColor: '#E8E4F7',
        },
        style,
      ]}
    >
      {renderContent()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 0,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E4F7',
    marginBottom: 0,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  contentWrapper: {
    padding: 16,
    borderRadius: 12,
    margin: 16,
    marginBottom: 12,
  },
  requestContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  requestInfo: {
    flex: 1,
    marginLeft: 12,
  },
  requestText: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    lineHeight: 20,
  },
  companyNameBold: {
    fontWeight: '700',
    color: colors.indigoBlue,
  },
  dataTypeBold: {
    fontWeight: '700',
    color: colors.indigoBlue,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  acceptButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 24,
    alignItems: 'center',
    backgroundColor: '#E8E4F7',
  },
  acceptButtonText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
  },
  declineButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 24,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  declineButtonText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
  },
  acceptedContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoContainer: {
    position: 'relative',
  },
  statusDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#4BE4A4',
  },
  acceptedInfo: {
    flex: 1,
    marginLeft: 12,
  },
  acceptedMessage: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    lineHeight: 20,
    color: colors.indigoBlue,
  },
  actionContainer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  primaryButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 24,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Satoshi',
  },
  disabledButton: {
    opacity: 0.5,
  },
  secondaryButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 24,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
  },
  expiresText: {
    fontSize: 12,
    fontFamily: 'Satoshi',
    textAlign: 'center',
    color: colors.textSecondary,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    marginLeft: 8,
  },
  txHashText: {
    fontSize: 11,
    fontFamily: 'Satoshi',
    textAlign: 'center',
    color: colors.textSecondary,
    paddingHorizontal: 16,
    paddingBottom: 12,
    fontStyle: 'italic',
  },
  processingContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  processingInfo: {
    flex: 1,
    marginLeft: 12,
  },
  processingTitle: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    marginBottom: 4,
  },
  processingMessage: {
    fontSize: 13,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    marginBottom: 6,
  },
  processingTime: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: '#FF9500',
  },
  priceInputContainer: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  priceLabel: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    marginBottom: 8,
  },
  priceInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8E4F7',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  priceInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    padding: 0,
  },
  ethSymbol: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    marginLeft: 8,
  },
});
