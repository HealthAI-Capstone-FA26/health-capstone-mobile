import React from 'react';
import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  type TabTriggerSlotProps,
  type TabListProps,
} from 'expo-router/ui';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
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
        isFocused ? styles.tabItemActive : null,
        pressed ? styles.tabItemPressed : null,
      ]}
    >
      {isFocused ? <View style={styles.activeTopIndicator} /> : null}
      <View
        style={[
          styles.iconBadge,
          isFocused ? styles.iconBadgeActive : styles.iconBadgeInactive,
        ]}
      >
        <Ionicons
          name={isFocused ? activeIcon : inactiveIcon}
          size={19}
          color={isFocused ? '#ffffff' : '#475569'}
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
      pointerEvents="box-none"
      style={[
        styles.floatingDockWrapper,
        { bottom: Math.max(insets.bottom, 10) },
      ]}
    >
      <View style={styles.floatingDockCard}>{props.children}</View>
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
              label="Kết quả"
              activeIcon="pulse"
              inactiveIcon="pulse-outline"
            />
          </TabTrigger>

          <TabTrigger name="account" href="/account" asChild>
            <CustomTabButton
              label="Tài khoản"
              activeIcon="person"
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
  floatingDockWrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 999,
    elevation: 20,
    alignItems: 'center',
  },
  floatingDockCard: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: Platform.OS === 'ios' ? 0.18 : 0.25,
    shadowRadius: 18,
    elevation: 16,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 18,
    position: 'relative',
    gap: 3,
  },
  tabItemActive: {
    backgroundColor: '#eff6ff',
  },
  tabItemPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  activeTopIndicator: {
    position: 'absolute',
    top: 2,
    width: 18,
    height: 3,
    borderRadius: 999,
    backgroundColor: '#0052cc',
  },
  iconBadge: {
    width: 34,
    height: 30,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeActive: {
    backgroundColor: '#0052cc',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 4,
  },
  iconBadgeInactive: {
    backgroundColor: '#f1f5f9',
  },
  tabLabel: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
  tabLabelActive: {
    color: '#0052cc',
    fontWeight: '800',
  },
  tabLabelInactive: {
    color: '#334155',
    fontWeight: '700',
  },
});
