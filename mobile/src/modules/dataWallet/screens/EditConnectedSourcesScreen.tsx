import React, {useState} from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  Text,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {colors} from '../../../theme/palette';
import {Chip} from '../../../shared';
import {MisuseOutline as CloseIcon} from '../../../assets/icons';
import {RootStackParamList} from '../../../core/navigation/RootNavigator';

type EditConnectedSourcesRouteProp = RouteProp<
  RootStackParamList,
  'EditConnectedSources'
>;
type EditConnectedSourcesNavigationProp = StackNavigationProp<
  RootStackParamList,
  'EditConnectedSources'
>;

interface Source {
  id: string;
  name: string;
  lastSync?: string;
}

const EditConnectedSourcesScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<EditConnectedSourcesNavigationProp>();
  const route = useRoute<EditConnectedSourcesRouteProp>();

  // Get the category data from route params
  const {categoryId, dataType} = route.params;

  // TODO: Replace with actual data from Redux or API
  const dataFrom: Source[] = [
    {id: 'nbg', name: 'NBG', lastSync: 'April 19, 14:30 PM'},
  ];

  const sharedWith: Source[] = [
  ];

  const handleChipPress = (source: Source, type: 'dataFrom' | 'sharedWith') => {
    navigation.navigate('SourceActionSheet', {
      sourceId: source.id,
      sourceName: source.name,
      lastSync: source.lastSync,
      type,
      categoryId,
      dataType,
    });
  };

  return (
    <View style={[styles.container, {paddingTop: insets.top}]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          style={styles.closeButton}
          onPress={() => navigation.goBack()}>
          <CloseIcon width={24} height={24} fill={colors.indigoBlue} />
        </Pressable>
        <Text style={styles.title}>Edit Connected Sources</Text>
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Data from section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Data from:</Text>
          <View style={styles.chipsContainer}>
            {dataFrom.map(source => (
              <Chip
                key={source.id}
                id={source.id}
                label={source.name}
                onPress={() => handleChipPress(source, 'dataFrom')}
              />
            ))}
          </View>
        </View>

        {/* Shared with section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Shared with:</Text>
          <View style={styles.chipsContainer}>
            {sharedWith.map(source => (
              <Chip
                key={source.id}
                id={source.id}
                label={source.name}
                onPress={() => handleChipPress(source, 'sharedWith')}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: colors.white,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 32,
  },
  sectionLabel: {
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 12,
    fontFamily: 'Satoshi',
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});

export default EditConnectedSourcesScreen;
