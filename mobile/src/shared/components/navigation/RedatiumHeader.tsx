import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../../core/navigation/RootNavigator';
import { useTheme } from '../../../theme/useTheme';
import { RedatiumBrand } from '../brand/RedatiumBrand';
import { Spacing } from '../../styles/Constants';
import {
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../../../assets/icons';

type NavigationProp = StackNavigationProp<RootStackParamList>;

interface RedatiumHeaderProps {
  showNotifications?: boolean;
  showProfile?: boolean;
  onNotificationPress?: () => void;
  onProfilePress?: () => void;
}

export const RedatiumHeader: React.FC<RedatiumHeaderProps> = ({
  showNotifications = true,
  showProfile = true,
  onNotificationPress,
  onProfilePress,
}) => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const { theme } = useTheme();

  const styles = React.useMemo(() => getStyles(theme), [theme]);

  const handleNotificationPress = () => {
    if (onNotificationPress) {
      onNotificationPress();
    } else {
      navigation.navigate('Notifications');
    }
  };

  const handleProfilePress = () => {
    if (onProfilePress) {
      onProfilePress();
    } else {
      navigation.navigate('Profile');
    }
  };

  return (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      <View style={styles.headerContent}>
        <RedatiumBrand
          iconSize={{ width: 24, height: 30 }}
          boxSize={{ width: 44, height: 44 }}
          boxBorderRadius={5}
          textStyle="h2"
          textColor={theme.colors.white}
          textExtraStyle={{ fontWeight: "700" }}
          gap={Spacing.SPACING_16}
        />
        <View style={styles.headerIcons}>
          {showNotifications && (
            <Pressable
              style={styles.iconButton}
              onPress={handleNotificationPress}
            >
              <NotificationIcon width={24} height={24} fill={theme.colors.white} />
            </Pressable>
          )}
          {showProfile && (
            <Pressable
              style={styles.iconButton}
              onPress={handleProfilePress}
            >
              <UserIcon width={24} height={24} fill={theme.colors.white} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  header: {
    backgroundColor: theme.colors.indigoBlue,
    paddingHorizontal: Spacing.SPACING_20,
    paddingBottom: Spacing.SPACING_16,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.SPACING_16,
  },
  headerIcons: {
    flexDirection: 'row',
    gap: Spacing.SPACING_12,
  },
  iconButton: {
    width: Spacing.SPACING_40,
    height: Spacing.SPACING_40,
    borderRadius: Spacing.SPACING_20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});