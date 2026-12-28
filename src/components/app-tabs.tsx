import React, { useState, useEffect } from 'react';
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
import { AuthScreen } from '@/components/auth/AuthScreen';
import { BrandColors } from '@/constants/theme';
import { notificationService } from '@/services/notification.service';

interface CustomTabButtonProps extends TabTriggerSlotProps {
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
  badgeCount?: number;
}

function CustomTabButton({
  label,
  activeIcon,
  inactiveIcon,
  badgeCount = 0,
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
          size={22}
          color={isFocused ? BrandColors.primary : '#1e293b'}
        />
        {badgeCount > 0 ? (
          <View style={styles.notifBadge}>
            <Text style={styles.notifBadgeText}>
              {badgeCount > 99 ? '99+' : badgeCount}
            </Text>
          </View>
        ) : null}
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
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadNotifCount(0);
      return;
    }
    notificationService
      .getUnreadCount()
      .then((res) => {
        setUnreadNotifCount(typeof res?.unread === 'number' ? res.unread : 0);
      })
      .catch(() => {});
  }, [isAuthenticated, pathname]);

  if (!isAuthenticated) {
    return <AuthScreen onSuccess={() => {}} />;
  }

  // Ẩn hoàn toàn thanh tab bar khi đang ở trang /auth
  const hideTabBar = pathname === '/auth';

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

          <TabTrigger
            name="appointments"
            href="/appointments"
            style={styles.hiddenTabTrigger}
          />

          <TabTrigger name="notifications" href="/notifications" asChild>
            <CustomTabButton
              label="Thông báo"
              activeIcon="notifications"
              inactiveIcon="notifications-outline"
              badgeCount={unreadNotifCount}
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
  hiddenTabTrigger: {
    display: 'none',
    width: 0,
    height: 0,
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
    paddingHorizontal: 6,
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
    width: 42,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconBadgeActive: {
    backgroundColor: BrandColors.primarySoft,
  },
  iconBadgeInactive: {
    backgroundColor: 'transparent',
  },
  notifBadge: {
    position: 'absolute',
    top: 2,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#e11d48',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  notifBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  tabLabel: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
  tabLabelActive: {
    color: BrandColors.primary,
    fontWeight: '700',
  },
  tabLabelInactive: {
    color: '#334155',
    fontWeight: '500',
  },
});
