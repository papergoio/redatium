import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Theme, themes, lightTheme, darkTheme } from './themes';

interface ThemeContextType {
  theme: Theme;
  setTheme: (themeName: string) => void;
  availableThemes: string[];
}

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [currentTheme, setCurrentTheme] = useState<Theme>(lightTheme);
  const [selectedThemeName, setSelectedThemeName] = useState<string>('auto');

  useEffect(() => {
    loadSavedTheme();
  }, []);

  useEffect(() => {
    if (selectedThemeName === 'auto') {
      // Use system theme
      setCurrentTheme(systemColorScheme === 'dark' ? darkTheme : lightTheme);
    }
  }, [systemColorScheme, selectedThemeName]);

  const loadSavedTheme = async () => {
    try {
      const savedTheme = await AsyncStorage.getItem('selectedTheme');
      if (savedTheme) {
        setSelectedThemeName(savedTheme);
        if (savedTheme !== 'auto' && themes[savedTheme]) {
          setCurrentTheme(themes[savedTheme]);
        }
      }
    } catch (error) {
      console.error('Error loading saved theme:', error);
    }
  };

  const setTheme = async (themeName: string) => {
    try {
      setSelectedThemeName(themeName);

      if (themeName === 'auto') {
        // Use system theme
        setCurrentTheme(systemColorScheme === 'dark' ? darkTheme : lightTheme);
      } else if (themes[themeName]) {
        setCurrentTheme(themes[themeName]);
      }

      await AsyncStorage.setItem('selectedTheme', themeName);
    } catch (error) {
      console.error('Error saving theme:', error);
    }
  };

  const availableThemes = ['light', 'dark', 'highContrast', 'auto'];

  return (
    <ThemeContext.Provider value={{ theme: currentTheme, setTheme, availableThemes }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};
