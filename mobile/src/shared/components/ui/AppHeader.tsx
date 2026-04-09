import React from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  StatusBar,
  Platform,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
// Removed LinearGradient dependency - using View with backgroundColor instead
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';
import { Icon } from './Icon';
import { CustomText } from './CustomText';
import { RedatiumBrand } from '../brand/RedatiumBrand';
import { Spacing } from '../../styles/Constants';

interface AppHeaderProps {
  showBack?: boolean;
  title?: string;
  showLogo?: boolean;
  showNotifications?: boolean;
  showProfile?: boolean;
  onNotificationPress?: () => void;
  onProfilePress?: () => void;
  customLeft?: React.ReactNode;
  customRight?: React.ReactNode;
  style?: ViewStyle;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  showBack = false,
  title,
  showLogo = true,
  showNotifications = true,
  showProfile = true,
  onNotificationPress,
  onProfilePress,
  customLeft,
  customRight,
  style,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  const styles = React.useMemo(() => getStyles(theme), [theme]);

  return (
    <>
      <StatusBar
        barStyle="light-content"
        backgroundColor={theme.colors.primary}
      />
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.colors.primary,
            paddingTop: insets.top,
            minHeight: 56 + insets.top,
          },
          style,
        ]}
      >
        <View style={styles.content}>
          {/* Left Section */}
          <View style={styles.leftSection}>
            {customLeft ? (
              customLeft
            ) : showBack ? (
              <Pressable
                onPress={handleBack}
                style={styles.backButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Icon name="back" size={24} color={theme.colors.textInverse} />
                <CustomText
                  textStyle="body"
                  color={theme.colors.textInverse}
                  style={styles.backText}
                >
                  {t('common.back')}
                </CustomText>
              </Pressable>
            ) : showLogo ? (
              <RedatiumBrand
                iconSize={{ width: 24, height: 30 }}
                boxSize={{ width: 44, height: 44 }}
                boxBorderRadius={5}
                textStyle="h2"
                textColor={theme.colors.white}
                textExtraStyle={{ fontWeight: "700" }}
                gap={Spacing.SPACING_16}
              />
            ) : null}
          </View>

          {/* Center Section - Title */}
          {title && !showLogo && (
            <View style={styles.centerSection}>
              <CustomText
                textStyle="subtitle"
                color={theme.colors.textInverse}
                style={styles.title}
                numberOfLines={1}
              >
                {title}
              </CustomText>
            </View>
          )}

          {/* Right Section */}
          <View style={styles.rightSection}>
            {customRight ? (
              customRight
            ) : (
              <>
                {showNotifications && (
                  <Pressable
                    onPress={onNotificationPress}
                    style={styles.iconButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Icon
                      name="notification"
                      size={24}
                      color={theme.colors.textInverse}
                    />
                  </Pressable>
                )}
                {showProfile && (
                  <Pressable
                    onPress={onProfilePress}
                    style={styles.iconButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Icon
                      name="profile"
                      size={24}
                      color={theme.colors.textInverse}
                    />
                  </Pressable>
                )}
              </>
            )}
          </View>
        </View>

        {/* System Status Bar Icons */}
        <View style={styles.statusBar}>
          <CustomText
            textStyle="caption"
            color={theme.colors.textInverse}
            style={styles.time}
          >
          </CustomText>
          <View style={styles.systemIcons}>
            <Icon name="signal" size={14} color={theme.colors.textInverse} />
            <Icon name="wifi" size={14} color={theme.colors.textInverse} />
            <Icon name="battery" size={14} color={theme.colors.textInverse} />
          </View>
        </View>
      </View>
    </>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    height: 56,
  },
  leftSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  centerSection: {
    position: 'absolute',
    left: 60,
    right: 60,
    alignItems: 'center',
  },
  rightSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backText: {
    marginLeft: 4,
  },
  title: {
    textAlign: 'center',
  },
  iconButton: {
    marginLeft: 16,
    padding: 4,
  },
  statusBar: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 10 : 5,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  time: {
    fontWeight: '600',
  },
  systemIcons: {
    flexDirection: 'row',
    gap: 6,
  },
});
