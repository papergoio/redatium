import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';
import { ChipGroup, ChipData } from '../../../shared/components/ui/ChipGroup';
import { Icon } from '../../../shared/components/ui/Icon';

interface EditableDataSectionProps {
  title: string;
  items: ChipData[];
  onRemoveItem?: (itemId: string) => void;
  onAddNew?: () => void;
  onEditAll?: () => void;
  showAddButton?: boolean;
  showEditButton?: boolean;
  emptyMessage?: string;
  style?: ViewStyle;
}

export const EditableDataSection: React.FC<EditableDataSectionProps> = ({
  title,
  items,
  onRemoveItem,
  onAddNew,
  onEditAll,
  showAddButton = true,
  showEditButton = false,
  emptyMessage,
  style,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.container, style]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.textSecondary }]}>
          {title}
        </Text>
        {showEditButton && onEditAll && (
          <TouchableOpacity
            onPress={onEditAll}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon name="edit" size={20} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Content */}
      {items.length > 0 ? (
        <ChipGroup
          chips={items}
          onRemoveChip={onRemoveItem}
          showRemoveButton={!!onRemoveItem}
          showLogo={true}
          chipSize="medium"
          style={styles.chipGroup}
        />
      ) : (
        emptyMessage && (
          <Text
            style={[
              styles.emptyMessage,
              { color: theme.colors.textTertiary },
            ]}
          >
            {emptyMessage}
          </Text>
        )
      )}

      {/* Add Button */}
      {showAddButton && onAddNew && (
        <TouchableOpacity
          style={[
            styles.addButton,
            {
              backgroundColor: theme.colors.surfaceVariant,
              borderColor: theme.colors.border,
            },
          ]}
          onPress={onAddNew}
          activeOpacity={0.7}
        >
          <Icon name="plus" size={16} color={theme.colors.primary} />
          <Text
            style={[
              styles.addButtonText,
              { color: theme.colors.primary },
            ]}
          >
            {t('common.addNew')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  chipGroup: {
    marginBottom: 12,
  },
  emptyMessage: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    fontStyle: 'italic',
    marginVertical: 12,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignSelf: 'flex-start',
  },
  addButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    fontWeight: '500',
    marginLeft: 6,
  },
});
