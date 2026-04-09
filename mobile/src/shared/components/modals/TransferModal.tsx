import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Dimensions,
  Animated,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';
import { PrimaryButton } from '../buttons/PrimaryButton';
import { PixelPattern } from '../ui/PixelPattern';

const { width: screenWidth } = Dimensions.get('window');

export type ModalType = 'transferring' | 'waiting' | 'success' | 'error';

interface TransferModalProps {
  visible: boolean;
  type: ModalType;
  progress?: number; // 0-100
  title?: string;
  message?: string;
  onCancel?: () => void;
  onClose?: () => void;
  onRetry?: () => void;
}

export const TransferModal: React.FC<TransferModalProps> = ({
  visible,
  type,
  progress = 0,
  title,
  message,
  onCancel,
  onClose,
  onRetry,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const progressAnim = useRef(new Animated.Value(0)).current;
  const dotAnimations = useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;

  useEffect(() => {
    if (type === 'transferring' && progress > 0) {
      Animated.timing(progressAnim, {
        toValue: progress,
        duration: 500,
        useNativeDriver: false,
      }).start();
    }
  }, [progress, type]);

  useEffect(() => {
    if (type === 'waiting') {
      const createDotAnimation = (dot: Animated.Value, delay: number) => {
        return Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(dot, {
              toValue: 1,
              duration: 400,
              useNativeDriver: true,
            }),
            Animated.timing(dot, {
              toValue: 0,
              duration: 400,
              useNativeDriver: true,
            }),
          ]),
        );
      };

      Animated.parallel([
        createDotAnimation(dotAnimations[0], 0),
        createDotAnimation(dotAnimations[1], 200),
        createDotAnimation(dotAnimations[2], 400),
      ]).start();
    }
  }, [type]);

  const getModalTitle = () => {
    if (title) return title;
    switch (type) {
      case 'transferring':
        return t('transfer.transferring');
      case 'waiting':
        return t('transfer.waiting');
      case 'success':
        return t('transfer.success');
      case 'error':
        return t('common.error');
      default:
        return '';
    }
  };

  const getModalMessage = () => {
    if (message) return message;
    switch (type) {
      case 'transferring':
        return t('transfer.transferMessage');
      case 'waiting':
        return t('transfer.waitingMessage');
      default:
        return '';
    }
  };

  const renderContent = () => {
    switch (type) {
      case 'transferring':
        return (
          <>
            <Text style={[styles.percentage, { color: theme.colors.primary }]}>
              {progress}%
            </Text>
            <View style={styles.progressContainer}>
              <View
                style={[
                  styles.progressBackground,
                  { backgroundColor: theme.colors.primaryLight },
                ]}
              >
                <Animated.View
                  style={[
                    styles.progressBar,
                    {
                      backgroundColor: theme.colors.primary,
                      width: progressAnim.interpolate({
                        inputRange: [0, 100],
                        outputRange: ['0%', '100%'],
                      }),
                    },
                  ]}
                />
                <PixelPattern
                  width={screenWidth - 80}
                  height={40}
                  pixelSize={6}
                  color={theme.colors.primary}
                  opacity={0.2}
                />
              </View>
            </View>
          </>
        );

      case 'waiting':
        return (
          <View style={styles.waitingContainer}>
            <View style={styles.dotsContainer}>
              {dotAnimations.map((dot, index) => (
                <Animated.View
                  key={index}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: theme.colors.primary,
                      transform: [
                        {
                          scale: dot.interpolate({
                            inputRange: [0, 1],
                            outputRange: [1, 1.5],
                          }),
                        },
                      ],
                      opacity: dot.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.3, 1],
                      }),
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        );

      case 'success':
        return (
          <View style={styles.successContainer}>
            <View
              style={[
                styles.successIcon,
                { backgroundColor: theme.colors.success },
              ]}
            >
              <Text style={styles.successIconText}>✓</Text>
            </View>
          </View>
        );

      case 'error':
        return (
          <View style={styles.errorContainer}>
            <View
              style={[
                styles.errorIcon,
                { backgroundColor: theme.colors.error },
              ]}
            >
              <Text style={styles.errorIconText}>!</Text>
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose || onCancel}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.modalContent,
            { backgroundColor: theme.colors.surface },
          ]}
        >
          <Text style={[styles.title, { color: theme.colors.primary }]}>
            {getModalTitle()}
          </Text>

          {renderContent()}

          {getModalMessage() && (
            <Text
              style={[
                styles.message,
                { color: theme.colors.textSecondary },
              ]}
            >
              {getModalMessage()}
            </Text>
          )}

          <View style={styles.buttonContainer}>
            {(type === 'transferring' || type === 'waiting') && onCancel && (
              <PrimaryButton
                label={t('common.cancel')}
                onPress={onCancel}
                variant="primary"
                fullWidth
              />
            )}
            {type === 'success' && onClose && (
              <PrimaryButton
                label={t('common.done')}
                onPress={onClose}
                variant="primary"
                fullWidth
              />
            )}
            {type === 'error' && (
              <>
                {onRetry && (
                  <PrimaryButton
                    label={t('common.retry')}
                    onPress={onRetry}
                    variant="primary"
                    fullWidth
                    style={{ marginBottom: 12 }}
                  />
                )}
                {onClose && (
                  <PrimaryButton
                    label={t('common.close')}
                    onPress={onClose}
                    variant="outline"
                    fullWidth
                  />
                )}
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: 24,
    textAlign: 'center',
  },
  percentage: {
    fontSize: 48,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    marginBottom: 16,
  },
  progressContainer: {
    width: '100%',
    marginBottom: 24,
  },
  progressBackground: {
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  progressBar: {
    height: '100%',
    borderRadius: 20,
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 1,
  },
  waitingContainer: {
    paddingVertical: 32,
  },
  dotsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  successContainer: {
    paddingVertical: 24,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successIconText: {
    color: '#FFFFFF',
    fontSize: 40,
    fontWeight: 'bold',
  },
  errorContainer: {
    paddingVertical: 24,
  },
  errorIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorIconText: {
    color: '#FFFFFF',
    fontSize: 40,
    fontWeight: 'bold',
  },
  message: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  buttonContainer: {
    width: '100%',
  },
});
