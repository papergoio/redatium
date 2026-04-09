import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import { RootStackParamList } from '../navigation/RootNavigator';

type NavigationProp = StackNavigationProp<RootStackParamList, 'DataSourceSelection'>;

interface DataSourceType {
  id: string;
  title: string;
  description: string;
  icon: string;
  available: boolean;
}

const DataSourceSelectionScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { theme } = useTheme();
  const { colors } = theme;

  const dataSourceTypes: DataSourceType[] = [
    {
      id: 'banking',
      title: 'Banking Data',
      description: 'Connect your bank accounts securely',
      icon: '🏦',
      available: true,
    },
    {
      id: 'location',
      title: 'Location Data',
      description: 'Share your location history',
      icon: '📍',
      available: false,
    },
    {
      id: 'browsing',
      title: 'Browsing Data',
      description: 'Share your browsing history',
      icon: '🌐',
      available: false,
    },
    {
      id: 'health',
      title: 'Health Data',
      description: 'Share your health and fitness data',
      icon: '❤️',
      available: false,
    },
  ];

  const handleDataSourcePress = (sourceType: DataSourceType) => {
    if (!sourceType.available) {
      return;
    }

    if (sourceType.id === 'banking') {
      navigation.navigate('BankSelection');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Text style={[styles.backIcon, { color: colors.text }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Select Data Source
        </Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content}>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Choose the type of data you want to connect
        </Text>

        <View style={styles.sourceList}>
          {dataSourceTypes.map((source) => (
            <TouchableOpacity
              key={source.id}
              style={[
                styles.sourceCard,
                { backgroundColor: colors.surface },
                !source.available && styles.sourceCardDisabled,
              ]}
              onPress={() => handleDataSourcePress(source)}
              disabled={!source.available}
            >
              <View
                style={[
                  styles.iconContainer,
                  {
                    backgroundColor: source.available
                      ? colors.primaryLight
                      : colors.surfaceVariant
                  },
                ]}
              >
                <Text style={styles.iconText}>{source.icon}</Text>
              </View>

              <View style={styles.sourceInfo}>
                <Text style={[styles.sourceTitle, { color: colors.text }]}>
                  {source.title}
                </Text>
                <Text style={[styles.sourceDescription, { color: colors.textSecondary }]}>
                  {source.description}
                </Text>
              </View>

              {source.available ? (
                <Text style={[styles.chevron, { color: colors.textSecondary }]}>›</Text>
              ) : (
                <View style={[styles.comingSoonBadge, { backgroundColor: colors.textTertiary }]}>
                  <Text style={styles.comingSoonText}>Soon</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
  },
  backIcon: {
    fontSize: 24,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 20,
  },
  sourceList: {
    gap: 12,
  },
  sourceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sourceCardDisabled: {
    opacity: 0.6,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  iconText: {
    fontSize: 28,
  },
  sourceInfo: {
    flex: 1,
  },
  sourceTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  sourceDescription: {
    fontSize: 14,
  },
  chevron: {
    fontSize: 32,
    fontWeight: '300',
  },
  comingSoonBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  comingSoonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
});

export default DataSourceSelectionScreen;
