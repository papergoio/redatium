import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {colors} from '../../../theme/palette';
import {CompanyLogo} from '../../../shared';
import {PrimaryButton, DestructiveButton} from '../../../shared';
import {RootStackParamList} from '../../../core/navigation/RootNavigator';

type SourceActionSheetRouteProp = RouteProp<
  RootStackParamList,
  'SourceActionSheet'
>;
type SourceActionSheetNavigationProp = StackNavigationProp<
  RootStackParamList,
  'SourceActionSheet'
>;

const SourceActionSheetScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SourceActionSheetNavigationProp>();
  const route = useRoute<SourceActionSheetRouteProp>();

  const {sourceId, sourceName, lastSync, type} = route.params;

  const handleFetchData = () => {
    // TODO: Implement fetch data functionality
    Alert.alert('Fetch Data', `Fetching data from ${sourceName}...`);
    navigation.goBack();
  };

  const handleDisconnect = () => {
    Alert.alert(
      'Disconnect Source',
      `Are you sure you want to disconnect ${sourceName}?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: () => {
            // TODO: Implement disconnect functionality
            console.log(`Disconnecting ${sourceName}...`);
            navigation.goBack();
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      {/* Backdrop */}
      <Pressable style={styles.backdrop} onPress={() => navigation.goBack()} />

      {/* Content Sheet */}
      <View style={[styles.sheet, {paddingBottom: insets.bottom + 20}]}>
        {/* Source Info */}
        <View style={styles.sourceInfo}>
          <CompanyLogo companyId={sourceId} size={48} />
          <Text style={styles.sourceName}>{sourceName}</Text>
          {lastSync && (
            <Text style={styles.lastSync}>Last sync: {lastSync}</Text>
          )}
        </View>

        {/* Buttons */}
        <View style={styles.buttonsContainer}>
          <PrimaryButton
            label="Fetch Data"
            onPress={handleFetchData}
            fullWidth
            style={styles.button}
          />

          <DestructiveButton
            label="Disconnect Source"
            onPress={handleDisconnect}
            fullWidth
            style={styles.button}
          />

          <Pressable
            style={styles.cancelButton}
            onPress={() => navigation.goBack()}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  sourceInfo: {
    alignItems: 'center',
    marginBottom: 32,
  },
  sourceName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    marginTop: 16,
  },
  lastSync: {
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
    marginTop: 8,
  },
  buttonsContainer: {
    gap: 12,
  },
  button: {
    width: '100%',
  },
  cancelButton: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
});

export default SourceActionSheetScreen;
