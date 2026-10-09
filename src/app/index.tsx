import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { AuthScreen } from '@/components/auth/AuthScreen';

export default function HomeScreen() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();

  // Khi người dùng mới truy cập vào app (chưa đăng nhập), hiển thị màn hình Auth/Onboarding với 2 nút Đăng nhập & Đăng ký
  if (!isAuthenticated) {
    return <AuthScreen onSuccess={() => {}} />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header Card */}
        <View style={styles.headerCard}>
          <View style={styles.brandRow}>
            <View style={styles.logoBadge}>
              <Image
                source={require('@/assets/images/logo.png')}
                style={styles.headerLogoImage}
                resizeMode="contain"
              />
            </View>
            <View style={styles.brandTextCol}>
              <Text style={styles.brandTitle}>HEALTHCARE AI</Text>
              <Text style={styles.brandSubtitle}>Bệnh viện Đa khoa 4AM</Text>
            </View>
          </View>
          <View style={styles.liveIndicator}>
            <View style={styles.greenDot} />
            <Text style={styles.liveText}>Hệ Thống Trực Tuyến</Text>
          </View>
        </View>

        {/* User Status Card */}
        {isAuthenticated && user ? (
          <View style={styles.userCard}>
            <View style={styles.userAvatar}>
              <Ionicons name="person" size={26} color="#0b3c8f" />
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{user.fullName || user.email}</Text>
              <Text style={styles.userRole}>
                Vai trò: {user.actorRole === 'PATIENT' ? 'Bệnh nhân' : user.actorRole || 'Người dùng'}
              </Text>
              <Text style={styles.userEmail}>{user.email}</Text>
            </View>
            <TouchableOpacity style={styles.logoutButton} onPress={logout}>
              <Ionicons name="log-out-outline" size={20} color="#e11d48" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.guestCard}>
            <View style={styles.guestTextCol}>
              <Text style={styles.guestTitle}>Cổng Bệnh Nhân &amp; Khám Chữa Bệnh</Text>
              <Text style={styles.guestSubtitle}>
                Đăng nhập để xem hồ sơ y tế điện tử, kết quả xét nghiệm, lịch hẹn và nhận thông báo bác sĩ.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.loginCtaButton}
              onPress={() => router.push('/auth')}
              activeOpacity={0.85}
            >
              <Ionicons name="log-in-outline" size={18} color="#ffffff" style={styles.ctaIcon} />
              <Text style={styles.loginCtaText}>ĐĂNG NHẬP / ĐĂNG KÝ</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Quick Features Grid */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Dịch Vụ Nổi Bật</Text>
          <Text style={styles.sectionSubtitle}>Chuyên khoa Tim mạch &amp; Lâm sàng</Text>
        </View>

        <View style={styles.featuresGrid}>
          <TouchableOpacity
            style={styles.featureItem}
            onPress={() => (isAuthenticated ? null : router.push('/auth'))}
            activeOpacity={0.8}
          >
            <View style={[styles.featureIconBadge, { backgroundColor: '#eff6ff' }]}>
              <Ionicons name="calendar-outline" size={24} color="#2563eb" />
            </View>
            <Text style={styles.featureTitle}>Đặt Lịch Khám</Text>
            <Text style={styles.featureDesc}>Chọn bác sĩ &amp; khung giờ</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureItem}
            onPress={() => (isAuthenticated ? null : router.push('/auth'))}
            activeOpacity={0.8}
          >
            <View style={[styles.featureIconBadge, { backgroundColor: '#f0fdf4' }]}>
              <Ionicons name="heart-outline" size={24} color="#16a34a" />
            </View>
            <Text style={styles.featureTitle}>Đo Sóng Điện Tim</Text>
            <Text style={styles.featureDesc}>AI phân tích bất thường ECG</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureItem}
            onPress={() => (isAuthenticated ? null : router.push('/auth'))}
            activeOpacity={0.8}
          >
            <View style={[styles.featureIconBadge, { backgroundColor: '#faf5ff' }]}>
              <Ionicons name="document-text-outline" size={24} color="#9333ea" />
            </View>
            <Text style={styles.featureTitle}>Bệnh Án Điện Tử</Text>
            <Text style={styles.featureDesc}>Lịch sử khám &amp; đơn thuốc</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureItem}
            onPress={() => (isAuthenticated ? null : router.push('/auth'))}
            activeOpacity={0.8}
          >
            <View style={[styles.featureIconBadge, { backgroundColor: '#fff7ed' }]}>
              <Ionicons name="flask-outline" size={24} color="#ea580c" />
            </View>
            <Text style={styles.featureTitle}>Kết Quả Xét Nghiệm</Text>
            <Text style={styles.featureDesc}>Cảnh báo ngưỡng an toàn</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0a192f',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: 16,
  },
  headerCard: {
    backgroundColor: '#0f294d',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1e3a8a',
    gap: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
  },
  headerLogoImage: {
    width: 40,
    height: 40,
  },
  brandTextCol: {
    gap: 2,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.8,
  },
  brandSubtitle: {
    fontSize: 12,
    color: '#93c5fd',
    fontWeight: '600',
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22c55e',
  },
  liveText: {
    fontSize: 11,
    color: '#86efac',
    fontWeight: '700',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 16,
    gap: 12,
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  userRole: {
    fontSize: 11,
    color: '#0284c7',
    fontWeight: '700',
  },
  userEmail: {
    fontSize: 11,
    color: '#64748b',
  },
  logoutButton: {
    padding: 8,
  },
  guestCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 20,
    gap: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  guestTextCol: {
    gap: 4,
  },
  guestTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0f172a',
  },
  guestSubtitle: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
  },
  loginCtaButton: {
    backgroundColor: '#0b3c8f',
    borderRadius: 16,
    height: 46,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0b3c8f',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  ctaIcon: {
    marginRight: 6,
  },
  loginCtaText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  sectionHeader: {
    marginTop: 8,
    gap: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#94a3b8',
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  featureItem: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  featureIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  featureDesc: {
    fontSize: 11,
    color: '#64748b',
  },
});
