import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ViewStyle,
} from 'react-native';
import { colors, typography } from '../theme/palette';
import { CurrencyAmount } from '../shared/components/ui/CurrencyAmount';
import { HealthDataset } from '../slices/healthDataSlice';

interface HealthDatasetListItemProps {
  dataset: HealthDataset;
  onPress?: () => void;
  style?: ViewStyle;
  showDivider?: boolean;
}

export const HealthDatasetListItem: React.FC<HealthDatasetListItemProps> = ({
  dataset,
  onPress,
  style,
  showDivider = true,
}) => {
  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDataTypes = (dataTypes: string[]) => {
    if (dataTypes.length === 0) return 'No data';
    if (dataTypes.length <= 2) return dataTypes.join(', ');
    return `${dataTypes.slice(0, 2).join(', ')} +${dataTypes.length - 2} more`;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <>
      <Pressable
        style={[styles.container, style]}
        onPress={onPress}
        disabled={!onPress}
      >
        <View style={styles.leftContent}>
          <Text style={styles.title} numberOfLines={1}>
            {dataset.description || 'Health Data Snapshot'}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {formatDataTypes(dataset.dataTypes)}
          </Text>
          <View style={styles.metadataRow}>
            <Text style={styles.metadata}>
              {formatDate(dataset.timestamp)}
            </Text>
            <Text style={styles.metadata}> • </Text>
            <Text style={styles.metadata}>
              {dataset.recordCount} records
            </Text>
            <Text style={styles.metadata}> • </Text>
            <Text style={styles.metadata}>
              {formatFileSize(dataset.fileSize)}
            </Text>
          </View>
        </View>

        <CurrencyAmount
          amount={dataset.price}
          size="medium"
          color={colors.indigoBlue}
          showPlus={false}
          style={styles.amount}
        />
      </Pressable>

      {showDivider && <View style={styles.divider} />}
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  leftContent: {
    flex: 1,
  },
  title: {
    ...typography.titleBold,
    color: colors.indigoBlue,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textLight,
    fontFamily: 'Satoshi',
    fontWeight: '400',
    lineHeight: 20,
    marginBottom: 4,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metadata: {
    fontSize: 12,
    color: colors.textLight,
    fontFamily: 'Satoshi',
    fontWeight: '400',
  },
  amount: {
    marginLeft: 16,
  },
  divider: {
    height: 1,
    backgroundColor: colors.gray,
  },
});
