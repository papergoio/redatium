import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppHeader } from '../../../shared/components/ui/AppHeader';
import { Icon } from '../../../shared/components/ui/Icon';
import { useTheme } from '../../../theme/useTheme';
import { dummyUser, dummyLanguages } from '../../../data/dummyData';

interface SettingItemProps {
  icon: string;
  label: string;
  value?: string;
  onPress?: () => void;
  hasArrow?: boolean;
  hasSwitch?: boolean;
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
}

const SettingItem: React.FC<SettingItemProps> = ({
  icon,
  label,
  value,
  onPress,
  hasArrow = true,
  hasSwitch = false,
  switchValue = false,
  onSwitchChange,
}) => {
  return (
    <TouchableOpacity
      style={styles.settingItem}
      onPress={onPress}
      disabled={hasSwitch}
    >
      <View style={styles.settingItemLeft}>
        <View style={styles.iconContainer}>
          <Icon name={icon} size={20} color="#5B3FE4" />
        </View>
        <Text style={styles.settingLabel}>{label}</Text>
      </View>
      <View style={styles.settingItemRight}>
        {value && <Text style={styles.settingValue}>{value}</Text>}
        {hasSwitch && (
          <Switch
            value={switchValue}
            onValueChange={onSwitchChange}
            trackColor={{ false: '#E4E0FF', true: '#5B3FE4' }}
            thumbColor="#FFFFFF"
          />
        )}
        {hasArrow && !hasSwitch && (
          <Icon name="chevron-right" size={20} color="#9B8FD4" />
        )}
      </View>
    </TouchableOpacity>
  );
};

const SettingsScreen = () => {
  const navigation = useNavigation();
  const { theme } = useTheme();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState('en');
  const [currentTheme, setCurrentTheme] = useState('auto');

  useEffect(() => {
    const loadTheme = async () => {
      const savedTheme = await AsyncStorage.getItem('selectedTheme');
      if (savedTheme) {
        setCurrentTheme(savedTheme);
      }
    };
    loadTheme();
  }, []);

  const handleLanguageChange = () => {
    navigation.navigate('LanguageSelector' as never);
  };

  const handleThemeChange = () => {
    navigation.navigate('ThemeSelector' as never);
  };

  const handlePrivacy = () => {
    console.log('Navigate to privacy settings');
  };

  const handleAccount = () => {
    console.log('Navigate to account settings');
  };

  const handleHelp = () => {
    console.log('Navigate to help & support');
  };

  const handleAbout = () => {
    console.log('Navigate to about');
  };

  const handleLogout = () => {
    // Reset navigation to login/onboarding
    navigation.reset({
      index: 0,
      routes: [{ name: 'OnboardingScreen1' as never }],
    });
  };

  const getCurrentLanguageName = () => {
    const lang = dummyLanguages.find(l => l.code === currentLanguage);
    return lang?.nativeName || 'English';
  };

  const getCurrentThemeName = () => {
    if (currentTheme === 'auto') return 'System Default';
    if (currentTheme === 'dark') return 'Dark';
    if (currentTheme === 'light') return 'Light';
    return 'System Default';
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Settings"
        showBack={true}
        showLogo={false}
        showNotifications={false}
        showProfile={false}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileSection}>
          <View style={styles.profileAvatar}>
            <Text style={styles.profileInitial}>
              {dummyUser.name[0].toUpperCase()}
            </Text>
          </View>
          <Text style={styles.profileName}>{dummyUser.name}</Text>
          <Text style={styles.profileWallet}>{dummyUser.walletAddress}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>
          <View style={styles.settingsList}>
            <SettingItem
              icon="language"
              label="Language"
              value={getCurrentLanguageName()}
              onPress={handleLanguageChange}
            />
            <SettingItem
              icon="palette"
              label="Theme"
              value={getCurrentThemeName()}
              onPress={handleThemeChange}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Security</Text>
          <View style={styles.settingsList}>
            <SettingItem
              icon="shield"
              label="Privacy"
              onPress={handlePrivacy}
            />
            <SettingItem
              icon="fingerprint"
              label="Biometric Authentication"
              hasSwitch={true}
              switchValue={biometricsEnabled}
              onSwitchChange={setBiometricsEnabled}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notifications</Text>
          <View style={styles.settingsList}>
            <SettingItem
              icon="bell"
              label="Push Notifications"
              hasSwitch={true}
              switchValue={notificationsEnabled}
              onSwitchChange={setNotificationsEnabled}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>General</Text>
          <View style={styles.settingsList}>
            <SettingItem
              icon="user"
              label="Account"
              onPress={handleAccount}
            />
            <SettingItem
              icon="help"
              label="Help & Support"
              onPress={handleHelp}
            />
            <SettingItem
              icon="info"
              label="About"
              onPress={handleAbout}
            />
          </View>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Icon name="logout" size={20} color="#FF5757" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F7FE',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  profileSection: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  profileAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#5B3FE4',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  profileInitial: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  profileName: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1A1147',
    marginBottom: 8,
  },
  profileWallet: {
    fontSize: 14,
    color: '#6B5FA4',
    letterSpacing: 0.5,
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9B8FD4',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  settingsList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0FF',
  },
  settingItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingLabel: {
    fontSize: 16,
    color: '#1A1147',
    fontWeight: '500',
  },
  settingItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingValue: {
    fontSize: 14,
    color: '#6B5FA4',
    marginRight: 8,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 30,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFE5E5',
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF5757',
    marginLeft: 8,
  },
});

export default SettingsScreen;
