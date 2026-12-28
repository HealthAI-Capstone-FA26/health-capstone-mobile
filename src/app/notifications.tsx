import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useAuth } from '@/context/auth-context';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { AppBackground } from '@/components/app-background';
import { BottomTabInset, Spacing } from '@/constants/theme';
import {
  notificationService,
  type NotificationItem,
} from '@/services/notification.service';
import { HospitalGlassCard } from '@/components/patient/HospitalGlassCard';

type NotificationFilterTab = 'all' | 'unread';

const formatTimeVi = (iso?: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} • ${hh}:${min}`;
};

const getNotifIcon = (
  type?: string
): { name: keyof typeof Ionicons.glyphMap; color: string; bg: string } => {
  const t = (type || '').toLowerCase();
  if (t.includes('result') || t.includes('lab') || t.includes('ecg')) {
    return { name: 'flask-outline', color: '#059669', bg: '#dcfce7' };
  }
  if (t.includes('prescription')) {
    return { name: 'medkit-outline', color: '#7c3aed', bg: '#f3e8ff' };
  }
  if (t.includes('appointment') || t.includes('reminder')) {
    return { name: 'calendar-outline', color: '#005284', bg: '#dbeafe' };
  }
  return { name: 'notifications-outline', color: '#005284', bg: '#eff6ff' };
};

export default function NotificationsScreen() {
  const { isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState<NotificationFilterTab>('all');
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadNotifications = useCallback(
    async (silent = false) => {
      if (!isAuthenticated) return;
      if (!silent) setIsLoading(true);
      else setIsRefreshing(true);
      setErrorMsg(null);

      try {
        const res = await notificationService.list({ limit: 50 });
        setItems(Array.isArray(res?.items) ? res.items : []);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Không thể tải danh sách thông báo.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [isAuthenticated]
  );

  useEffect(() => {
    if (isAuthenticated) {
      loadNotifications(false);
    }
  }, [isAuthenticated, loadNotifications]);

  const handleMarkRead = useCallback(async (item: NotificationItem) => {
    if (item.readAt) return;
    const nowIso = new Date().toISOString();
    setItems((prev) =>
      prev.map((n) =>
        n.notificationId === item.notificationId ? { ...n, readAt: nowIso } : n
      )
    );
    try {
      await notificationService.markRead(item.notificationId);
    } catch {
      // Ignore silent read error
    }
  }, []);

  const handleMarkAllRead = useCallback(async () => {
    if (isMarkingAll) return;
    setIsMarkingAll(true);
    try {
      await notificationService.markAllRead();
      const nowIso = new Date().toISOString();
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || nowIso })));
    } catch {
      // Ignore
    } finally {
      setIsMarkingAll(false);
    }
  }, [isMarkingAll]);

  const unreadItems = useMemo(
    () => items.filter((n) => !n.readAt),
    [items]
  );

  const visibleItems = activeTab === 'unread' ? unreadItems : items;

  if (!isAuthenticated) {
    return <AuthScreen onSuccess={() => {}} />;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppBackground />

      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Thông báo</Text>
          <Text style={styles.headerSubtitle}>
            {unreadItems.length > 0
              ? `${unreadItems.length} thông báo chưa đọc`
              : 'Cập nhật lịch hẹn & kết quả khám'}
          </Text>
        </View>

        {unreadItems.length > 0 ? (
          <Pressable
            onPress={handleMarkAllRead}
            disabled={isMarkingAll}
            style={({ pressed }) => [
              styles.markAllBtn,
              pressed ? styles.pressed : null,
            ]}
            accessibilityRole="button"
          >
            <Ionicons name="checkmark-done-outline" size={16} color="#005284" />
            <Text style={styles.markAllText}>Đọc tất cả</Text>
          </Pressable>
        ) : null}
      </View>

      {/* 2 Tabs: Tất cả & Chưa đọc */}
      <View style={styles.tabsContainer}>
        <View style={styles.segmentedTrack}>
          <Pressable
            onPress={() => setActiveTab('all')}
            style={({ pressed }) => [
              styles.segmentBtn,
              activeTab === 'all' ? styles.segmentBtnActive : null,
              pressed ? styles.pressed : null,
            ]}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.segmentText,
                activeTab === 'all' ? styles.segmentTextActive : null,
              ]}
            >
              Tất cả ({items.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('unread')}
            style={({ pressed }) => [
              styles.segmentBtn,
              activeTab === 'unread' ? styles.segmentBtnActive : null,
              pressed ? styles.pressed : null,
            ]}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.segmentText,
                activeTab === 'unread' ? styles.segmentTextActive : null,
              ]}
            >
              Chưa đọc ({unreadItems.length})
            </Text>
          </Pressable>
        </View>
      </View>

      {/* List */}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: BottomTabInset + Spacing.four + 20 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadNotifications(true)}
            tintColor="#005284"
          />
        }
      >
        {isLoading ? (
          <HospitalGlassCard style={styles.stateCard}>
            <ActivityIndicator size="large" color="#005284" />
            <Text style={styles.stateText}>Đang tải thông báo...</Text>
          </HospitalGlassCard>
        ) : errorMsg ? (
          <HospitalGlassCard style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={34} color="#dc2626" />
            <Text style={styles.emptyTitle}>Không thể tải thông báo</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <Pressable
              onPress={() => loadNotifications(false)}
              style={({ pressed }) => [
                styles.retryBtn,
                pressed ? styles.pressed : null,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.retryBtnText}>Thử lại</Text>
            </Pressable>
          </HospitalGlassCard>
        ) : visibleItems.length === 0 ? (
          <HospitalGlassCard style={styles.stateCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name={
                  activeTab === 'unread'
                    ? 'checkmark-circle-outline'
                    : 'notifications-off-outline'
                }
                size={32}
                color="#005284"
              />
            </View>
            <Text style={styles.emptyTitle}>
              {activeTab === 'unread'
                ? 'Bạn đã đọc hết thông báo'
                : 'Chưa có thông báo nào'}
            </Text>
            <Text style={styles.stateText}>
              {activeTab === 'unread'
                ? 'Tất cả thông báo mới đều đã được xem.'
                : 'Thông báo nhắc lịch khám, tái khám và kết quả cận lâm sàng sẽ hiển thị tại đây.'}
            </Text>
          </HospitalGlassCard>
        ) : (
          visibleItems.map((item, idx) => {
            const isUnread = !item.readAt;
            const icon = getNotifIcon(item.notificationType);
            const title =
              item.title || item.subject || 'Thông báo từ Phòng Khám 4AM';
            const body = item.content || item.body || item.message || '';

            return (
              <Animated.View
                key={`${activeTab}-${item.notificationId}`}
                entering={FadeInDown.delay(Math.min(idx, 5) * 35).duration(200)}
              >
                <Pressable
                  onPress={() => handleMarkRead(item)}
                  style={({ pressed }) => [pressed ? styles.pressed : null]}
                  accessibilityRole="button"
                >
                <HospitalGlassCard
                  style={[
                    styles.notifCard,
                    isUnread ? styles.notifCardUnread : null,
                  ]}
                >
                  <View style={[styles.iconCircle, { backgroundColor: icon.bg }]}>
                    <Ionicons name={icon.name} size={20} color={icon.color} />
                  </View>
                  <View style={styles.notifBody}>
                    <View style={styles.notifTopRow}>
                      <Text
                        style={[
                          styles.notifTitle,
                          isUnread ? styles.notifTitleUnread : null,
                        ]}
                        numberOfLines={2}
                      >
                        {title}
                      </Text>
                      {isUnread ? <View style={styles.unreadDot} /> : null}
                    </View>
                    {body ? (
                      <Text style={styles.notifDesc} numberOfLines={4}>
                        {body}
                      </Text>
                    ) : null}
                    <View style={styles.notifFooterRow}>
                      <Text style={styles.notifTime}>
                        {formatTimeVi(item.sentAt || item.createdAt)}
                      </Text>
                      {isUnread ? (
                        <Text style={styles.unreadBadgeText}>Mới</Text>
                      ) : null}
                    </View>
                  </View>
                </HospitalGlassCard>
                </Pressable>
              </Animated.View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15, 23, 42, 0.1)',
  },
  headerTitleWrap: {
    flex: 1,
    paddingRight: 10,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0f172a',
  },
  headerSubtitle: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 2,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005284',
  },
  tabsContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  segmentedTrack: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.14)',
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#005284',
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  segmentTextActive: {
    color: '#ffffff',
  },
  pressed: {
    opacity: 0.78,
  },
  scrollBody: {
    paddingHorizontal: 16,
    paddingTop: 6,
    gap: 10,
  },
  stateCard: {
    padding: 26,
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
  },
  stateText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#005284',
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    gap: 12,
  },
  notifCardUnread: {
    borderLeftWidth: 4,
    borderLeftColor: '#005284',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBody: {
    flex: 1,
    gap: 4,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: '#1e293b',
  },
  notifTitleUnread: {
    fontWeight: '800',
    color: '#0f172a',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#005284',
    marginTop: 5,
  },
  notifDesc: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  notifFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  notifTime: {
    fontSize: 11.5,
    color: '#64748b',
  },
  unreadBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#005284',
  },
});
