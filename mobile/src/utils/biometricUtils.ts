import ReactNativeBiometrics, { BiometryTypes } from 'react-native-biometrics';

const rnBiometrics = new ReactNativeBiometrics();

export interface BiometricAvailability {
  available: boolean;
  biometryType: BiometryTypes | null;
}

export interface BiometricAuthResult {
  success: boolean;
  cancelled: boolean;
  error?: string;
}

/**
 * Check if biometric authentication is available on the device
 */
export const checkBiometricAvailability = async (): Promise<BiometricAvailability> => {
  try {
    const { available, biometryType } = await rnBiometrics.isSensorAvailable();
    return {
      available,
      biometryType: biometryType as BiometryTypes,
    };
  } catch (error) {
    console.error('Error checking biometric availability:', error);
    return {
      available: false,
      biometryType: null,
    };
  }
};

/**
 * Get user-friendly biometric type name
 */
export const getBiometricName = (biometryType: BiometryTypes | null): string => {
  if (biometryType === BiometryTypes.FaceID) {
    return 'Face ID';
  } else if (biometryType === BiometryTypes.TouchID) {
    return 'Touch ID';
  } else if (biometryType === BiometryTypes.Biometrics) {
    return 'Fingerprint';
  }
  return 'Biometric';
};

/**
 * Perform biometric authentication
 * Returns success status and whether the user cancelled
 */
export const performBiometricAuth = async (
  promptMessage: string = 'Authenticate to continue'
): Promise<BiometricAuthResult> => {
  try {
    // First check if biometrics are available
    const { available } = await checkBiometricAvailability();

    if (!available) {
      return {
        success: false,
        cancelled: false,
        error: 'Biometric authentication is not available on this device',
      };
    }

    // Attempt authentication
    const { success } = await rnBiometrics.simplePrompt({
      promptMessage,
      cancelButtonText: 'Cancel',
    });

    return {
      success,
      cancelled: !success, // If not success, user cancelled
    };
  } catch (error: any) {
    console.error('Biometric authentication error:', error);

    // Check if user cancelled
    const errorMessage = error?.message || '';
    const isCancelled =
      errorMessage.includes('cancel') ||
      errorMessage.includes('Cancel') ||
      errorMessage.includes('User') ||
      error?.code === 'USER_CANCEL';

    return {
      success: false,
      cancelled: isCancelled,
      error: errorMessage,
    };
  }
};

/**
 * Create biometric keys for secure storage
 */
export const createBiometricKeys = async (): Promise<string | null> => {
  try {
    const { publicKey } = await rnBiometrics.createKeys();
    console.log('Biometric keys created successfully');
    return publicKey;
  } catch (error) {
    console.error('Error creating biometric keys:', error);
    return null;
  }
};
