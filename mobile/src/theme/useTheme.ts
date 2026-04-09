import { useContext } from 'react';
import { ThemeContext } from './ThemeProvider';

// This hook is now just a re-export wrapper for the ThemeProvider's context
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};
