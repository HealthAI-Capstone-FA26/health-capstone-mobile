import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Modal,
  Alert,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { AuthScreen } from '@/components/auth/AuthScreen';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function HomeScreen() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();

  // State for modals & alerts
  const [showQrModal, setShowQrModal] = useState(false);
  const [selectedService, setSelectedService] = useState<string | null>(null);

  // Khi chưa đăng nhập: Hiển thị ngay màn hình Chào mừng Onboarding / Auth với 2 nút Đăng nhập & Đăng ký
  if (!isAuthenticated) {
    return <AuthScreen onSuccess={() => {}} />;
  }

  const handleLogoutConfirm = () => {
    Alert.alert(
      'Đăng xuất',
      'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: () => logout(),
        },
      ]
    );
  };

  const handleServicePress = (serviceName: string) => {
    setSelectedService(serviceName);
    const lower = serviceName.toLowerCase();
    if (lower.includes('đặt lịch') || lower.includes('bác sĩ') || lower.includes('khám')) {
      router.push('/appointments' as any);
      return;
    }
    if (lower.includes('điện tim') || lower.includes('hồ sơ') || lower.includes('xét nghiệm') || lower.includes('đơn thuốc') || lower.includes('kết quả')) {
      router.push('/results' as any);
      return;
    }
    Alert.alert(
      serviceName,
      `Bạn đang mở tính năng "${serviceName}". Hệ thống đang liên kết dữ liệu với Hồ sơ Bệnh án điện tử của bạn.`,
      [{ text: 'Đồng ý' }]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* =========================================================================
            1. TOP BAR / PATIENT PROFILE HEADER
           ========================================================================= */}
        <View style={styles.headerContainer}>
          <View style={styles.patientProfileRow}>
            {/* Avatar with online badge */}
            <View style={styles.avatarWrapper}>
              <View style={styles.avatarCircle}>
                <Ionicons name="person" size={24} color="#0052cc" />
              </View>
              <View style={styles.onlineBadge} />
            </View>

            {/* Greeting & Patient Details */}
            <View style={styles.greetingCol}>
              <View style={styles.hospitalTagRow}>
                <Text style={styles.hospitalTagName}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
              </View>
              <Text style={styles.patientGreetingText}>
                Xin chào, {user?.fullName || user?.email?.split('@')[0] || 'Bệnh nhân'} 👋
              </Text>
              <Text style={styles.patientSubDetail}>
                Hồ sơ BN: <Text style={styles.boldDetail}>#4AM-8892</Text> • Nhóm máu: <Text style={styles.boldDetail}>O+</Text>
              </Text>
            </View>

            {/* Header Action Buttons: QR Code & Logout */}
            <View style={styles.headerActionRow}>
              <TouchableOpacity
                style={styles.headerIconButton}
                onPress={() => setShowQrModal(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="qr-code-outline" size={20} color="#0f172a" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.headerIconButton}
                onPress={handleLogoutConfirm}
                activeOpacity={0.8}
              >
                <Ionicons name="log-out-outline" size={20} color="#e11d48" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* =========================================================================
            2. VITAL SIGNS & CARDIOLOGY METRICS (CHỈ SỐ SINH HIỆU TIM MẠCH)
           ========================================================================= */}
        <View style={styles.vitalsSection}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleRow}>
              <Ionicons name="pulse" size={18} color="#e11d48" />
              <Text style={styles.sectionTitle}>Chỉ Số Sinh Hiệu Hôm Nay</Text>
            </View>
            <Text style={styles.lastUpdatedText}>Cập nhật 08:30 sáng</Text>
          </View>

          <View style={styles.vitalsGrid}>
            {/* Metric 1: Heart Rate */}
            <View style={[styles.vitalCard, { borderColor: '#fecdd3' }]}>
              <View style={styles.vitalHeaderRow}>
                <View style={[styles.vitalIconBadge, { backgroundColor: '#ffe4e6' }]}>
                  <Ionicons name="heart" size={16} color="#e11d48" />
                </View>
                <View style={styles.statusPillGreen}>
                  <Text style={styles.statusPillGreenText}>Bình thường</Text>
                </View>
              </View>
              <Text style={styles.vitalValueText}>
                74 <Text style={styles.vitalUnitText}>BPM</Text>
              </Text>
              <Text style={styles.vitalLabelText}>Nhịp tim khi nghỉ</Text>
            </View>

            {/* Metric 2: Blood Pressure */}
            <View style={[styles.vitalCard, { borderColor: '#bfdbfe' }]}>
              <View style={styles.vitalHeaderRow}>
                <View style={[styles.vitalIconBadge, { backgroundColor: '#eff6ff' }]}>
                  <Ionicons name="fitness" size={16} color="#2563eb" />
                </View>
                <View style={styles.statusPillGreen}>
                  <Text style={styles.statusPillGreenText}>Tối ưu</Text>
                </View>
              </View>
              <Text style={styles.vitalValueText}>
                118/76 <Text style={styles.vitalUnitText}>mmHg</Text>
              </Text>
              <Text style={styles.vitalLabelText}>Huyết áp động mạch</Text>
            </View>

            {/* Metric 3: SpO2 */}
            <View style={[styles.vitalCard, { borderColor: '#bbf7d0' }]}>
              <View style={styles.vitalHeaderRow}>
                <View style={[styles.vitalIconBadge, { backgroundColor: '#f0fdf4' }]}>
                  <Ionicons name="water" size={16} color="#16a34a" />
                </View>
                <View style={styles.statusPillGreen}>
                  <Text style={styles.statusPillGreenText}>Tốt</Text>
                </View>
              </View>
              <Text style={styles.vitalValueText}>
                99 <Text style={styles.vitalUnitText}>%</Text>
              </Text>
              <Text style={styles.vitalLabelText}>Độ bão hòa Oxy</Text>
            </View>
          </View>
        </View>

        {/* =========================================================================
            3. UPCOMING APPOINTMENT HERO CARD (LỊCH KHÁM SẮP TỚI)
           ========================================================================= */}
        <View style={styles.heroAppointmentCard}>
          <View style={styles.appointmentTagRow}>
            <View style={styles.statusBadgeLive}>
              <View style={styles.livePulseDot} />
              <Text style={styles.statusBadgeLiveText}>LỊCH HẸN KHÁM SẮP TỚI</Text>
            </View>
            <Text style={styles.appointmentDateBadge}>Thứ Hai, 14/10/2026</Text>
          </View>

          <View style={styles.doctorInfoRow}>
            <View style={styles.doctorAvatarBox}>
              <Image
                source={require('@/assets/images/onboarding_doctor.png')}
                style={styles.doctorImage}
                resizeMode="cover"
              />
            </View>
            <View style={styles.doctorDetailsCol}>
              <Text style={styles.doctorName}>TS. BS. Nguyễn Văn Hùng</Text>
              <Text style={styles.doctorSpecialty}>Trưởng khoa Tim Mạch Can Thiệp</Text>
              <View style={styles.appointmentTimeLocation}>
                <Ionicons name="time-outline" size={14} color="#bfdbfe" />
                <Text style={styles.appointmentMetaText}>09:30 AM - 10:15 AM</Text>
              </View>
              <View style={styles.appointmentTimeLocation}>
                <Ionicons name="location-outline" size={14} color="#bfdbfe" />
                <Text style={styles.appointmentMetaText}>Phòng 302, Tòa A - Khoa Tim Mạch</Text>
              </View>
            </View>
          </View>

          <View style={styles.appointmentActionRow}>
            <TouchableOpacity
              style={styles.appointmentPrimaryBtn}
              onPress={() => handleServicePress('Chi tiết lịch khám')}
              activeOpacity={0.85}
            >
              <Text style={styles.appointmentPrimaryBtnText}>Xem Phiếu Khám</Text>
              <Ionicons name="arrow-forward" size={14} color="#0052cc" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.appointmentSecondaryBtn}
              onPress={() => handleServicePress('Chỉ đường đến phòng khám')}
              activeOpacity={0.85}
            >
              <Ionicons name="navigate-outline" size={14} color="#ffffff" style={{ marginRight: 4 }} />
              <Text style={styles.appointmentSecondaryBtnText}>Chỉ Đường</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* =========================================================================
            4. AI CARDIOLOGY TRIAGE ASSISTANT (TRỢ LÝ AI TIM MẠCH)
           ========================================================================= */}
        <TouchableOpacity
          style={styles.aiTriageCard}
          onPress={() => handleServicePress('Trợ lý AI Tim Mạch')}
          activeOpacity={0.9}
        >
          <View style={styles.aiIconBadge}>
            <Ionicons name="sparkles" size={22} color="#0052cc" />
          </View>
          <View style={styles.aiTextCol}>
            <View style={styles.aiTitleRow}>
              <Text style={styles.aiTitle}>Trợ Lý AI Tim Mạch 4AM</Text>
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>MỚI</Text>
              </View>
            </View>
            <Text style={styles.aiDescription}>
              Phân tích sơ bộ sóng điện tâm đồ (ECG) hoặc kiểm tra các dấu hiệu hồi hộp, đau thắt ngực 24/7.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#0284c7" />
        </TouchableOpacity>

        {/* =========================================================================
            5. MEDICAL SERVICES GRID (6 DỊCH VỤ Y TẾ THÔNG MINH)
           ========================================================================= */}
        <View style={styles.servicesSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Dịch Vụ Y Tế Thông Minh</Text>
            <Text style={styles.viewAllText}>Tất cả</Text>
          </View>

          <View style={styles.servicesGrid}>
            {/* Service 1: Đặt lịch khám */}
            <TouchableOpacity
              style={styles.serviceGridItem}
              onPress={() => handleServicePress('Đặt Lịch Khám Tim Mạch')}
              activeOpacity={0.8}
            >
              <View style={[styles.serviceIconCircle, { backgroundColor: '#eff6ff' }]}>
                <Ionicons name="calendar" size={24} color="#2563eb" />
              </View>
              <Text style={styles.serviceItemTitle}>Đặt Lịch Khám</Text>
              <Text style={styles.serviceItemSubtitle}>Chọn bác sĩ &amp; giờ hẹn</Text>
            </TouchableOpacity>

            {/* Service 2: Đo ECG & AI */}
            <TouchableOpacity
              style={styles.serviceGridItem}
              onPress={() => handleServicePress('Phân Tích Sóng Điện Tim ECG')}
              activeOpacity={0.8}
            >
              <View style={[styles.serviceIconCircle, { backgroundColor: '#ffe4e6' }]}>
                <Ionicons name="pulse" size={24} color="#e11d48" />
              </View>
              <Text style={styles.serviceItemTitle}>Sóng Điện Tim</Text>
              <Text style={styles.serviceItemSubtitle}>AI phát hiện loạn nhịp</Text>
            </TouchableOpacity>

            {/* Service 3: Hồ sơ bệnh án */}
            <TouchableOpacity
              style={styles.serviceGridItem}
              onPress={() => handleServicePress('Hồ Sơ Bệnh Án Điện Tử')}
              activeOpacity={0.8}
            >
              <View style={[styles.serviceIconCircle, { backgroundColor: '#faf5ff' }]}>
                <Ionicons name="document-text" size={24} color="#9333ea" />
              </View>
              <Text style={styles.serviceItemTitle}>Hồ Sơ Bệnh Án</Text>
              <Text style={styles.serviceItemSubtitle}>Lịch sử khám &amp; điều trị</Text>
            </TouchableOpacity>

            {/* Service 4: Xét nghiệm */}
            <TouchableOpacity
              style={styles.serviceGridItem}
              onPress={() => handleServicePress('Kết Quả Xét Nghiệm')}
              activeOpacity={0.8}
            >
              <View style={[styles.serviceIconCircle, { backgroundColor: '#fff7ed' }]}>
                <Ionicons name="flask" size={24} color="#ea580c" />
              </View>
              <Text style={styles.serviceItemTitle}>Xét Nghiệm</Text>
              <Text style={styles.serviceItemSubtitle}>Sinh hóa &amp; siêu âm tim</Text>
            </TouchableOpacity>

            {/* Service 5: Đơn thuốc */}
            <TouchableOpacity
              style={styles.serviceGridItem}
              onPress={() => handleServicePress('Đơn Thuốc Điện Tử')}
              activeOpacity={0.8}
            >
              <View style={[styles.serviceIconCircle, { backgroundColor: '#f0fdf4' }]}>
                <Ionicons name="medkit" size={24} color="#16a34a" />
              </View>
              <Text style={styles.serviceItemTitle}>Đơn Thuốc</Text>
              <Text style={styles.serviceItemSubtitle}>Lịch uống &amp; tái khám</Text>
            </TouchableOpacity>

            {/* Service 6: Tư vấn bác sĩ online */}
            <TouchableOpacity
              style={styles.serviceGridItem}
              onPress={() => handleServicePress('Tư Vấn Bác Sĩ Trực Tuyến')}
              activeOpacity={0.8}
            >
              <View style={[styles.serviceIconCircle, { backgroundColor: '#ecfeff' }]}>
                <Ionicons name="chatbubbles" size={24} color="#0891b2" />
              </View>
              <Text style={styles.serviceItemTitle}>Tư Vấn Online</Text>
              <Text style={styles.serviceItemSubtitle}>Bác sĩ tim mạch 24/7</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* =========================================================================
            6. TOP CARDIOLOGISTS (BÁC SĨ CHUYÊN KHOA TIM MẠCH ĐẦU NGÀNH)
           ========================================================================= */}
        <View style={styles.doctorsSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Chuyên Gia Tim Mạch Đầu Ngành</Text>
            <TouchableOpacity onPress={() => handleServicePress('Danh sách Bác sĩ')}>
              <Text style={styles.viewAllText}>Xem thêm</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.doctorsScrollContainer}
          >
            {/* Doctor 1 */}
            <View style={styles.doctorCardItem}>
              <View style={styles.doctorCardAvatarBox}>
                <Image
                  source={require('@/assets/images/onboarding_cardio.png')}
                  style={styles.doctorCardImage}
                  resizeMode="cover"
                />
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={11} color="#f59e0b" />
                  <Text style={styles.ratingText}>4.9</Text>
                </View>
              </View>
              <Text style={styles.doctorCardName}>BS. CKII Lê Minh Trí</Text>
              <Text style={styles.doctorCardSub}>Tim Mạch Can Thiệp</Text>
              <Text style={styles.doctorCardExp}>18 năm kinh nghiệm</Text>
              <TouchableOpacity
                style={styles.bookDoctorBtn}
                onPress={() => handleServicePress('Đặt lịch BS. Lê Minh Trí')}
              >
                <Text style={styles.bookDoctorBtnText}>Đặt Hẹn</Text>
              </TouchableOpacity>
            </View>

            {/* Doctor 2 */}
            <View style={styles.doctorCardItem}>
              <View style={styles.doctorCardAvatarBox}>
                <Image
                  source={require('@/assets/images/onboarding_consult.png')}
                  style={styles.doctorCardImage}
                  resizeMode="cover"
                />
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={11} color="#f59e0b" />
                  <Text style={styles.ratingText}>4.8</Text>
                </View>
              </View>
              <Text style={styles.doctorCardName}>TS. BS. Vũ Hoàng Yến</Text>
              <Text style={styles.doctorCardSub}>Điện Sinh Lý &amp; Loạn Nhịp</Text>
              <Text style={styles.doctorCardExp}>15 năm kinh nghiệm</Text>
              <TouchableOpacity
                style={styles.bookDoctorBtn}
                onPress={() => handleServicePress('Đặt lịch TS. Vũ Hoàng Yến')}
              >
                <Text style={styles.bookDoctorBtnText}>Đặt Hẹn</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>

        {/* Emergency Hotline Footer Banner */}
        <View style={styles.emergencyBanner}>
          <Ionicons name="call" size={18} color="#e11d48" style={{ marginRight: 8 }} />
          <Text style={styles.emergencyText}>
            Cấp Cứu Tim Mạch 24/7: <Text style={styles.boldEmergency}>1800 6858</Text> (Miễn phí cước)
          </Text>
        </View>
      </ScrollView>

      {/* =========================================================================
          7. MODAL: DIGITAL PATIENT CARD (THẺ Y TẾ ĐIỆN TỬ QR CODE)
         ========================================================================= */}
      <Modal
        visible={showQrModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowQrModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContentCard}>
            {/* Modal Header */}
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalLogoRow}>
                <Image
                  source={require('@/assets/images/logo.png')}
                  style={styles.modalLogo}
                  resizeMode="contain"
                />
                <View>
                  <Text style={styles.modalHospitalTitle}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
                  <Text style={styles.modalHospitalSub}>THẺ KHÁM BỆNH ĐIỆN TỬ</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.closeModalBtn}
                onPress={() => setShowQrModal(false)}
              >
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            {/* QR Code Container */}
            <View style={styles.qrCodeBox}>
              <Ionicons name="qr-code" size={160} color="#0b3c8f" />
              <Text style={styles.qrPatientId}>MÃ BN: 4AM-8892-2026</Text>
              <Text style={styles.qrHintText}>Quét mã tại quầy Tiếp đón hoặc Cửa tiếp nhận tự động</Text>
            </View>

            {/* Patient Info Table */}
            <View style={styles.patientInfoTable}>
              <View style={styles.patientInfoRow}>
                <Text style={styles.infoKey}>Họ và tên:</Text>
                <Text style={styles.infoVal}>{user?.fullName || 'Bệnh nhân 4AM'}</Text>
              </View>
              <View style={styles.patientInfoRow}>
                <Text style={styles.infoKey}>Email:</Text>
                <Text style={styles.infoVal}>{user?.email}</Text>
              </View>
              <View style={styles.patientInfoRow}>
                <Text style={styles.infoKey}>Khoa điều trị:</Text>
                <Text style={styles.infoVal}>Tim Mạch Can Thiệp</Text>
              </View>
              <View style={styles.patientInfoRow}>
                <Text style={styles.infoKey}>Tình trạng BHYT:</Text>
                <Text style={[styles.infoVal, { color: '#059669', fontWeight: '800' }]}>Đã liên kết (80%)</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.modalCloseActionButton}
              onPress={() => setShowQrModal(false)}
            >
              <Text style={styles.modalCloseActionText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// =========================================================================
// STYLES
// =========================================================================
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: 16,
  },

  // 1. Header Styles
  headerContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  patientProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  onlineBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#10b981',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  greetingCol: {
    flex: 1,
  },
  hospitalTagRow: {
    marginBottom: 2,
  },
  hospitalTagName: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0052cc',
    letterSpacing: 0.5,
  },
  patientGreetingText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0f172a',
  },
  patientSubDetail: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  boldDetail: {
    fontWeight: '700',
    color: '#1e293b',
  },
  headerActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // 2. Vitals Section
  vitalsSection: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  lastUpdatedText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  vitalsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  vitalCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  vitalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  vitalIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusPillGreen: {
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusPillGreenText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#16a34a',
  },
  vitalValueText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  vitalUnitText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748b',
  },
  vitalLabelText: {
    fontSize: 10.5,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 2,
  },

  // 3. Upcoming Appointment Hero Card
  heroAppointmentCard: {
    backgroundColor: '#0b3c8f',
    borderRadius: 24,
    padding: 18,
    gap: 14,
    shadowColor: '#0b3c8f',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  appointmentTagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusBadgeLive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38bdf8',
  },
  statusBadgeLiveText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  appointmentDateBadge: {
    color: '#93c5fd',
    fontSize: 11.5,
    fontWeight: '700',
  },
  doctorInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  doctorAvatarBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#38bdf8',
  },
  doctorImage: {
    width: '100%',
    height: '100%',
  },
  doctorDetailsCol: {
    flex: 1,
    gap: 2,
  },
  doctorName: {
    fontSize: 15,
    fontWeight: '900',
    color: '#ffffff',
  },
  doctorSpecialty: {
    fontSize: 12,
    color: '#93c5fd',
    fontWeight: '600',
    marginBottom: 4,
  },
  appointmentTimeLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  appointmentMetaText: {
    fontSize: 11,
    color: '#e2e8f0',
    fontWeight: '500',
  },
  appointmentActionRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  appointmentPrimaryBtn: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    height: 38,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  appointmentPrimaryBtnText: {
    color: '#0052cc',
    fontSize: 12,
    fontWeight: '800',
  },
  appointmentSecondaryBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 12,
    height: 38,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  appointmentSecondaryBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },

  // 4. AI Cardiology Triage Card
  aiTriageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1.5,
    borderColor: '#93c5fd',
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  aiIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  aiTextCol: {
    flex: 1,
    gap: 2,
  },
  aiTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aiTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  newBadge: {
    backgroundColor: '#0052cc',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  newBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  aiDescription: {
    fontSize: 11,
    color: '#475569',
    lineHeight: 16,
  },

  // 5. Services Grid
  servicesSection: {
    gap: 12,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0052cc',
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  serviceGridItem: {
    width: (SCREEN_WIDTH - 32 - 20) / 3,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  serviceIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  serviceItemTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  serviceItemSubtitle: {
    fontSize: 9.5,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 2,
  },

  // 6. Top Doctors Section
  doctorsSection: {
    gap: 12,
  },
  doctorsScrollContainer: {
    gap: 12,
  },
  doctorCardItem: {
    width: 170,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  doctorCardAvatarBox: {
    width: 68,
    height: 68,
    borderRadius: 22,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
  },
  doctorCardImage: {
    width: '100%',
    height: '100%',
  },
  ratingBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 1,
    gap: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  ratingText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  doctorCardName: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  doctorCardSub: {
    fontSize: 10.5,
    color: '#0284c7',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 2,
  },
  doctorCardExp: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
    marginBottom: 10,
  },
  bookDoctorBtn: {
    width: '100%',
    backgroundColor: '#0052cc',
    borderRadius: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  bookDoctorBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },

  // Emergency Footer Banner
  emergencyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 16,
    padding: 12,
    marginTop: 4,
  },
  emergencyText: {
    fontSize: 11.5,
    color: '#be123c',
  },
  boldEmergency: {
    fontWeight: '900',
    color: '#e11d48',
  },

  // 7. Modal Styles (Digital Medical Card)
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContentCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#ffffff',
    borderRadius: 28,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalLogo: {
    width: 34,
    height: 34,
  },
  modalHospitalTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#0052cc',
  },
  modalHospitalSub: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748b',
  },
  closeModalBtn: {
    padding: 4,
  },
  qrCodeBox: {
    alignItems: 'center',
    marginVertical: 14,
    padding: 14,
    backgroundColor: '#f8fafc',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    width: '100%',
  },
  qrPatientId: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0b3c8f',
    letterSpacing: 1.5,
    marginTop: 8,
  },
  qrHintText: {
    fontSize: 10,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },
  patientInfoTable: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    gap: 6,
    marginBottom: 16,
  },
  patientInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  infoKey: {
    fontSize: 11.5,
    color: '#64748b',
  },
  infoVal: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  modalCloseActionButton: {
    width: '100%',
    backgroundColor: '#0052cc',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCloseActionText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
