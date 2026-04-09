import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  Image,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {RouteProp, useRoute} from '@react-navigation/native';
import {RootStackParamList} from '../../../core/navigation/RootNavigator';
import {colors} from '../../../theme/palette';
import {
  Undo as BackIcon,
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
  Search as SearchIcon,
} from '../../../assets/icons';
import { Icon } from '../../../shared';
import { availableSources } from '../../../data/availableSources';

type ConnectDataSourceNavigationProp = StackNavigationProp<
  RootStackParamList,
  'ConnectDataSource'
>;

type ConnectDataSourceRouteProp = RouteProp<
  RootStackParamList,
  'ConnectDataSource'
>;

const ConnectDataSourceScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<ConnectDataSourceNavigationProp>();
  const route = useRoute<ConnectDataSourceRouteProp>();
  const [searchQuery, setSearchQuery] = useState('');

  // Get dataType from route params, default to 'banking'
  const dataType = route.params?.dataType || 'banking';

  // Get sources for the current data type
  const currentSources = availableSources[dataType as keyof typeof availableSources] || [];

  // Filter sources based on search query
  const filteredSources = currentSources.filter(source =>
    source.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    source.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSourcePress = (sourceId: string, category: string) => {
    navigation.navigate('ConnectionDetails', {sourceId, dataType: category});
  };

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, {paddingTop: insets.top}]}>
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
          <Text style={styles.pageTitle}>Connect Data Source</Text>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <SearchIcon width={20} height={20} fill={colors.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search App or Data Type"
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          {/* Data Sources List */}
          <View style={styles.sourcesList}>
            {filteredSources.map(source => (
              <Pressable
                key={source.id}
                style={styles.sourceItem}
                onPress={() => handleSourcePress(source.id, source.category)}
              >
                  {
                    source.iconName ?
                    <Icon name={source.iconName as any} width={28} height={28} />
                    :
                <View style={styles.sourceIcon}>
                    <Text style={styles.sourceIconText}>{source.name[0]}</Text>
                </View>
                    }
                <View style={styles.sourceInfo}>
                  <Text style={styles.sourceName}>{source.name}</Text>
                  <Text style={styles.sourceDescription}>
                    {source.description}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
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
  },
  sourceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.lavenderBorder,
    gap: 16,
  },
  sourceIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.lightLavender,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceIconText: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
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
  },
});

export default ConnectDataSourceScreen;
