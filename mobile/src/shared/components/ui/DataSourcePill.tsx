import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { CompanyLogo } from './CompanyLogo';

interface DataSourcePillProps {
  id: string;
  name: string;
  type?: 'bank' | 'service' | 'app';
  count?: string;
  onPress?: () => void;
  selected?: boolean;
  style?: ViewStyle;
}

export const DataSourcePill: React.FC<DataSourcePillProps> = ({
  id,
  name,
  type = 'service',
  count,
  onPress,
  selected = false,
  style,
}) => {
  const { theme } = useTheme();

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: selected
            ? theme.colors.primaryLight
            : theme.colors.surfaceVariant,
          borderColor: selected
            ? theme.colors.primary
            : theme.colors.border,
        },
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!onPress}
    >
      <CompanyLogo companyId={id} size={20} />
      <Text
        style={[
          styles.name,
          {
            color: selected
              ? theme.colors.primary
              : theme.colors.text,
          },
        ]}
      >
        {name}
      </Text>
      {count && (
        <Text
          style={[
            styles.count,
            {
              color: selected
                ? theme.colors.primary
                : theme.colors.textSecondary,
            },
          ]}
        >
          {count}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
    marginBottom: 8,
  },
  name: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginLeft: 6,
  },
  count: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    marginLeft: 4,
  },
});
