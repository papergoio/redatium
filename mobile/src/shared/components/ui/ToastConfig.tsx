import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { BaseToast, ErrorToast, ToastConfig } from 'react-native-toast-message';
import { colors } from '../../../theme/palette';

export const toastConfig: ToastConfig = {
  success: (props) => (
    <BaseToast
      {...props}
      style={styles.successToast}
      contentContainerStyle={styles.contentContainer}
      text1Style={styles.text1}
      text2Style={styles.text2}
      text2NumberOfLines={2}
      renderLeadingIcon={() => (
        <View style={styles.iconContainer}>
          <Text style={styles.successIcon}>✓</Text>
        </View>
      )}
    />
  ),
  error: (props) => (
    <ErrorToast
      {...props}
      style={styles.errorToast}
      contentContainerStyle={styles.contentContainer}
      text1Style={styles.text1}
      text2Style={styles.text2}
      text2NumberOfLines={2}
      renderLeadingIcon={() => (
        <View style={[styles.iconContainer, styles.errorIconContainer]}>
          <Text style={styles.errorIcon}>✕</Text>
        </View>
      )}
    />
  ),
  info: (props) => (
    <BaseToast
      {...props}
      style={styles.infoToast}
      contentContainerStyle={styles.contentContainer}
      text1Style={styles.text1}
      text2Style={styles.text2}
      text2NumberOfLines={2}
      renderLeadingIcon={() => (
        <View style={[styles.iconContainer, styles.infoIconContainer]}>
          <Text style={styles.infoIcon}>i</Text>
        </View>
      )}
    />
  ),
};

const styles = StyleSheet.create({
  successToast: {
    borderLeftColor: colors.green,
    borderLeftWidth: 6,
    backgroundColor: colors.white,
    height: 'auto',
    minHeight: 70,
    paddingVertical: 12,
    borderRadius: 16,
    shadowColor: colors.indigoBlue,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  errorToast: {
    borderLeftColor: colors.redDestructive,
    borderLeftWidth: 6,
    backgroundColor: colors.white,
    height: 'auto',
    minHeight: 70,
    paddingVertical: 12,
    borderRadius: 16,
    shadowColor: colors.indigoBlue,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  infoToast: {
    borderLeftColor: colors.indigoBlue,
    borderLeftWidth: 6,
    backgroundColor: colors.white,
    height: 'auto',
    minHeight: 70,
    paddingVertical: 12,
    borderRadius: 16,
    shadowColor: colors.indigoBlue,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  text1: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    marginBottom: 4,
  },
  text2: {
    fontSize: 14,
    fontWeight: '400',
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    lineHeight: 20,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.green,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 16,
  },
  successIcon: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
  },
  errorIconContainer: {
    backgroundColor: colors.redDestructive,
  },
  errorIcon: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
  },
  infoIconContainer: {
    backgroundColor: colors.indigoBlue,
  },
  infoIcon: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.white,
    fontFamily: 'Satoshi',
  },
});
