import React from 'react';
import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  type TabTriggerSlotProps,
  type TabListProps,
} from 'expo-router/ui';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';

interface CustomTabButtonProps extends TabTriggerSlotProps {
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
}

function CustomTabButton({
  label,
  activeIcon,
  inactiveIcon,
  isFocused,
  ref: _ref,
  ...props
}: CustomTabButtonProps) {
  return (
    <Pressable
      {...props}
      style={({ pressed }) => [
        styles.tabItem,
        pressed ? styles.tabItemPressed : null,
      ]}
    >
      <View
        style={[
          styles.iconBadge,
          isFocused ? styles.iconBadgeActive : styles.iconBadgeInactive,
        ]}
      >
        <Ionicons
          name={isFocused ? activeIcon : inactiveIcon}
          size={23}
          color={isFocused ? '#1d4ed8' : '#1e293b'}
        />
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.tabLabel,
          isFocused ? styles.tabLabelActive : styles.tabLabelInactive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function FloatingHospitalTabList({
  hidden,
  ...props
}: TabListProps & { hidden?: boolean }) {
  const insets = useSafeAreaInsets();

  if (hidden) {
    return <View style={styles.hiddenTabList}>{props.children}</View>;
  }

  return (
    <View
      {...props}
      style={[
        styles.bottomBarWrapper,
        { paddingBottom: Math.max(insets.bottom, 10) },
      ]}
    >
      <View style={styles.bottomBarInner}>{props.children}</View>
    </View>
  );
}

export default function AppTabs() {
  const { isAuthenticated } = useAuth();
  const pathname = usePathname();

  // Ẩn hoàn toàn thanh tab bar khi chưa đăng nhập hoặc đang ở trang /auth
  const hideTabBar = !isAuthenticated || pathname === '/auth';

  return (
    <Tabs>
      <TabSlot style={styles.tabSlot} />
      <TabList asChild>
        <FloatingHospitalTabList hidden={hideTabBar}>
          <TabTrigger name="index" href="/" asChild>
            <CustomTabButton
              label="Trang chủ"
              activeIcon="home"
              inactiveIcon="home-outline"
            />
          </TabTrigger>

          <TabTrigger name="appointments" href="/appointments" asChild>
            <CustomTabButton
              label="Đặt lịch"
              activeIcon="calendar"
              inactiveIcon="calendar-outline"
            />
          </TabTrigger>

          <TabTrigger name="results" href="/results" asChild>
            <CustomTabButton
              label="Chức năng"
              activeIcon="layers"
              inactiveIcon="layers-outline"
            />
          </TabTrigger>

          <TabTrigger name="account" href="/account" asChild>
            <CustomTabButton
              label="Tài khoản"
              activeIcon="person-circle"
              inactiveIcon="person-outline"
            />
          </TabTrigger>
        </FloatingHospitalTabList>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabSlot: {
    flex: 1,
  },
  hiddenTabList: {
    display: 'none',
    height: 0,
    width: 0,
    overflow: 'hidden',
  },
    bottomBarWrapper: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 999,
      elevation: 12,
      backgroundColor: '#ffffff',
      borderTopWidth: 1,
      borderTopColor: '#e2e8f0',
      paddingTop: 8,
      alignItems: 'center',
    },
      bottomBarInner: {
        width: '100%',
        maxWidth: 540,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingHorizontal: 8,
      },
      tabItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
      },
      tabItemPressed: {
        opacity: 0.75,
      },
      iconBadge: {
        width: 44,
        height: 38,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
      },
      iconBadgeActive: {
        backgroundColor: '#e8f1ff',
      },
      iconBadgeInactive: {
        backgroundColor: 'transparent',
      },
      tabLabel: {
        fontSize: 12,
        letterSpacing: 0.1,
      },
      tabLabelActive: {
        color: '#1d4ed8',
        fontWeight: '700',
      },
      tabLabelInactive: {
        color: '#334155',
        fontWeight: '500',
      },
    });
