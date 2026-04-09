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
import { CompanyLogo } from '../../../shared/components/ui/CompanyLogo';

interface PendingRequestCardProps {
  companyId: string;
  companyName: string;
  dataType: string;
  onPress?: () => void;
  style?: ViewStyle;
}

export const PendingRequestCard: React.FC<PendingRequestCardProps> = ({
  companyId,
  companyName,
  dataType,
  onPress,
  style,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.secondaryLight,
          borderColor: theme.colors.border,
        },
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!onPress}
    >
      <View style={styles.content}>
        <CompanyLogo companyId={companyId} size={40} />
        <View style={styles.textContainer}>
          <Text style={[styles.companyName, { color: theme.colors.primary }]}>
            {companyName}
          </Text>
          <Text style={[styles.requestText, { color: theme.colors.text }]}>
            {t('requests.isRequesting')} <Text style={styles.dataType}>{dataType}</Text> {t('requests.dataAccess')}.
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
    marginLeft: 12,
  },
  companyName: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: 4,
  },
  requestText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    lineHeight: 20,
  },
  dataType: {
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});
