import React from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { CustomText } from '../shared/components/ui/CustomText';
import { PrimaryButton } from '../shared/components/buttons/PrimaryButton';
import { RedatiumBrand } from '../shared/components/brand/RedatiumBrand';
import { Icon } from '../shared/components/ui/Icon';
import { useTheme } from '../theme/useTheme';
import { useWalletContext } from '../wallet/WalletProvider';
import { useAppSelector, useAppDispatch } from '../core/store/hooks';
import { setWalletConnected } from '../modules/wallet/slices/walletSlice';
import { REQUIRED_CHAIN_ID } from '@env';
import { TextStyles } from '../theme/textStyles';
import { Spacing } from '../shared/styles/Constants';

const NetworkSwitchScreen = () => {
  const navigation = useNavigation();
  const { theme } = useTheme();
  const { switchNetwork } = useWalletContext();
  const dispatch = useAppDispatch();
  const account = useAppSelector(state => state.wallet.persist.account);
  const chainId = useAppSelector(state => state.wallet.chainId);
  const [isSwitching, setIsSwitching] = React.useState(false);

  // Auto-skip if already on the correct chain
  React.useEffect(() => {
    if (chainId && chainId === REQUIRED_CHAIN_ID) {
      navigation.reset({
        index: 0,
        routes: [{ name: 'Registration' as never }],
      });
    }
  }, [chainId]);

  const handleSwitchNetwork = async () => {
    setIsSwitching(true);
    try {
      await switchNetwork(REQUIRED_CHAIN_ID);

      if (account) {
        dispatch(setWalletConnected({
          account,
          chainId: REQUIRED_CHAIN_ID,
        }));
      }

      navigation.reset({
        index: 0,
        routes: [{ name: 'Registration' as never }],
      });
    } catch (err) {
      console.warn('Network switch failed:', err);
    } finally {
      setIsSwitching(false);
    }
  };

  const currentNetworkName = chainId === '0x1' ? 'Ethereum Mainnet'
    : chainId === '0xaa36a7' ? 'Sepolia'
    : chainId || 'Unknown';

  const styles = React.useMemo(() => getStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.content}>
          {/* Top Logo */}
          <View style={styles.topLogoContainer}>
            <RedatiumBrand
              iconSize={{ width: 24, height: 30 }}
              boxSize={{ width: 44, height: 44 }}
              boxBorderRadius={5}
              textStyle="h2"
              textColor={theme.colors.textInverse}
              textExtraStyle={{ fontWeight: '700' }}
              gap={Spacing.SPACING_16}
            />
          </View>

          {/* Title and Subtitle */}
          <View style={styles.textContainer}>
            <CustomText textStyle="large" color={theme.colors.textInverse} style={styles.title}>
              Switch Network
            </CustomText>
            <CustomText textStyle="body" color={theme.colors.textInverse} style={styles.subtitle}>
              You're signed in successfully! To use Redatium, please switch your wallet to the correct network.
            </CustomText>
          </View>

          {/* Network Info Card */}
          <View style={styles.networkCard}>
            <View style={styles.iconContainer}>
              <Icon name="wallet" size={32} />
            </View>
            <View style={styles.networkInfoContainer}>
              <CustomText textStyle="body" style={styles.networkTargetText}>
                Sepolia Testnet
              </CustomText>
              <CustomText textStyle="small" style={styles.networkCurrentText}>
                Current: {currentNetworkName}
              </CustomText>
            </View>
          </View>

          {/* Spacer */}
          <View style={styles.spacer} />

          {/* Button */}
          <View style={styles.buttonContainer}>
            <PrimaryButton
              label={isSwitching ? '' : 'Switch Network in MetaMask'}
              onPress={handleSwitchNetwork}
              fullWidth
              disabled={isSwitching}
              style={styles.button}
              textStyle={styles.buttonText}
            >
              {isSwitching && (
                <ActivityIndicator size="small" color={theme.colors.indigoBlue} />
              )}
            </PrimaryButton>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.indigoBlue,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.SCREEN_PADDING,
  },
  topLogoContainer: {
    paddingTop: Platform.OS === 'ios' ? Spacing.SPACING_12 : Spacing.SPACING_20,
    marginBottom: Spacing.SPACING_32,
  },
  textContainer: {
    marginBottom: Spacing.SPACING_24,
  },
  title: {
    ...TextStyles.large,
    fontWeight: '700',
    marginBottom: Spacing.SPACING_8,
  },
  subtitle: {
    ...TextStyles.body,
    opacity: 0.9,
  },
  networkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.mintGreen,
    padding: Spacing.SPACING_8,
    borderRadius: Spacing.CARD_RADIUS,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.SPACING_16,
  },
  networkInfoContainer: {
    flex: 1,
    backgroundColor: 'rgba(91, 63, 228, 0.3)',
    paddingVertical: Spacing.SPACING_12,
    paddingHorizontal: Spacing.SPACING_12,
    borderRadius: Spacing.BUTTON_RADIUS,
    minHeight: Spacing.BUTTON_HEIGHT,
    justifyContent: 'center',
  },
  networkTargetText: {
    ...TextStyles.body,
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.indigoBlue,
    textAlign: 'center',
  },
  networkCurrentText: {
    fontSize: 12,
    color: theme.colors.indigoBlue,
    textAlign: 'center',
    opacity: 0.7,
    marginTop: Spacing.SPACING_4,
  },
  spacer: {
    flex: 1,
  },
  buttonContainer: {
    paddingBottom: Platform.OS === 'ios' ? Spacing.SPACING_32 : Spacing.SPACING_40,
  },
  button: {
    borderRadius: Spacing.BUTTON_RADIUS,
    backgroundColor: theme.colors.mintGreen,
  },
  buttonText: {
    color: theme.colors.indigoBlue,
  },
});

export default NetworkSwitchScreen;
