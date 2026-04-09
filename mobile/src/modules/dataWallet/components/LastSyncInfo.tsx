import React from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';

interface LastSyncInfoProps {
  lastSyncDate?: string;
  onFetchData?: () => void;
  fetchButtonLabel?: string;
  style?: ViewStyle;
}

export const LastSyncInfo: React.FC<LastSyncInfoProps> = ({
  lastSyncDate,
  onFetchData,
  fetchButtonLabel,
  style,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.container, style]}>
      {lastSyncDate && (
        <Text style={[styles.syncText, { color: theme.colors.textTertiary }]}>
          {t('dataTypes.lastSync', { date: lastSyncDate })}
        </Text>
      )}
      {onFetchData && (
        <Pressable
          style={[
            styles.fetchButton,
            {
              borderColor: theme.colors.primary,
            },
          ]}
          onPress={onFetchData}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.fetchButtonText,
              { color: theme.colors.primary },
            ]}
          >
            {fetchButtonLabel || t('dataTypes.fetchData')}
          </Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  syncText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  fetchButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  fetchButtonText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});
