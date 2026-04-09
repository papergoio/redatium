import React from 'react';
import { View, Text, StyleSheet, Image, ImageSourcePropType } from 'react-native';
import { useTheme } from '../../../theme/useTheme';

interface CompanyLogoProps {
  companyId: string;
  size?: number;
  fallbackColor?: string;
}

// Company logo images mapping
const companyLogos: { [key: string]: ImageSourcePropType } = {
  // Add company logos here as they become available
  'national-bank-of-greece': require('../../../assets/images/dd8871016ee5273f28acbe5648073eae2c714b8b.png'),
  'national bank of greece': require('../../../assets/images/dd8871016ee5273f28acbe5648073eae2c714b8b.png'),
  'nbg': require('../../../assets/images/dd8871016ee5273f28acbe5648073eae2c714b8b.png'),
};

// Mock company colors for demonstration
const companyColors: { [key: string]: string } = {
  spendlytics: '#6C63FF',
  urbanflow: '#4ECDC4',
  finscope: '#45B7D1',
  eurobank: '#002D72',
  revolut: '#191C1F',
  'national-bank-of-greece': '#002D72',
  'national bank of greece': '#002D72',
};

export const CompanyLogo: React.FC<CompanyLogoProps> = ({
  companyId,
  size = 40,
  fallbackColor,
}) => {
  const { theme } = useTheme();
  const companyKey = companyId.toLowerCase();
  const logoImage = companyLogos[companyKey];

  const getInitials = (id: string) => {
    const words = id.split(/[-_]/);
    if (words.length > 1) {
      return words.map(w => w[0].toUpperCase()).join('').substring(0, 2);
    }
    return id.substring(0, 2).toUpperCase();
  };

  const backgroundColor = companyColors[companyKey] ||
                         fallbackColor ||
                         theme.colors.primary;

  // If logo image is available, render it
  if (logoImage) {
    return (
      <View
        style={[
          styles.container,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: '#FFFFFF',
            overflow: 'hidden',
          },
        ]}
      >
        <Image
          source={logoImage}
          style={{
            width: size,
            height: size,
          }}
          resizeMode="cover"
        />
      </View>
    );
  }

  // Fallback to initials
  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
        },
      ]}
    >
      <Text
        style={[
          styles.initials,
          {
            fontSize: size * 0.4,
            color: '#FFFFFF',
          },
        ]}
      >
        {getInitials(companyId)}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});
