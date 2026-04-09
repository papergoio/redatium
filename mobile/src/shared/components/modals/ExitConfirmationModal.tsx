import React from "react";
import { View, Modal, StyleSheet, Pressable, Dimensions } from "react-native";
import { Button } from "../buttons";
import { CustomText } from "../ui/CustomText";
import { useTheme } from "../../../theme/useTheme.ts";
import { useTranslation } from "../../../localization/useTranslation";
import { Spacing } from "../../styles/Constants";

interface ExitConfirmationModalProps {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
}

/**
 * Exit Confirmation Modal
 * Asks user to confirm before exiting the app
 */
const ExitConfirmationModal: React.FC<ExitConfirmationModalProps> = ({
  visible,
  onConfirm,
  onCancel,
  title,
  message,
  confirmText,
  cancelText,
}) => {
  const { theme } = useTheme();

  const styles = React.useMemo(() => getStyles(theme), [theme]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={styles.modalContainer}>
          <CustomText
            textStyle="h5"
            color={theme.colors.indigoBlue}
            style={styles.title}
          >
            {title}
          </CustomText>
          <CustomText
            textStyle="body"
            color={theme.colors.indigoBlue}
            style={styles.message}
          >
            {message}
          </CustomText>
          <View style={styles.buttonContainer}>
            {cancelText ? (
              <Button
                label={cancelText}
                style={styles.cancelButton}
                onPress={onCancel}
                textStyle={{ color: theme.colors.indigoBlue, fontWeight: "600" }}
              />
            ) : null}
            <Button
              label={confirmText}
              style={styles.exitButton}
              onPress={onConfirm}
              textStyle={{ color: theme.colors.mintGreen, fontWeight: "700" }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const { width } = Dimensions.get("window");

const getStyles = (theme: any) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: Spacing.SPACING_20,
    },
    modalContainer: {
      backgroundColor: theme.colors.surface,
      borderRadius: Spacing.SPACING_20,
      padding: Spacing.SPACING_32,
      width: width - Spacing.SPACING_40,
      maxWidth: 400,
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: {
        width: 0,
        height: 4,
      },
      shadowOpacity: 0.3,
      shadowRadius: Spacing.SPACING_12,
      elevation: 8,
    },
    title: {
      marginBottom: Spacing.SPACING_12,
      textAlign: "center",
    },
    message: {
      textAlign: "center",
      marginBottom: Spacing.SPACING_32,
    },
    buttonContainer: {
      flexDirection: "column",
      alignItems: "center",
      width: "100%",
    },
    cancelButton: {
      width: "100%",
      borderRadius: Spacing.BUTTON_RADIUS,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: 'transparent',
      marginBottom: Spacing.SPACING_16,
    },
    exitButton: {
      backgroundColor: theme.colors.indigoBlue,
      width: "100%",
      borderRadius: Spacing.BUTTON_RADIUS,
      alignItems: "center",
      justifyContent: "center",
    },
  });

export default ExitConfirmationModal;
