import React from "react";
import { View, StyleSheet, StatusBar, Platform, Image, Dimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { ONBOARDING_SCREEN_NAMES } from "../constants/onboarding";
import { PrimaryButton } from "../../../shared/components/buttons/PrimaryButton";
import { CustomText } from "../../../shared/components/ui/CustomText";
import { RedatiumBrand } from "../../../shared/components/brand/RedatiumBrand";
import { useTranslation } from "../../../localization/useTranslation";
import { useTheme } from "../../../theme/useTheme";
import { TextStyles } from "../../../theme/textStyles";
import { Spacing } from "../../../shared/styles/Constants";
import { Group2274 } from "../../../assets/icons";

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const OnboardingScreen2 = () => {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { theme } = useTheme();

  const handleNext = () => {
    navigation.navigate(ONBOARDING_SCREEN_NAMES.ONBOARDING_SCREEN_3);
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

          {/* Spacer */}
          <View style={styles.spacer} />

          {/* Main Image with Pixel Pattern Overlay */}
          <View style={styles.imageContainer}>
            <Image
              source={require("../../../assets/images/d826d37dab5f024e6a0d41653b2509230619ec5c.jpg")}
              style={styles.mainImage}
              resizeMode="cover"
            />
            {/* Pixel Pattern Overlay at Bottom */}
            <View style={styles.pixelOverlay}>
              <Group2274
                width="100%"
                height={102}
                preserveAspectRatio="xMidYMax slice"
              />
            </View>
          </View>

          {/* Text Content */}
          <View style={styles.textContent}>
            <CustomText
              textStyle="large"
              color={theme.colors.textInverse}
              style={styles.title}
            >
              {t("onboarding.title2")}
            </CustomText>
            <CustomText
              textStyle="subtitle"
              color={theme.colors.textInverse}
              style={styles.subtitle}
            >
              {t("onboarding.subtitle2")}
            </CustomText>
          </View>

          {/* Button */}
          <View style={styles.buttonContainer}>
            <PrimaryButton
              label={t("common.next")}
              onPress={handleNext}
              fullWidth
              style={styles.button}
              textStyle={styles.buttonText}
            />
          </View>
        </View>
      </SafeAreaView>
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
      marginBottom: Spacing.SPACING_20,
    },
    spacer: {
      height: Spacing.SPACING_20,
    },
    imageContainer: {
      borderRadius: Spacing.SPACING_24,
      overflow: "hidden",
      marginBottom: Spacing.SPACING_24,
      backgroundColor: theme.colors.white,
      height: SCREEN_HEIGHT * 0.35,
      maxHeight: 400,
      minHeight: 280,
    },
    mainImage: {
      width: "100%",
      height: "100%",
    },
    pixelOverlay: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      height: 102,
      overflow: "hidden",
    },
    textContent: {
      marginBottom: Spacing.SPACING_24,
    },
    title: {
      ...TextStyles.large,
      fontWeight: "700",
      marginBottom: Spacing.SPACING_12,
    },
    subtitle: {
      ...TextStyles.subtitle,
      opacity: 0.85,
    },
    buttonContainer: {
      paddingBottom:
        Platform.OS === "ios" ? Spacing.SPACING_20 : Spacing.SPACING_32,
      marginTop: "auto",
    },
    button: {
      borderRadius: Spacing.BUTTON_RADIUS,
      backgroundColor: theme.colors.mintGreen,
    },
    buttonText: {
      color: theme.colors.indigoBlue,
    },
  });

export default OnboardingScreen2;
