import React, { useState } from "react";
import { View, StyleSheet, Image, StatusBar, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { ONBOARDING_SCREEN_NAMES } from "../constants/onboarding";
import { CustomText } from "../../../shared/components/ui/CustomText";
import { RedatiumBrand } from "../../../shared/components/brand/RedatiumBrand";
import { PrimaryButton } from "../../../shared/components/buttons/PrimaryButton";
import { useWalletContext } from '../../../wallet/WalletProvider';
import { useTranslation } from "../../../localization/useTranslation";
import ErrorModal from "../../../shared/components/modals/ErrorModal";
import { useAppDispatch } from "../../../core/store/hooks";
import { logoutAction } from "../../../core/store/actions";
import { persistor } from "../../../core/store";
import { useTheme } from "../../../theme/useTheme";
import { TextStyles } from "../../../theme/textStyles";
import { Spacing } from "../../../shared/styles/Constants";
import { Group2274_1 } from "../../../assets/icons";

const OnboardingScreen3 = () => {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const [isConnecting, setIsConnecting] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const { t } = useTranslation();
  const { theme } = useTheme();

  const { connect } = useWalletContext();

  const handleConnectMetaMask = async () => {
    try {
      setIsConnecting(true);

      // Connect to MetaMask - useMetaMask hook now handles Redux sync automatically
      await connect();

      // Navigate directly without showing success modal
      navigation.navigate(ONBOARDING_SCREEN_NAMES.ONBOARDING_SCREEN_4);
    } catch (error) {
      console.error("MetaMask connection error:", error);
      setShowErrorModal(true);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleErrorModalClose = async () => {
    setShowErrorModal(false);

    // Logout and reset app state
    dispatch(logoutAction());
    await persistor.purge();

    // Navigate back to onboarding start
    navigation.reset({
      index: 0,
      routes: [{ name: "Onboarding" as never }],
    });
  };

  const styles = React.useMemo(() => getStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <View style={styles.content}>
          {/* Top Logo */}
          <View style={styles.topLogoContainer}>
            <RedatiumBrand
              iconSize={{ width: 24, height: 30 }}
              boxSize={{ width: 44, height: 44 }}
              boxBorderRadius={5}
              textStyle="h2"
              textColor={theme.colors.textInverse}
              textExtraStyle={{ fontWeight: "700" }}
              gap={Spacing.SPACING_16}
            />
          </View>

          {/* Title and Subtitle */}
          <View style={styles.textContainer}>
            <CustomText
              textStyle="large"
              color={theme.colors.textInverse}
              style={styles.title}
            >
              {t("onboarding.title3")}
            </CustomText>
            <CustomText
              textStyle="body"
              color={theme.colors.textInverse}
              style={styles.subtitle}
            >
              {t("onboarding.subtitle3")}
            </CustomText>
          </View>
          {/* Main Image */}
          <View style={styles.imageContainer}>
            <Image
              source={require("../../../assets/images/90fffa40cd41e0d75aa0f59b7eeb2470116af7ac.jpg")}
              style={styles.mainImage}
              resizeMode="cover"
            />
          </View>

          {/* Pixel Pattern at Bottom */}
          <View style={styles.pixelPatternContainer}>
            <Group2274_1
              width="100%"
              height={102}
              preserveAspectRatio="xMidYMid slice"
            />
          </View>
          <View style={styles.spacer} />

          {/* Button */}
          <View style={styles.buttonContainer}>
            <PrimaryButton
              label={
                isConnecting
                  ? t("onboarding.connecting")
                  : t("onboarding.connectWallet")
              }
              onPress={handleConnectMetaMask}
              fullWidth
              disabled={isConnecting}
              style={styles.button}
              textStyle={styles.buttonText}
            />
          </View>
        </View>
      </SafeAreaView>

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        title="Connection Failed"
        message="The connection to MetaMask was not successful. Please try again from the beginning."
        onClose={handleErrorModalClose}
        buttonText="OK"
      />
    </View>
  );
};

const getStyles = (theme: any) =>
  StyleSheet.create({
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
      paddingTop:
        Platform.OS === "ios" ? Spacing.SPACING_20 : Spacing.SPACING_40,
      marginBottom: Spacing.SPACING_32,
    },
    textContainer: {
      marginBottom: Spacing.SPACING_20,
    },
    title: {
      ...TextStyles.large,
      fontWeight: "700",
      marginBottom: Spacing.SPACING_12,
    },
    subtitle: {
      ...TextStyles.body,
      opacity: 0.9,
    },
    spacer: {
      flex: 1,
    },
    imageContainer: {
      borderRadius: Spacing.SPACING_24,
      overflow: "hidden",
      marginBottom: Spacing.SPACING_16,
      backgroundColor: theme.colors.lightBlue,
      aspectRatio: 1 / 0.72,
      width: "100%",
    },
    mainImage: {
      width: "100%",
      height: "100%",
      borderRadius: Spacing.SPACING_24,
    },
    pixelPatternContainer: {
      width: "100%",
      height: 102,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: Spacing.SPACING_24,
    },
    buttonContainer: {
      paddingBottom:
        Platform.OS === "ios" ? Spacing.SPACING_20 : Spacing.SPACING_32,
    },
    button: {
      borderRadius: Spacing.BUTTON_RADIUS,
      backgroundColor: theme.colors.mintGreen,
    },
    buttonText: {
      color: theme.colors.indigoBlue,
    },
  });

export default OnboardingScreen3;
