import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, ViewStyle } from "react-native";
import ModalSheet, { ModalSheetRef } from "rn-modal-bottom-sheet";
import { useTheme } from "../../../theme/useTheme";
import { Button } from "../buttons/Button";

export interface ActionSheetOption {
  label: string;
  value: string;
  variant?: "default" | "primary" | "destructive";
  icon?: React.ReactNode;
  onPress?: () => void;
}

interface ActionSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
  options: ActionSheetOption[];
  onOptionPress?: (option: ActionSheetOption) => void;
  cancelLabel?: string;
  showCancel?: boolean;
  style?: ViewStyle;
}

export const ActionSheet: React.FC<ActionSheetProps> = ({
  visible,
  onClose,
  title,
  message,
  options,
  onOptionPress,
  cancelLabel = "Cancel",
  showCancel = true,
  style,
}) => {
  const { theme } = useTheme();
  const modalSheetRef = useRef<ModalSheetRef>(null);

  // Sync visible prop with ModalSheet's internal state
  useEffect(() => {
    if (visible) {
      modalSheetRef.current?.open();
    } else {
      modalSheetRef.current?.close();
    }
  }, [visible]);

  const handleOptionPress = (option: ActionSheetOption) => {
    onOptionPress?.(option);
    option.onPress?.();
    onClose();
  };

  return (
    <ModalSheet
      ref={modalSheetRef}
      onClose={onClose}
      backgroundColor="#EBE9F9"
      containerStyle={[
        styles.container,
        style,
      ]}
    >
      {/* Options */}
      <View style={styles.optionsContainer}>
        {options.map((option, index) => {
          if (option.variant === "primary" || option.variant === "destructive") {
            return (
              <Button
                key={`${option.value}-${index}`}
                label={option.label}
                variant={option.variant}
                onPress={() => handleOptionPress(option)}
                fullWidth
                icon={option.icon}
                style={styles.actionButton}
              />
            );
          }

          return (
            <View
              key={`${option.value}-${index}`}
              style={[
                styles.defaultOption,
                {
                  borderBottomColor: theme.colors.border,
                  borderBottomWidth: index < options.length - 1 ? 1 : 0,
                },
              ]}
            >
              {option.icon && (
                <View style={styles.optionIcon}>{option.icon}</View>
              )}
              <Text
                style={[
                  styles.defaultOptionText,
                  { color: theme.colors.primary },
                ]}
                onPress={() => handleOptionPress(option)}
              >
                {option.label}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Cancel Button */}
      {showCancel && (
        <Button
          label={cancelLabel}
          variant="ghost"
          onPress={onClose}
          fullWidth
          style={styles.cancelButton}
        />
      )}
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  header: {
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.05)",
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    fontFamily: "Satoshi-Medium",
    textAlign: "center",
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    fontFamily: "Satoshi-Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  optionsContainer: {
    paddingVertical: 16,
    gap: 10,
  },
  actionButton: {
    height: 48,
    borderRadius: 30,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  // Default option (text only - for non-button options)
  defaultOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
  },
  optionIcon: {
    marginRight: 12,
  },
  defaultOptionText: {
    fontSize: 16,
    fontFamily: "Satoshi-Regular",
  },
  cancelButton: {
    marginTop: 8,
  },
});
