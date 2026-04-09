import React from "react";
import { View, StyleSheet, StatusBar, Platform, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { ONBOARDING_SCREEN_NAMES } from "../constants/onboarding";
import { PrimaryButton } from "../../../shared/components/buttons/PrimaryButton";
import { CustomText } from "../../../shared/components/ui/CustomText";
import { useTranslation } from "../../../localization/useTranslation";
import { useTheme } from "../../../theme/useTheme";
import { TextStyles } from "../../../theme/textStyles";
import { Spacing } from "../../../shared/styles/Constants";
import { RedatiumBrand } from "../../../shared/components/brand/RedatiumBrand";

const OnboardingScreen1 = () => {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { theme } = useTheme();

  const handleNext = () => {
    navigation.navigate(ONBOARDING_SCREEN_NAMES.ONBOARDING_SCREEN_2);
  };

  const styles = React.useMemo(() => getStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Background Image */}
      <Image
        source={require("../../../assets/images/onboarding-bg-1.png")}
        style={styles.backgroundImage}
        resizeMode="cover"
      />

      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <View style={styles.content}>
          {/* Center Logo */}
          <View style={styles.centerLogoContainer}>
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

          {/* Text content at bottom */}
          <View style={styles.textContent}>
            <CustomText
              textStyle="large"
              color={theme.colors.textInverse}
              style={styles.titleText}
            >
              {t("onboarding.title1_line1")}
            </CustomText>
            <CustomText
              textStyle="large"
              color={theme.colors.textInverse}
              style={styles.titleText}
            >
              {t("onboarding.title1_line2")}
            </CustomText>
          </View>

          {/* Button at bottom */}
          <View style={styles.buttonContainer}>
            <PrimaryButton
              label={t("common.next")}
              onPress={handleNext}
              variant="primary"
              fullWidth
              style={styles.button}
            />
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
  backgroundImage: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.SCREEN_PADDING,
  },
  centerLogoContainer: {
    flex: 1,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  spacer: {
    height: Spacing.SPACING_40,
  },
  textContent: {
    marginBottom: Spacing.SPACING_24,
  },
  titleText: {
    ...TextStyles.large,
    marginBottom: Spacing.SPACING_4,
  },
  buttonContainer: {
    paddingBottom:
      Platform.OS === "ios" ? Spacing.SPACING_20 : Spacing.SPACING_32,
  },
  button: {
    borderRadius: Spacing.BUTTON_RADIUS,
  },
});

export default OnboardingScreen1;
