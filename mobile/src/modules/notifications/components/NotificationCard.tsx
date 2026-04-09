import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { UserAvatar } from '../../../assets/icons';
import { PrimaryButton } from '../../../shared/components/buttons/PrimaryButton';
import { useTranslation } from '../../../localization/useTranslation';
import { colors, typography } from '../../../theme/palette';

interface NotificationCardProps {
  userId: string;
  requestType: string; // e.g., 'Loan Payments'
  timestamp: string;
  onTransferPress?: () => void;
  style?: ViewStyle;
}

export const NotificationCard: React.FC<NotificationCardProps> = ({
  userId,
  requestType,
  timestamp,
  onTransferPress,
  style,
}) => {
  const { t } = useTranslation();

  return (
    <View style={[styles.container, style]}>
      {/* Avatar */}
      <View style={styles.avatarContainer}>
        <UserAvatar width={40} height={40} fill={colors.indigoBlue} />
      </View>

      {/* Content */}
      <View style={styles.textContent}>
        <Text style={styles.message}>
          {t('notifications.userAccepted', { userId: `#${userId}`, requestType })}
          {' '}
          <Text style={styles.messageBold}>
            {t('notifications.readyToTransfer')}
          </Text>
        </Text>

        {/* Button and Timestamp Row */}
        <View style={styles.buttonRow}>
          <PrimaryButton
            labelKey="notifications.transferNow"
            onPress={onTransferPress || (() => console.log('Transfer pressed'))}
            variant="primary"
            size="small"
            style={styles.button}
            textStyle={styles.buttonText}
          />

          {/* Timestamp */}
          <Text style={styles.timestamp}>{timestamp}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 16,
    backgroundColor: 'transparent',
  },
  avatarContainer: {
    marginRight: 12,
  },
  textContent: {
    flex: 1,
  },
  message: {
    ...typography.bodyRegular,
    color: colors.darkGray,
    marginBottom: 12,
    fontSize: 14,
    lineHeight: 20,
  },
  messageBold: {
    ...typography.titleBold,
    color: colors.indigoBlue,
    fontSize: 14,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  button: {
    alignSelf: 'flex-start',
    paddingHorizontal: 20,
  },
  buttonText: {
    color: colors.white,
  },
  timestamp: {
    fontSize: 12,
    color: colors.textLight,
    fontFamily: 'Satoshi',
  },
});
