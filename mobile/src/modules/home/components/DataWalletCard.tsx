import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';
import { colors, typography } from '../../../theme/palette';
import {
  PiggyBankSlot,
  Location,
  Theater,
  HealthCross,
  UserAvatar,
  Vector,
  Vector1,
} from '../../../assets/icons';

export type DataWalletType = 'banking' | 'location' | 'browsing' | 'health' | 'social';

interface DataWalletCardProps {
  type: DataWalletType;
  requestCount?: number;
  sharingCount?: number;
  onPress?: () => void;
  isEmpty?: boolean;
  comingSoon?: boolean;
  style?: ViewStyle;
  width?: number;
  height?: number;
}

const dataTypeConfig = {
  banking: {
    icon: PiggyBankSlot,
    color: colors.indigoBlue,
  },
  location: {
    icon: Location,
    color: colors.indigoBlue,
  },
  browsing: {
    icon: Theater,
    color: colors.indigoBlue,
  },
  health: {
    icon: HealthCross,
    color: colors.indigoBlue,
  },
  social: {
    icon: UserAvatar,
    color: colors.indigoBlue,
  },
};

export const DataWalletCard: React.FC<DataWalletCardProps> = ({
  type,
  requestCount = 0,
  sharingCount = 0,
  onPress,
  isEmpty = false,
  comingSoon = false,
  style,
  width = 190,
  height = 146,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const config = dataTypeConfig[type];
  const title = t(`home.${type}Data`);
  const IconComponent = config.icon;

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          opacity: isEmpty || comingSoon ? 0.6 : 1,
          width,
          minHeight: height,
        },
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={isEmpty || comingSoon}
    >
      {/* Inner white container */}
      <View style={[styles.innerContainer, { minHeight: height - 42 }]}>
        {/* Icon */}
        <View style={styles.iconContainer}>
          <IconComponent
            width={24}
            height={24}
            fill={config.color}
          />
        </View>

        {/* Title */}
        <Text
          style={styles.title}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {title}
        </Text>
      </View>

      {/* Stats - Outside white container */}
      {comingSoon ? (
        <View style={styles.comingSoonContainer}>
          <Text style={styles.comingSoonText}>Coming Soon</Text>
        </View>
      ) : !isEmpty ? (
        <View style={styles.statsContainer}>
          {requestCount > 0 && (
            <Text
              style={styles.stats}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {requestCount} Requests
            </Text>
          )}
          {sharingCount > 0 && (
            <Text
              style={[styles.stats, { color: colors.textSecondary }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {t('dataWallet.sharingWith', { count: sharingCount })}
            </Text>
          )}
        </View>
      ) : (
        <Text
          style={[styles.emptyText, { color: colors.textLight }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {t('dataWallet.noRequests')}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 4,
    paddingBottom: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    marginBottom: 0,
    backgroundColor: colors.lavenderBorder,
    elevation: 0,
  },
  innerContainer: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    justifyContent: 'space-between',
  },
  iconContainer: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    ...typography.titleBold,
    color: colors.indigoBlue,
    lineHeight: 20,
    flexShrink: 1,
  },
  statsContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 2,
  },
  stats: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
    lineHeight: 16,
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '400',
    fontFamily: 'Satoshi',
    paddingHorizontal: 16,
    paddingTop: 8,
    lineHeight: 16,
  },
  comingSoonContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  comingSoonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    lineHeight: 16,
  },
});
