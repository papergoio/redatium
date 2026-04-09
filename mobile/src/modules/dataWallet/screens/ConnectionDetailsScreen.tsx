import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  ActivityIndicator,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {RootStackParamList} from '../../../core/navigation/RootNavigator';
import {colors} from '../../../theme/palette';
import {
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../../../assets/icons';
import {Button, Icon} from '../../../shared';
import {Pressable} from 'react-native';
import { availableSources } from '../../../data/availableSources';
import { useTheme } from '../../../theme/useTheme';

type ConnectionDetailsRouteProp = RouteProp<
  RootStackParamList,
  'ConnectionDetails'
>;
type ConnectionDetailsNavigationProp = StackNavigationProp<
  RootStackParamList,
  'ConnectionDetails'
>;

const ConnectionDetailsScreen = () => {
  const insets = useSafeAreaInsets();
  const {theme} = useTheme();
  const navigation = useNavigation<ConnectionDetailsNavigationProp>();
  const route = useRoute<ConnectionDetailsRouteProp>();
  const {sourceId, dataType} = route.params;

  const [showRedirectModal, setShowRedirectModal] = useState(false);

  // Use dataType to get the correct source array
  const sourceArray = availableSources[dataType as keyof typeof availableSources] || [];
  const source = sourceArray.find(s => s.id === sourceId);
  const details = source?.connectionDetails || null;

  if (!source || !details) {
    return null;
  }

  const handleConnect = () => {
    setShowRedirectModal(true);

    // Simulate redirect and connection
    // setTimeout(() => {
      setShowRedirectModal(false);
      navigation.navigate(details.navigate);
    // }, 2500);
  };

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, {paddingTop: insets.top}]}>
        <View style={styles.headerContent}>
          {/* Logo */}
          <View style={styles.logo}>
            <Text style={styles.logoText}>R</Text>
          </View>
          <Text style={styles.logoName}>Redatium</Text>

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
          {/* Source Icon */}
          <View style={styles.sourceIconContainer}>
          {
            source.iconName ?
              <Icon name={source.iconName as any} width={40} height={40} />
              :

                <View style={styles.sourceIcon}>
                  <Text style={styles.sourceIconText}>{source.name[0]}</Text>
                </View>
          }
          </View>

          {/* Title */}
          <Text style={styles.title}>{details.title}</Text>
          <Text style={styles.subtitle}>{details.subtitle}</Text>

          {/* Benefits */}
          <View style={styles.benefitsContainer}>
            {details.benefits.map((benefit, index) => (
              <View key={index} style={styles.benefitCard}>
                <View style={styles.benefitIcon}>
                  <Text style={styles.benefitIconText}>
                    {index === 0 ? '💰' : '📊'}
                  </Text>
                </View>
                <Text style={styles.benefitText}>{benefit.title}</Text>
              </View>
            ))}
          </View>

          {/* What You'll Be Importing */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>What you'll be importing:</Text>
            {details.whatYouImport.map((item, index) => (
              <View key={index} style={styles.listItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.listItemText}>{item}</Text>
              </View>
            ))}
          </View>

          {/* What You'll Be Exporting */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>What you'll be exporting:</Text>
            {details.whatYouExport.map((item, index) => (
              <View key={index} style={styles.listItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.listItemText}>{item}</Text>
              </View>
            ))}
          </View>

          {/* Connect Button */}
          <Button
            label="Connect"
            variant="primary"
            onPress={handleConnect}
            fullWidth
            style={styles.connectButton}
            textStyle={{ color: theme.colors.text }}
          />
        </ScrollView>
      </View>

      {/* Redirect Modal */}
      <Modal
        visible={showRedirectModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRedirectModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <ActivityIndicator size="large" color={colors.indigoBlue} />
            </View>
            <Text style={styles.modalText}>
              You're being redirected to the selected service for secure login.
            </Text>
          </View>
        </View>
      </Modal>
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
  logo: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  logoName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
    flex: 1,
    marginLeft: 12,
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
    paddingTop: 40,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  sourceIconContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  sourceIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.lightLavender,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceIconText: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 32,
  },
  benefitsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 32,
  },
  benefitCard: {
    flex: 1,
    backgroundColor: colors.lightLavender,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  benefitIcon: {
    width: 48,
    height: 48,
    marginBottom: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  benefitIconText: {
    fontSize: 32,
  },
  benefitText: {
    fontSize: 14,
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    textAlign: 'center',
    lineHeight: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    marginBottom: 12,
  },
  listItem: {
    flexDirection: 'row',
    marginBottom: 8,
    paddingLeft: 8,
  },
  bullet: {
    fontSize: 16,
    color: colors.indigoBlue,
    marginRight: 12,
    fontWeight: '700',
  },
  listItemText: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    fontFamily: 'Satoshi',
    lineHeight: 20,
  },
  connectButton: {
    marginTop: 16,
    height: 56,
    borderRadius: 28,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(59, 35, 166, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
  },
  modalIconContainer: {
    marginBottom: 24,
  },
  modalText: {
    fontSize: 16,
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    textAlign: 'center',
    lineHeight: 24,
  },
});

export default ConnectionDetailsScreen;
