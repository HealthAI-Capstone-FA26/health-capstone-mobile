import React, { useState, useEffect, useCallback, memo } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Platform,
  StatusBar,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  notificationService,
  type NotificationItem,
} from '@/services/notification.service';
import { HospitalGlassCard } from '@/components/patient/HospitalGlassCard';

interface NotificationsModalProps {
  visible: boolean;
  onClose: () => void;
  onUnreadCountChange: (count: number) => void;
}

const formatTimeVi = (iso?: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} • ${hh}:${min}`;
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

export const NotificationsModal = memo(function NotificationsModal({
  visible,
  onClose,
  onUnreadCountChange,
}: NotificationsModalProps) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadNotifications = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      else setIsRefreshing(true);
      setErrorMsg(null);

      try {
        const res = await notificationService.list({ limit: 30 });
        const list = Array.isArray(res?.items) ? res.items : [];
        setItems(list);
        const unread = list.filter((n) => !n.readAt).length;
        onUnreadCountChange(unread);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Không thể tải danh sách thông báo.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [onUnreadCountChange]
  );

  useEffect(() => {
    if (visible) {
      loadNotifications(false);
    }
  }, [visible, loadNotifications]);

  const handleMarkRead = useCallback(
    async (item: NotificationItem) => {
      if (item.readAt) return;
      const nowIso = new Date().toISOString();
      setItems((prev) => {
        const next = prev.map((n) =>
          n.notificationId === item.notificationId ? { ...n, readAt: nowIso } : n
        );
        onUnreadCountChange(next.filter((n) => !n.readAt).length);
        return next;
      });
      try {
        await notificationService.markRead(item.notificationId);
      } catch {
        // Ignore silent read error
      }
    },
    [onUnreadCountChange]
  );

  const handleMarkAllRead = useCallback(async () => {
    if (isMarkingAll) return;
    setIsMarkingAll(true);
    try {
      await notificationService.markAllRead();
      const nowIso = new Date().toISOString();
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || nowIso })));
      onUnreadCountChange(0);
    } catch {
      // Ignore
    } finally {
      setIsMarkingAll(false);
    }
  }, [isMarkingAll, onUnreadCountChange]);

  const unreadCount = items.filter((n) => !n.readAt).length;

  return (
    <Modal
      visible={visible}
      presentationStyle="pageSheet"
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>Thông báo</Text>
            <Text style={styles.headerSubtitle}>
              {unreadCount > 0
                ? `${unreadCount} thông báo chưa đọc`
                : 'Cập nhật lịch hẹn & kết quả khám'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {unreadCount > 0 ? (
              <Pressable
                onPress={handleMarkAllRead}
                disabled={isMarkingAll}
                style={({ pressed }) => [
                  styles.markAllBtn,
                  pressed ? styles.pressed : null,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.markAllText}>Đọc tất cả</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.closeBtn, pressed ? styles.pressed : null]}
              accessibilityRole="button"
            >
              <Ionicons name="close" size={20} color="#1e293b" />
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.scrollBody}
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
              <Ionicons name="alert-circle-outline" size={32} color="#dc2626" />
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
          ) : items.length === 0 ? (
            <HospitalGlassCard style={styles.stateCard}>
              <Ionicons name="notifications-off-outline" size={36} color="#64748b" />
              <Text style={styles.emptyTitle}>Chưa có thông báo nào</Text>
              <Text style={styles.stateText}>
                Thông báo nhắc lịch khám và kết quả cận lâm sàng sẽ hiển thị tại đây.
              </Text>
            </HospitalGlassCard>
          ) : (
            items.map((item) => {
              const isUnread = !item.readAt;
              const icon = getNotifIcon(item.notificationType);
              const title = item.title || item.subject || 'Thông báo từ Phòng Khám 4AM';
              const body = item.content || item.body || item.message || '';

              return (
                <Pressable
                  key={item.notificationId}
                  onPress={() => handleMarkRead(item)}
                  style={({ pressed }) => [pressed ? styles.pressed : null]}
                  accessibilityRole="button"
                >
                  <HospitalGlassCard
                    style={[styles.notifCard, isUnread ? styles.notifCardUnread : null]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: icon.bg }]}>
                      <Ionicons name={icon.name} size={20} color={icon.color} />
                    </View>
                    <View style={styles.notifBody}>
                      <View style={styles.notifTopRow}>
                        <Text style={styles.notifTitle} numberOfLines={1}>
                          {title}
                        </Text>
                        {isUnread ? <View style={styles.unreadDot} /> : null}
                      </View>
                      {body ? (
                        <Text style={styles.notifDesc} numberOfLines={3}>
                          {body}
                        </Text>
                      ) : null}
                      <Text style={styles.notifTime}>
                        {formatTimeVi(item.sentAt || item.createdAt)}
                      </Text>
                    </View>
                  </HospitalGlassCard>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f1f5f9' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 14 : 18,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitleWrap: { flex: 1, paddingRight: 10 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  headerSubtitle: { fontSize: 12, color: '#64748b', marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
  },
  markAllText: { fontSize: 12, fontWeight: '700', color: '#005284' },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.78 },
  scrollBody: { padding: 16, gap: 10, paddingBottom: 40 },
  stateCard: { padding: 24, alignItems: 'center', gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  stateText: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 19 },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#005284',
  },
  retryBtnText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    gap: 12,
  },
  notifCardUnread: {
    borderWidth: 1.5,
    borderColor: 'rgba(0, 82, 204, 0.35)',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBody: { flex: 1, gap: 4 },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#0f172a' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#005284' },
  notifDesc: { fontSize: 13, color: '#334155', lineHeight: 18 },
  notifTime: { fontSize: 11, color: '#64748b', marginTop: 2 },
});
