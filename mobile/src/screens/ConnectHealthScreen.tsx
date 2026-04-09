import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  AppState,
  Pressable,
} from 'react-native';
import PermissionsRationaleModal from '../components/modals/PermissionsRationaleModal';
import SettingsWarningModal from '../components/modals/SettingsWarningModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  useHealthConnect,
} from '../health';
import HealthConnectService from '../health/HealthConnectService';
import { colors } from '../theme/palette';
import {
  Undo as BackIcon,
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../assets/icons';
import {
  ActivityIcon,
  BodyMeasurementsIcon,
  VitalsIcon,
  SleepIcon,
  NutritionIcon,
  CycleTrackingIcon,
  WellnessIcon,
  SettingsIcon,
  HealthIcon,
} from '../components/icons/HealthIcons';
import { useDispatch, useSelector } from 'react-redux';
import { addHealthDataset, updateBlockchainSubmission } from '../slices/healthDataSlice';
import HealthDataFileService from '../services/HealthDataFileService';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../core/navigation/RootNavigator';
import { PrimaryButton } from '../shared/components/buttons/PrimaryButton';
import { RootState } from '../core/store';
import { useWalletContext } from '../wallet/WalletProvider';
import BlockchainService from '../services/BlockchainService';
import Toast from 'react-native-toast-message';

type NavigationProp = StackNavigationProp<RootStackParamList>;

const ConnectHealthScreen = () => {

  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const dispatch = useDispatch();

  const {
    isAvailable,
    isInitialized,
    isLoading: healthConnectLoading,
    error: healthConnectError,
    openSettings,
  } = useHealthConnect();

  // MetaMask wallet context
  const { service: metaMaskService, isConnected } = useWalletContext();

  // Get wallet account from Redux
  const persistedAccount = useSelector((state: RootState) => state.wallet?.persist?.account);


  const [hasAnyPermissions, setHasAnyPermissions] = useState(false);
  const [grantedPermissionsList, setGrantedPermissionsList] = useState<string[]>([]);
  const [checkingPermissions, setCheckingPermissions] = useState(true);
  const [selectedDataTypes, setSelectedDataTypes] = useState<string[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [showSettingsWarning, setShowSettingsWarning] = useState(false);


  // Get categories with error handling - MUST be at top before any conditional returns
  const recordTypesByCategory = useMemo(() => {
    try {
      return HealthConnectService.getRecordTypesByCategory();
    } catch (error) {
      console.error('❌ [HealthScreen] Error getting record types by category:', error);
      // Return empty categories to prevent crashes
      return {
        activity: [],
        bodyMeasurements: [],
        vitals: [],
        sleep: [],
        nutrition: [],
        cycleTracking: [],
        wellness: [],
      };
    }
  }, []);

  const checkExistingPermissions = async () => {

    setCheckingPermissions(true);
    try {
      // Flatten all record types from all categories
      const allPermissions = [
        ...recordTypesByCategory.activity,
        ...recordTypesByCategory.bodyMeasurements,
        ...recordTypesByCategory.vitals,
        ...recordTypesByCategory.sleep,
        ...recordTypesByCategory.nutrition,
        ...recordTypesByCategory.cycleTracking,
        ...recordTypesByCategory.wellness,
      ];


      // Get granted permissions
      const grantedPermissionsResult = await HealthConnectService.getGrantedPermissions();
      const grantedTypes = grantedPermissionsResult?.data
        ?.filter((p: any) => p.accessType === 'read')
        .map((p: any) => p.recordType) || [];

      const missingPermissions = allPermissions.filter(type => !grantedTypes.includes(type));


      if (grantedTypes.length === 0) {
        // No permissions granted
        setHasAnyPermissions(false);
        setGrantedPermissionsList([]);
        setSelectedDataTypes([]); // Clear selected types when no permissions
      } else if (missingPermissions.length === 0) {
        // All permissions granted
        setHasAnyPermissions(true);
        setGrantedPermissionsList(grantedTypes);
        // Remove any selected types that are no longer granted
        setSelectedDataTypes(prev => prev.filter(type => grantedTypes.includes(type)));
      } else {
        // Some permissions granted
        setHasAnyPermissions(true);
        setGrantedPermissionsList(grantedTypes);
        // Remove any selected types that are no longer granted
        setSelectedDataTypes(prev => prev.filter(type => grantedTypes.includes(type)));
      }
    } catch (error) {
      console.error('❌ [HealthScreen] Error checking permissions:', error);
      // On error, assume no permissions to avoid crashes
      setHasAnyPermissions(false);
      setGrantedPermissionsList([]);
      setSelectedDataTypes([]); // Clear selected types on error
    } finally {
      setCheckingPermissions(false);
    }
  };

  useEffect(() => {
    // Check if permissions are already granted when component mounts
    if (isInitialized) {
      checkExistingPermissions();
    }
  }, [isInitialized]);

  useEffect(() => {
    // Re-check permissions when app comes back to foreground
    // (e.g., after user grants permissions in Health Connect settings)
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active' && isInitialized) {
        checkExistingPermissions();
      }
    });

    return () => {
      subscription?.remove();
    };
  }, [isInitialized]);

  const toggleDataType = (dataType: string) => {
    setSelectedDataTypes(prev => {
      if (prev.includes(dataType)) {
        return prev.filter(type => type !== dataType);
      } else {
        return [...prev, dataType];
      }
    });
  };

  const toggleCategory = (category: string[]) => {
    const grantedInCategory = category.filter(type => grantedPermissionsList.includes(type));
    const allSelected = grantedInCategory.every(type => selectedDataTypes.includes(type));

    if (allSelected) {
      // Deselect all in category
      setSelectedDataTypes(prev => prev.filter(type => !grantedInCategory.includes(type)));
    } else {
      // Select all in category
      setSelectedDataTypes(prev => {
        const newTypes = grantedInCategory.filter(type => !prev.includes(type));
        return [...prev, ...newTypes];
      });
    }
  };

  const toggleCategoryExpansion = (categoryName: string) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(categoryName)) {
        newSet.delete(categoryName);
      } else {
        newSet.add(categoryName);
      }
      return newSet;
    });
  };

  const openPriceModal = () => {
    if (selectedDataTypes.length === 0) {
      Alert.alert('No Data Types Selected', 'Please select at least one data type to save.');
      return;
    }

    console.log('💬 [HealthScreen] Opening price screen for data types:', selectedDataTypes.join(', '));
    navigation.navigate('SetHealthPrice', {
      onConfirm: handleSaveDataset,
    });
  };

  const handleSaveDataset = async (price: number, description: string): Promise<{ label: string; value: string }[]> => {
    setIsFetching(true);

    try {
      console.log(`📊 [HealthScreen] Fetching ${selectedDataTypes.length} selected data types for the last 7 days...`);
      console.log('📊 [HealthScreen] Selected types:', selectedDataTypes.join(', '));

      // Get last 7 days date range
      const now = new Date();
      const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

      // Calculate start date (7 days ago at midnight)
      const sevenDaysAgo = new Date(now);
      sevenDaysAgo.setDate(now.getDate() - 7);
      const startOfDay = new Date(sevenDaysAgo.getFullYear(), sevenDaysAgo.getMonth(), sevenDaysAgo.getDate(), 0, 0, 0, 0);

      // Fetch each selected data type individually with error handling
      const fetchPromises = selectedDataTypes.map(async (dataType) => {
        try {
          console.log(`🔍 [HealthScreen] Fetching ${dataType}...`);
          const result = await HealthConnectService.readHealthRecords(dataType as any, {
            operator: 'between',
            startTime: startOfDay.toISOString(),
            endTime: endOfDay.toISOString(),
          });
          console.log(`✅ [HealthScreen] ${dataType}: ${result.success ? result.data?.length || 0 : 0} records`);
          return { dataType, result };
        } catch (error) {
          console.warn(`⚠️ [HealthScreen] Failed to fetch ${dataType}:`, error);
          return { dataType, result: { success: false, data: [], error } };
        }
      });

      const results = await Promise.all(fetchPromises);

      // Build health data object from results
      const healthData: any = {};
      let totalRecords = 0;
      let successfulFetches = 0;

      results.forEach(({ dataType, result }) => {
        healthData[dataType] = result;
        if (result.success && result.data) {
          totalRecords += result.data.length;
          successfulFetches++;
        }
      });

      console.log(`✅ [HealthScreen] Fetched ${successfulFetches}/${selectedDataTypes.length} data types successfully (${totalRecords} total records)`);

      // Save data to filesystem with user customizations in metadata
      console.log('💾 [HealthScreen] Saving health dataset...');
      const fileInfo = await HealthDataFileService.saveHealthData(healthData, {
        requestName: description,
        price,
        monetizationEnabled: true,
        monetizationType: 'one-time',
        dataTypes: selectedDataTypes, // Save user-selected data types
      });

      // Create dataset entry in Redux
      const datasetId = fileInfo.id;
      dispatch(addHealthDataset({
        id: datasetId,
        requestName: description,
        sourceId: 'health-connect',
        sourceName: 'Health Connect',
        dataTypes: selectedDataTypes,
        dateFrom: startOfDay.toISOString(),
        dateTo: endOfDay.toISOString(),
        requestedAt: new Date().toISOString(),
        filePath: fileInfo.filePath,
        fileName: fileInfo.fileName,
        fileSize: fileInfo.size,
        totalRecords,
        recordsMetadata: selectedDataTypes.map(dataType => ({
          dataType,
          recordCount: healthData[dataType]?.data?.length || 0,
          dateFrom: startOfDay.toISOString(),
          dateTo: endOfDay.toISOString(),
        })),
        status: 'completed' as const,
        monetizationEnabled: true,
        price,
        soldInTransaction: false,
        data: {}, // Don't store actual data in Redux - it's in the file
      }));

      console.log('✅ [HealthScreen] Dataset saved successfully');

      // Navigate to HealthDataScreen BEFORE blockchain submission
      // This prevents users from navigating away during the transaction
      console.log('📱 [HealthScreen] Navigating to HealthDataScreen...');
      navigation.navigate('HealthData' as never);

      // Show toast that blockchain submission is happening
      Toast.show({
        type: 'info',
        text1: 'Submitting to Blockchain...',
        text2: 'Opening MetaMask to confirm transaction',
        position: 'top',
        visibilityTime: 4000,
      });

      // Submit to blockchain if wallet is connected
      console.log('🔍 [HealthScreen] Checking wallet connection:', {
        persistedAccount: persistedAccount || 'null',
        metaMaskServiceExists: !!metaMaskService,
        hasEthersProvider: metaMaskService ? !!metaMaskService.getEthersProvider() : false,
      });

      if (persistedAccount && metaMaskService) {
        try {
          console.log('🔗 [HealthScreen] Submitting health data to blockchain...');

          // Set pending state before submission
          dispatch(updateBlockchainSubmission({
            id: datasetId,
            blockchainPending: true,
          }));

          // Ensure provider is ready
          if (!metaMaskService.getEthersProvider()) {
            console.log('🔄 [HealthScreen] Reconnecting MetaMask...');
            await metaMaskService.connect();
          }

          // Create blockchain metadata payload
          const blockchainMetadata = {
            type: 'data-sharing-submit',
            dataId: datasetId,
            sourceId: 'health-connect',
            sourceName: 'Health Connect',
            dataTypes: selectedDataTypes,
            totalRecords,
            dateFrom: startOfDay.toISOString(),
            dateTo: endOfDay.toISOString(),
            monetization: {
              enabled: true,
              type: 'one-time',
              price,
              currency: '¢',
            },
            timestamp: Math.floor(Date.now() / 1000),
          };

          // Submit to blockchain (skipWait to avoid timeout during MetaMask switch)
          const result = await BlockchainService.storeRedatiumData(blockchainMetadata, {
            metaMaskService,
            skipWait: true,
          });

          if (result.success && result.transactionHash) {
            console.log('✅ [HealthScreen] Transaction sent:', result.transactionHash);
            dispatch(updateBlockchainSubmission({
              id: datasetId,
              blockchainPending: true,
              blockchainTransactionHash: result.transactionHash,
            }));

            // Poll for confirmation after MetaMask returns
            try {
              const provider = metaMaskService.getEthersProvider();
              if (provider) {
                console.log('⏳ [HealthScreen] Waiting for transaction confirmation...');
                const receipt = await provider.waitForTransaction(result.transactionHash, 1, 60000);
                if (receipt && receipt.status === 1) {
                  console.log('✅ [HealthScreen] Transaction confirmed in block:', receipt.blockNumber);
                  dispatch(updateBlockchainSubmission({
                    id: datasetId,
                    blockchainPending: false,
                    blockchainSubmitted: true,
                    blockchainError: '',
                    blockchainTransactionHash: result.transactionHash,
                    blockchainSubmittedAt: new Date().toISOString(),
                  }));
                } else {
                  dispatch(updateBlockchainSubmission({
                    id: datasetId,
                    blockchainPending: false,
                    blockchainSubmitted: false,
                    blockchainError: 'Transaction reverted on chain',
                  }));
                }
              }
            } catch (confirmError: any) {
              console.warn('⚠️ [HealthScreen] Confirmation polling failed:', confirmError.message);
              // Leave as pending — HealthDataScreen focus effect will re-check the receipt
            }
          } else {
            console.error('❌ [HealthScreen] Blockchain submission failed:', result.error);
            dispatch(updateBlockchainSubmission({
              id: datasetId,
              blockchainPending: false,
              blockchainSubmitted: false,
              blockchainError: result.error,
            }));
            Toast.show({
              type: 'error',
              text1: 'Blockchain Submission Failed',
              text2: 'Data saved locally. You can retry blockchain submission later.',
              visibilityTime: 4000,
              position: 'bottom',
            });
          }
        } catch (blockchainError: any) {
          console.error('❌ [HealthScreen] Blockchain submission error:', blockchainError);
          dispatch(updateBlockchainSubmission({
            id: datasetId,
            blockchainPending: false,
            blockchainSubmitted: false,
            blockchainError: blockchainError.message || 'Unknown blockchain error',
          }));
          Toast.show({
            type: 'error',
            text1: 'Blockchain Submission Error',
            text2: 'Data saved locally. You can retry blockchain submission later.',
            visibilityTime: 4000,
            position: 'bottom',
          });
        }
      } else {
        console.log('⚠️ [HealthScreen] Wallet not connected, skipping blockchain submission');
        // MetaMask not connected - mark as not submitted with error
        dispatch(updateBlockchainSubmission({
          id: datasetId,
          blockchainSubmitted: false,
          blockchainError: 'MetaMask not connected',
        }));
        Toast.show({
          type: 'error',
          text1: 'MetaMask Not Connected',
          text2: 'Please connect your wallet to submit data to blockchain. You can retry later.',
          visibilityTime: 5000,
          position: 'bottom',
        });
      }

      // Return success details
      return [
        { label: 'Price', value: `${price}¢` },
        { label: 'Records', value: `${totalRecords}` },
        { label: 'File size', value: HealthDataFileService.formatFileSize(fileInfo.size) },
      ];
    } catch (error) {
      console.error('❌ [HealthScreen] Error saving dataset:', error);
      throw error;
    } finally {
      setIsFetching(false);
    }
  };

  const requestHealthPermissions = async () => {
    // Show custom modal instead of Alert
    console.log('🔵 [HealthScreen] Opening permissions modal...');
    setShowPermissionsModal(true);
    console.log('🔵 [HealthScreen] Modal state set to true');
  };

  const handleOpenSettings = async () => {
    setShowPermissionsModal(false);
    await openSettings();
    // AppState listener will automatically check permissions when user returns
  };

  const handleSettingsButtonClick = () => {
    setShowSettingsWarning(true);
  };

  const handleContinueToSettings = async () => {
    setShowSettingsWarning(false);
    await openSettings();
    // AppState listener will automatically check permissions when user returns
  };

  if (healthConnectLoading || checkingPermissions) {
    return (
      <View style={styles.container}>
        {/* Purple Header */}
        <View style={[styles.header, { paddingTop: insets.top }]}>
          <View style={styles.headerContent}>
            {/* Left: Back button and Time */}
            <View style={styles.headerLeft}>
              <Pressable
                style={styles.backButton}
                onPress={() => navigation.goBack()}
              >
                <BackIcon width={24} height={24} fill="#FFFFFF" />
              </Pressable>
              <Text style={styles.timeText}>{new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</Text>
            </View>

            {/* Right: Icons */}
            <View style={styles.headerIcons}>
              <Pressable
                style={styles.iconButton}
                onPress={() => navigation.navigate('Notifications' as never)}
              >
                <NotificationIcon width={24} height={24} fill="#FFFFFF" />
              </Pressable>
              <Pressable
                style={styles.iconButton}
                onPress={() => navigation.navigate('Profile' as never)}
              >
                <UserIcon width={24} height={24} fill="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </View>

        {/* White Content Area */}
        <View style={styles.contentArea}>
          <View style={styles.centerContent}>
            <ActivityIndicator size="large" color={colors.indigoBlue} />
            <Text style={styles.loadingText}>
              {healthConnectLoading ? 'Initializing Health Connect...' : 'Checking permissions...'}
            </Text>
          </View>
        </View>

        {/* Permissions Rationale Modal */}
        <PermissionsRationaleModal
          visible={showPermissionsModal}
          onClose={() => setShowPermissionsModal(false)}
          onOpenSettings={handleOpenSettings}
        />
      </View>
    );
  }

  if (!isAvailable) {
    return (
      <View style={styles.container}>
        {/* Purple Header */}
        <View style={[styles.header, { paddingTop: insets.top }]}>
          <View style={styles.headerContent}>
            {/* Left: Back button and Time */}
            <View style={styles.headerLeft}>
              <Pressable
                style={styles.backButton}
                onPress={() => navigation.goBack()}
              >
                <BackIcon width={24} height={24} fill="#FFFFFF" />
              </Pressable>
              <Text style={styles.timeText}>{new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</Text>
            </View>

            {/* Right: Icons */}
            <View style={styles.headerIcons}>
              <Pressable
                style={styles.iconButton}
                onPress={() => navigation.navigate('Notifications' as never)}
              >
                <NotificationIcon width={24} height={24} fill="#FFFFFF" />
              </Pressable>
              <Pressable
                style={styles.iconButton}
                onPress={() => navigation.navigate('Profile' as never)}
              >
                <UserIcon width={24} height={24} fill="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </View>

        {/* White Content Area */}
        <View style={styles.contentArea}>
          <View style={styles.centerContent}>
            <View style={styles.errorIconContainer}>
              <HealthIcon size={48} color={colors.indigoBlue} />
            </View>
            <Text style={styles.errorTitle}>Health Connect Not Available</Text>
            <Text style={styles.errorMessage}>
              {healthConnectError || 'Health Connect is not available on this device.'}
            </Text>
            <TouchableOpacity style={styles.button} onPress={openSettings}>
              <Text style={styles.buttonText}>Open Settings</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Permissions Rationale Modal */}
        <PermissionsRationaleModal
          visible={showPermissionsModal}
          onClose={() => setShowPermissionsModal(false)}
          onOpenSettings={handleOpenSettings}
        />
      </View>
    );
  }

  if (!hasAnyPermissions) {
    console.log('📍 [DEBUG] Rendering NO PERMISSIONS screen');
    return (
      <View style={styles.container}>
        {/* Purple Header */}
        <View style={[styles.header, { paddingTop: insets.top }]}>
          <View style={styles.headerContent}>
            {/* Left: Back button and Time */}
            <View style={styles.headerLeft}>
              <Pressable
                style={styles.backButton}
                onPress={() => navigation.goBack()}
              >
                <BackIcon width={24} height={24} fill="#FFFFFF" />
              </Pressable>
              <Text style={styles.timeText}>{new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</Text>
            </View>

            {/* Right: Icons */}
            <View style={styles.headerIcons}>
              <Pressable
                style={styles.iconButton}
                onPress={() => navigation.navigate('Notifications' as never)}
              >
                <NotificationIcon width={24} height={24} fill="#FFFFFF" />
              </Pressable>
              <Pressable
                style={styles.iconButton}
                onPress={() => navigation.navigate('Profile' as never)}
              >
                <UserIcon width={24} height={24} fill="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </View>

        {/* White Content Area */}
        <View style={styles.contentArea}>
          <View style={styles.centerContent}>
            <View style={styles.permissionIconContainer}>
              <HealthIcon size={48} color={colors.indigoBlue} />
            </View>
            <Text style={styles.errorTitle}>Health Connect Access</Text>
            <Text style={styles.permissionText}>
              Grant access to view your health data including steps, heart rate, calories, distance, body measurements, sleep, nutrition, and more.
            </Text>
            <TouchableOpacity style={styles.button} onPress={requestHealthPermissions}>
              <Text style={styles.buttonText}>Grant Permissions</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Permissions Rationale Modal */}
        <PermissionsRationaleModal
          visible={showPermissionsModal}
          onClose={() => setShowPermissionsModal(false)}
          onOpenSettings={handleOpenSettings}
        />
      </View>
    );
  }

  // Helper to format data type names (convert PascalCase to Title Case with spaces)
  const formatDataTypeName = (dataType: string): string => {
    // Add space before capital letters and convert to title case
    return dataType
      .replace(/([A-Z])/g, ' $1') // Add space before each capital letter
      .trim() // Remove leading space
      .replace(/\s+/g, ' '); // Normalize multiple spaces to single space
  };

  // Helper to render category section
  const renderCategorySection = (title: string, IconComponent: React.FC<{ size?: number; color?: string }>, dataTypes: string[]) => {
    const grantedInCategory = dataTypes.filter(type => grantedPermissionsList.includes(type));
    if (grantedInCategory.length === 0) return null;

    const allSelected = grantedInCategory.every(type => selectedDataTypes.includes(type));
    const someSelected = grantedInCategory.some(type => selectedDataTypes.includes(type));
    const isExpanded = expandedCategories.has(title);

    return (
      <View style={styles.categorySection} key={title}>
        <TouchableOpacity
          style={styles.categoryHeader}
          onPress={() => toggleCategoryExpansion(title)}
        >
          <View style={styles.categoryHeaderLeft}>
            <View style={styles.categoryIconContainer}>
              <IconComponent size={20} color={colors.indigoBlue} />
            </View>
            <Text style={styles.categoryTitle}>{title}</Text>
            <Text style={styles.categoryCount}>
              ({grantedInCategory.length})
            </Text>
          </View>
          <View style={styles.categoryHeaderRight}>
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                toggleCategory(dataTypes);
              }}
              style={{marginLeft: 8, marginRight: 12}}
            >
              <View style={[styles.checkbox, allSelected && styles.checkboxChecked, someSelected && !allSelected && styles.checkboxPartial]}>
                {allSelected && <Text style={styles.checkboxText}>✓</Text>}
                {someSelected && !allSelected && <Text style={styles.checkboxText}>-</Text>}
              </View>
            </TouchableOpacity>
            <Text style={styles.expandIcon}>{isExpanded ? '▼' : '▶'}</Text>
          </View>
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.dataTypeList}>
            {grantedInCategory.map(dataType => (
              <TouchableOpacity
                key={dataType}
                style={styles.dataTypeItem}
                onPress={() => toggleDataType(dataType)}
              >
                <Text style={styles.dataTypeName}>{formatDataTypeName(dataType)}</Text>
                <View style={[styles.checkbox, selectedDataTypes.includes(dataType) && styles.checkboxChecked]}>
                  {selectedDataTypes.includes(dataType) && <Text style={styles.checkboxText}>✓</Text>}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          {/* Left: Back button and Time */}
          <View style={styles.headerLeft}>
            <Pressable
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <BackIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
          </View>

          {/* Right: Icons */}
          <View style={styles.headerIcons}>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Notifications' as never)}
            >
              <NotificationIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Profile' as never)}
            >
              <UserIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      {/* White Content Area */}
      <View style={styles.contentArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* Page Title */}
          <View style={styles.titleSection}>
            <Text style={styles.pageTitle}>Connect Health Data</Text>
            <Text style={styles.pageSubtitle}>Select data types to fetch</Text>
          </View>

          {/* Selection Controls */}
          <View style={styles.controlsSection}>
            <View style={styles.selectionInfo}>
              <Text style={styles.selectionText}>
                {selectedDataTypes.length} of {
                  [
                    ...recordTypesByCategory.activity,
                    ...recordTypesByCategory.bodyMeasurements,
                    ...recordTypesByCategory.vitals,
                    ...recordTypesByCategory.sleep,
                    ...recordTypesByCategory.nutrition,
                    ...recordTypesByCategory.cycleTracking,
                    ...recordTypesByCategory.wellness,
                  ].filter(type => grantedPermissionsList.includes(type)).length
                } selected
              </Text>
            </View>
            <TouchableOpacity
              style={styles.settingsButton}
              onPress={handleSettingsButtonClick}
            >
              <View style={styles.settingsButtonContent}>
                <SettingsIcon size={18} color={colors.indigoBlue} />
                <Text style={styles.settingsButtonText}>Settings</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Data Type Categories */}
          {renderCategorySection('Activity', ActivityIcon, recordTypesByCategory.activity)}
          {renderCategorySection('Body Measurements', BodyMeasurementsIcon, recordTypesByCategory.bodyMeasurements)}
          {renderCategorySection('Vitals', VitalsIcon, recordTypesByCategory.vitals)}
          {renderCategorySection('Sleep', SleepIcon, recordTypesByCategory.sleep)}
          {renderCategorySection('Nutrition', NutritionIcon, recordTypesByCategory.nutrition)}
          {renderCategorySection('Cycle Tracking', CycleTrackingIcon, recordTypesByCategory.cycleTracking)}
          {renderCategorySection('Wellness', WellnessIcon, recordTypesByCategory.wellness)}

          {/* Save Button */}
          <View style={styles.fetchButtonContainer}>
            <PrimaryButton
              label={`Save Health Data (${selectedDataTypes.length})`}
              onPress={openPriceModal}
              disabled={selectedDataTypes.length === 0 || isFetching}
              loading={isFetching}
              fullWidth
              size="large"
              style={styles.saveButton}
              textStyle={styles.saveButtonText}
            />
          </View>
        </ScrollView>
      </View>

      {/* Permissions Rationale Modal */}
      <PermissionsRationaleModal
        visible={showPermissionsModal}
        onClose={() => setShowPermissionsModal(false)}
        onOpenSettings={handleOpenSettings}
      />

      {/* Settings Warning Modal */}
      <SettingsWarningModal
        visible={showSettingsWarning}
        onClose={() => setShowSettingsWarning(false)}
        onContinue={handleContinueToSettings}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // Main layout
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
  timeText: {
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
    paddingBottom: 100,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  // Title section
  titleSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.indigoBlue,
    marginBottom: 8,
    fontFamily: 'Satoshi',
  },
  pageSubtitle: {
    fontSize: 16,
    color: colors.textLight,
    fontFamily: 'Satoshi',
  },

  // Loading state
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: colors.textLight,
    fontFamily: 'Satoshi',
  },

  // Error/permission states
  errorIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.indigoBlue10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  permissionIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.indigoBlue10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  errorIcon: {
    fontSize: 48,
  },
  permissionIcon: {
    fontSize: 48,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.indigoBlue,
    marginBottom: 12,
    textAlign: 'center',
    fontFamily: 'Satoshi',
  },
  errorMessage: {
    fontSize: 16,
    color: colors.textLight,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
    paddingHorizontal: 20,
    fontFamily: 'Satoshi',
  },
  permissionText: {
    fontSize: 16,
    color: colors.textLight,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
    paddingHorizontal: 20,
    fontFamily: 'Satoshi',
  },

  // Buttons
  button: {
    backgroundColor: colors.indigoBlue,
    borderRadius: 12,
    padding: 16,
    paddingHorizontal: 32,
    marginTop: 8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
    fontFamily: 'Satoshi',
  },

  // Controls section
  controlsSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  selectionInfo: {
    flex: 1,
  },
  selectionText: {
    fontSize: 14,
    color: colors.textLight,
    fontWeight: '500',
    fontFamily: 'Satoshi',
  },
  settingsButton: {
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  settingsButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  settingsButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },

  // Category sections
  categorySection: {
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: colors.white,
  },
  categoryHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  categoryHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryIconContainer: {
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.indigoBlue,
    flex: 1,
    fontFamily: 'Satoshi',
  },
  categoryCount: {
    fontSize: 14,
    color: colors.textLight,
    marginLeft: 4,
    fontFamily: 'Satoshi',
  },
  expandIcon: {
    fontSize: 12,
    color: colors.textLight,
    width: 20,
    textAlign: 'center',
  },

  // Checkboxes
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.gray,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.indigoBlue,
    borderColor: colors.indigoBlue,
  },
  checkboxPartial: {
    backgroundColor: colors.indigoBlue,
    borderColor: colors.indigoBlue,
    opacity: 0.6,
  },
  checkboxText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: 'bold',
  },

  // Data type lists
  dataTypeList: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    paddingBottom: 12,
    backgroundColor: colors.lightLavender,
  },
  dataTypeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 6,
    backgroundColor: colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
  },
  dataTypeName: {
    fontSize: 14,
    color: colors.indigoBlue,
    flex: 1,
    fontFamily: 'Satoshi',
  },

  // Fetch button
  fetchButtonContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  fetchButton: {
    backgroundColor: colors.indigoBlue,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: colors.indigoBlue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  fetchButtonDisabled: {
    backgroundColor: colors.gray,
    shadowOpacity: 0,
    elevation: 0,
  },
  fetchButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
    fontFamily: 'Satoshi',
  },
  saveButton: {
    borderRadius: 999,
  },
  saveButtonText: {
    color: colors.mintGreen,
  },
});

export default ConnectHealthScreen;
