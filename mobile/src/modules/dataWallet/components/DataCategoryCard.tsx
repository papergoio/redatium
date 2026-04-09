import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ViewStyle,
} from 'react-native';
import { colors } from '../../../theme/palette';
import { OverflowMenuVertical } from '../../../assets/icons';
import { RemovableChip } from '../../../shared/components/ui/RemovableChip';
import { CurrencyAmount } from '../../../shared/components/ui/CurrencyAmount';

interface CompanyBadge {
  id: string;
  name: string;
}

interface DataCategoryCardProps {
  title: string;
  offerPrice: number;
  dataFrom: CompanyBadge[];
  sharedWith: CompanyBadge[];
  lastSync?: string;
  onFetchData?: () => void;
  onMenuPress?: () => void;
  onEditPrice?: () => void;
  style?: ViewStyle;
}

export const DataCategoryCard: React.FC<DataCategoryCardProps> = ({
  title,
  offerPrice,
  dataFrom,
  sharedWith,
  lastSync,
  onFetchData,
  onMenuPress,
  onEditPrice,
  style,
}) => {
  const renderCompanyBadges = (companies: CompanyBadge[]) => {
    const visibleCompanies = companies.slice(0, 2);
    const remaining = companies.length - 2;

    return (
      <View style={styles.badgesContainer}>
        {visibleCompanies.map((company) => (
          <RemovableChip
            key={company.id}
            id={company.id}
            label={company.name}
            showRemoveButton={false}
            showLogo={true}
            size="small"
          />
        ))}
        {remaining > 0 && (
          <View style={styles.countBadge}>
            <Text style={styles.countText}>+{remaining}</Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, style]}>
      {/* Header with Title and Menu */}
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Pressable
          style={styles.menuButton}
          onPress={onMenuPress}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <OverflowMenuVertical width={20} height={20} fill={colors.indigoBlue} />
        </Pressable>
      </View>

      {/* Offer Price */}
      <View style={styles.priceSection}>
        <Text style={styles.priceLabel}>Offer price:</Text>
        <View style={styles.priceRow}>
          <CurrencyAmount
            amount={offerPrice}
            size="large"
            color={colors.indigoBlue}
          />
          {onEditPrice && (
            <Pressable
              style={styles.editButton}
              onPress={onEditPrice}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.editButtonText}>Edit</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Data From */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Data from:</Text>
        {renderCompanyBadges(dataFrom)}
      </View>

      {/* Shared With */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Shared with:</Text>
        {renderCompanyBadges(sharedWith)}
      </View>

      {/* Footer with Last Sync and Fetch Button */}
      {/* {lastSync && (
        <View style={styles.footer}>
          <Text style={styles.lastSyncText}>Last sync: {lastSync}</Text>
          <Pressable
            style={styles.fetchButton}
            onPress={onFetchData}
          >
            <Text style={styles.fetchButtonText}>Fetch Data</Text>
          </Pressable>
        </View>
      )} */}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 20,
    marginRight: 12,
    width: 300,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    flex: 1,
    marginRight: 8,
  },
  menuButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  priceSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  priceLabel: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 8,
    fontFamily: 'Satoshi',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  editButton: {
    backgroundColor: '#E8E4F7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  editButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  section: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 8,
    fontFamily: 'Satoshi',
  },
  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  countBadge: {
    backgroundColor: '#E8E4F7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  countText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.gray,
  },
  lastSyncText: {
    fontSize: 12,
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  fetchButton: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  fetchButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
    fontFamily: 'Satoshi',
  },
});
