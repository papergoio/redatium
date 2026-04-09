export interface Theme {
  name: string;
  dark: boolean;
  colors: {
    // Primary
    primary: string;
    primaryDark: string;
    primaryLight: string;

    // Secondary
    secondary: string;
    secondaryLight: string;

    // Semantic
    success: string;
    warning: string;
    error: string;
    destructive: string;
    info: string;

    // Surface
    background: string;
    surface: string;
    surfaceVariant: string;
    surfaceModal: string;

    // Text
    text: string;
    textSecondary: string;
    textTertiary: string;
    textInverse: string;

    // Borders
    border: string;
    borderLight: string;

    // Onboarding specific
    indigoBlue: string;
    mintGreen: string;
    lightBlue: string;
    white: string;

    // Special
    gradient: string[];
    pixelPattern: string;
    shadow: string;
  };

  typography: {
    fontFamily: string;
    title: {
      fontSize: number;
      fontWeight: string;
    };
    subtitle: {
      fontSize: number;
      fontWeight: string;
    };
    body: {
      fontSize: number;
      fontWeight: string;
    };
    button: {
      fontSize: number;
      fontWeight: string;
    };
    caption: {
      fontSize: number;
      fontWeight: string;
    };
  };

  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
  };

  borderRadius: {
    small: number;
    medium: number;
    large: number;
    xlarge: number;
  };
}

const baseTypography = {
  fontFamily: 'Satoshi',
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  body: {
    fontSize: 16,
    fontWeight: '400',
  },
  button: {
    fontSize: 16,
    fontWeight: '600',
  },
  caption: {
    fontSize: 12,
    fontWeight: '400',
  },
};

const baseSpacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

const baseBorderRadius = {
  small: 4,
  medium: 8,
  large: 12,
  xlarge: 16,
};

export const lightTheme: Theme = {
  name: 'light',
  dark: false,
  colors: {
    primary: '#5B43C6',
    primaryDark: '#3B23A6',
    primaryLight: '#7B63E6',
    secondary: '#DFF3E4',
    secondaryLight: '#2A6B5F',
    success: '#4BE4A4',
    warning: '#FFB84D',
    error: '#FF5757',
    destructive: '#F22000',
    info: '#4D9FFF',
    background: '#0F0B1F',
    surface: '#EBE9F6',
    surfaceVariant: '#252041',
    surfaceModal: '#EBE9F9',
    text: '#FFFFFF',
    textSecondary: '#B8B0D4',
    textTertiary: '#8B7FE4',
    textInverse: '#FFFFFF',
    border: '#342D52',
    borderLight: '#2A2444',
    indigoBlue: '#3B23A6',
    mintGreen: '#DFF3E4',
    lightBlue: '#E8F4FF',
    white: '#FFFFFF',
    gradient: ['#5B43C6', '#3B23A6'],
    pixelPattern: '#342D52',
    shadow: 'rgba(0, 0, 0, 0.4)',
  },
  typography: baseTypography,
  spacing: baseSpacing,
  borderRadius: baseBorderRadius,
};

export const darkTheme: Theme = {
  name: 'dark',
  dark: true,
  colors: {
    primary: '#5B43C6',
    primaryDark: '#3B23A6',
    primaryLight: '#7B63E6',
    secondary: '#DFF3E4',
    secondaryLight: '#2A6B5F',
    success: '#4BE4A4',
    warning: '#FFB84D',
    error: '#FF5757',
    destructive: '#F22000',
    info: '#4D9FFF',
    background: '#0F0B1F',
    surface: '#EBE9F6',
    surfaceVariant: '#252041',
    surfaceModal: '#EBE9F9',
    text: '#FFFFFF',
    textSecondary: '#B8B0D4',
    textTertiary: '#8B7FE4',
    textInverse: '#FFFFFF',
    border: '#342D52',
    borderLight: '#2A2444',
    indigoBlue: '#3B23A6',
    mintGreen: '#DFF3E4',
    lightBlue: '#E8F4FF',
    white: '#FFFFFF',
    gradient: ['#5B43C6', '#3B23A6'],
    pixelPattern: '#342D52',
    shadow: 'rgba(0, 0, 0, 0.4)',
  },
  typography: baseTypography,
  spacing: baseSpacing,
  borderRadius: baseBorderRadius,
};

export const highContrastTheme: Theme = {
  name: 'highContrast',
  dark: false,
  colors: {
    primary: '#3B23A6',
    primaryDark: '#2B1896',
    primaryLight: '#5B3FC6',
    secondary: '#00D4AA',
    secondaryLight: '#B0FFE0',
    success: '#00C853',
    warning: '#FF6F00',
    error: '#D50000',
    destructive: '#F22000',
    info: '#0091EA',
    background: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceVariant: '#F5F5F5',
    surfaceModal: '#EEEEEE',
    text: '#000000',
    textSecondary: '#424242',
    textTertiary: '#757575',
    textInverse: '#FFFFFF',
    border: '#000000',
    borderLight: '#BDBDBD',
    indigoBlue: '#3B23A6',
    mintGreen: '#DFF3E4',
    lightBlue: '#E8F4FF',
    white: '#FFFFFF',
    gradient: ['#3B23A6', '#5B3FC6'],
    pixelPattern: '#E0E0E0',
    shadow: 'rgba(0, 0, 0, 0.3)',
  },
  typography: baseTypography,
  spacing: baseSpacing,
  borderRadius: baseBorderRadius,
};

export const themes: { [key: string]: Theme } = {
  light: lightTheme,
  dark: darkTheme,
  highContrast: highContrastTheme,
};
