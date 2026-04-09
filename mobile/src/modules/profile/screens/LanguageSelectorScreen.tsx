import React, { useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { AppHeader } from '../../../shared/components/ui/AppHeader';
import { Icon } from '../../../shared/components/ui/Icon';
import { dummyLanguages } from '../../../data/dummyData';

interface LanguageItemProps {
  code: string;
  name: string;
  nativeName: string;
  isSelected: boolean;
  onPress: () => void;
}

const LanguageItem: React.FC<LanguageItemProps> = ({
  code,
  name,
  nativeName,
  isSelected,
  onPress,
}) => {
  return (
    <TouchableOpacity style={styles.languageItem} onPress={onPress}>
      <View style={styles.languageInfo}>
        <Text style={styles.nativeName}>{nativeName}</Text>
        <Text style={styles.englishName}>{name}</Text>
      </View>
      {isSelected && (
        <View style={styles.checkmark}>
          <Icon name="check" size={20} color="#5B3FE4" />
        </View>
      )}
    </TouchableOpacity>
  );
};

const LanguageSelectorScreen = () => {
  const navigation = useNavigation();
  const [selectedLanguage, setSelectedLanguage] = useState('en');


  const handleLanguageSelect = (code: string) => {
    setSelectedLanguage(code);
    // In a real app, this would:
    // 1. Update the app's language
    // 2. Save to AsyncStorage
    // 3. Navigate back
    setTimeout(() => {
      navigation.goBack();
    }, 300);
  };

  // Extended language list for demonstration
  const allLanguages = [
    ...dummyLanguages,
    { code: 'zh', name: 'Chinese', nativeName: '中文' },
    { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
    { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
    { code: 'ru', name: 'Russian', nativeName: 'Русский' },
    { code: 'ja', name: 'Japanese', nativeName: '日本語' },
    { code: 'ko', name: 'Korean', nativeName: '한국어' },
  ];

  return (
    <View style={styles.container}>
      <AppHeader
        title="Select Language"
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
        <View style={styles.searchContainer}>
          <View style={styles.searchBox}>
            <Icon name="search" size={20} color="#9B8FD4" />
            <Text style={styles.searchPlaceholder}>Search languages...</Text>
          </View>
        </View>

        <View style={styles.languagesList}>
          {allLanguages.map((language) => (
            <LanguageItem
              key={language.code}
              code={language.code}
              name={language.name}
              nativeName={language.nativeName}
              isSelected={selectedLanguage === language.code}
              onPress={() => handleLanguageSelect(language.code)}
            />
          ))}
        </View>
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
    paddingBottom: 50,
  },
  searchContainer: {
    padding: 20,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E4E0FF',
  },
  searchPlaceholder: {
    marginLeft: 12,
    fontSize: 16,
    color: '#9B8FD4',
  },
  languagesList: {
    paddingHorizontal: 20,
  },
  languageItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginBottom: 8,
    borderRadius: 12,
  },
  languageInfo: {
    flex: 1,
  },
  nativeName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1147',
    marginBottom: 4,
  },
  englishName: {
    fontSize: 14,
    color: '#6B5FA4',
  },
  checkmark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default LanguageSelectorScreen;
