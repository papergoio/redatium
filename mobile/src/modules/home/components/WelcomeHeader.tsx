import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';

interface WelcomeHeaderProps {
  userName?: string;
  title?: string;
  subtitle?: string;
  style?: ViewStyle;
}

export const WelcomeHeader: React.FC<WelcomeHeaderProps> = ({
  userName,
  title,
  subtitle,
  style,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.container, style]}>
      {userName && (
        <Text style={[styles.welcome, { color: theme.colors.textSecondary }]}>
          {t('common.welcome', { name: userName })}
        </Text>
      )}
      {title && (
        <Text style={[styles.title, { color: theme.colors.primary }]}>
          {title}
        </Text>
      )}
      {subtitle && (
        <Text style={[styles.subtitle, { color: theme.colors.textTertiary }]}>
          {subtitle}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  welcome: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginBottom: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginTop: 4,
  },
});
