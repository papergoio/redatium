import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../core/navigation/RootNavigator';
import { colors } from '../theme/palette';
import {
  Undo as BackIcon,
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
  Search as SearchIcon,
} from '../assets/icons';
import {
  HealthIcon,
  NutritionIcon,
  WatchIcon,
  ActivityIcon,
} from '../components/icons/HealthIcons';

type HealthDataSourcesNavigationProp = StackNavigationProp<
  RootStackParamList,
  'HealthDataSources'
>;

// Available health data sources
const healthDataSources = [
  {
    id: 'health-connect',
    name: 'Health Connect',
    description: 'Connect your Android Health Connect data including steps, heart rate, sleep, and more',
    IconComponent: HealthIcon,
  },
  // Add more sources in the future (Apple Health, Fitbit, etc.)
];

const HealthDataSourcesScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<HealthDataSourcesNavigationProp>();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSources = healthDataSources.filter(source =>
    source.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    source.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSourcePress = (sourceId: string) => {
    if (sourceId === 'health-connect') {
      navigation.navigate('ConnectHealth');
    }
    // Add more source handlers in the future
  };

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          {/* Left: Back button */}
          <View style={styles.headerLeft}>
            <Pressable
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <BackIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
            <Text style={styles.headerTitle}>Back</Text>
          </View>

          {/* Right: Icons */}
          <View style={styles.headerIcons}>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Notifications')}
            >
              <NotificationIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Profile')}
            >
              <UserIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      {/* White Content Area */}
      <View style={styles.contentArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <Text style={styles.pageTitle}>Connect Health Data Source</Text>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <SearchIcon width={20} height={20} fill={colors.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search health data sources"
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          {/* Data Sources List */}
          <View style={styles.sourcesList}>
            {filteredSources.length > 0 ? (
              filteredSources.map(source => {
                const IconComponent = source.IconComponent;
                return (
                  <Pressable
                    key={source.id}
                    style={styles.sourceItem}
                    onPress={() => handleSourcePress(source.id)}
                  >
                    <View style={styles.sourceIconContainer}>
                      <IconComponent size={28} color={colors.indigoBlue} />
                    </View>
                    <View style={styles.sourceInfo}>
                      <Text style={styles.sourceName}>{source.name}</Text>
                      <Text style={styles.sourceDescription}>
                        {source.description}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No health data sources found</Text>
              </View>
            )}
          </View>

          {/* Coming Soon Section */}
          {searchQuery === '' && (
            <View style={styles.comingSoonSection}>
              <Text style={styles.comingSoonTitle}>Coming Soon</Text>
              <View style={styles.comingSoonList}>
                <View style={styles.comingSoonItem}>
                  <View style={styles.comingSoonIconContainer}>
                    <NutritionIcon size={20} color={colors.textSecondary} />
                  </View>
                  <Text style={styles.comingSoonText}>Apple Health</Text>
                </View>
                <View style={styles.comingSoonItem}>
                  <View style={styles.comingSoonIconContainer}>
                    <WatchIcon size={20} color={colors.textSecondary} />
                  </View>
                  <Text style={styles.comingSoonText}>Fitbit</Text>
                </View>
                <View style={styles.comingSoonItem}>
                  <View style={styles.comingSoonIconContainer}>
                    <ActivityIcon size={20} color={colors.textSecondary} />
                  </View>
                  <Text style={styles.comingSoonText}>Google Fit</Text>
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.indigoBlue,
  },
  header: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentArea: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollContent: {
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    marginBottom: 20,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 24,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Satoshi',
    color: colors.textPrimary,
  },
  sourcesList: {
    gap: 0,
    marginBottom: 32,
  },
  sourceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.lavenderBorder,
    gap: 16,
  },
  sourceIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.indigoBlue10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceInfo: {
    flex: 1,
  },
  sourceName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    marginBottom: 4,
  },
  sourceDescription: {
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
    lineHeight: 20,
  },
  emptyState: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: colors.textLight,
    fontFamily: 'Satoshi',
  },
  comingSoonSection: {
    paddingTop: 8,
  },
  comingSoonTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    marginBottom: 16,
  },
  comingSoonList: {
    gap: 12,
  },
  comingSoonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: colors.lightLavender,
    borderRadius: 12,
    gap: 12,
  },
  comingSoonIconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  comingSoonText: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
  },
});

export default HealthDataSourcesScreen;
