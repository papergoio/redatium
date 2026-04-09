import React, { ReactNode } from 'react';
import { I18nManager } from 'react-native';
import './i18n';

interface LocalizationProviderProps {
  children: ReactNode;
}

export const LocalizationProvider: React.FC<LocalizationProviderProps> = ({ children }) => {
  // i18next handles everything, this is just a wrapper for compatibility
  return <>{children}</>;
};
