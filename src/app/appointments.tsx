import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/auth-context';
import { AuthScreen } from '@/components/auth/AuthScreen';

interface DoctorOption {
  id: string;
  name: string;
  title: string;
  specialty: string;
  rating: number;
  avatarBg: string;
}

const DOCTORS: DoctorOption[] = [
  {
    id: 'doc-1',
    name: 'TS. BS. Lê Minh Trí',
    title: 'Trưởng khoa Tim mạch can thiệp',
    specialty: 'Bệnh mạch vành & Can thiệp mạch',
    rating: 4.9,
    avatarBg: '#dbeafe',
  },
  {
    id: 'doc-2',
    name: 'BSCKII. Vũ Hoàng Yến',
    title: 'Phó khoa Nhịp học tim',
    specialty: 'Rối loạn nhịp & Đặt máy tạo nhịp',
    rating: 5.0,
    avatarBg: '#fce7f3',
  },
  {
    id: 'doc-3',
    name: 'ThS. BS. Nguyễn Hoài Nam',
    title: 'Chuyên gia Siêu âm tim Doppler',
    specialty: 'Bệnh van tim & Tăng huyết áp',
    rating: 4.8,
    avatarBg: '#e0e7ff',
  },
];

const TIME_SLOTS = [
  '08:00 - 08:30',
  '09:00 - 09:30',
  '10:00 - 10:30',
  '14:00 - 14:30',
  '15:00 - 15:30',
  '16:00 - 16:30',
];

const SERVICES = [
  { id: 'srv-1', name: 'Khám Tim Mạch Tổng Quát', price: '350.000đ', icon: 'heart-outline' },
  { id: 'srv-2', name: 'Đo Điện Tâm Đồ ECG & AI', price: '250.000đ', icon: 'pulse-outline' },
  { id: 'srv-3', name: 'Siêu Âm Doppler Tim Màu', price: '500.000đ', icon: 'analytics-outline' },
  { id: 'srv-4', name: 'Khám Tái Khám Tăng Huyết Áp', price: '300.000đ', icon: 'fitness-outline' },
];

export default function AppointmentsScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState<'my-appointments' | 'new-booking'>('my-appointments');
  const [selectedDoctor, setSelectedDoctor] = useState(DOCTORS[0].id);
  const [selectedSlot, setSelectedSlot] = useState(TIME_SLOTS[0]);
  const [selectedService, setSelectedService] = useState(SERVICES[0].id);

  if (!isAuthenticated) {
    return <AuthScreen onSuccess={() => {}} />;
  }

  const handleBookingConfirm = () => {
    const doc = DOCTORS.find((d) => d.id === selectedDoctor);
    const srv = SERVICES.find((s) => s.id === selectedService);
    Alert.alert(
      'Đặt lịch thành công! 🎉',
      `Bác sĩ: ${doc?.name}\nDịch vụ: ${srv?.name}\nKhung giờ: ${selectedSlot}\n\nNhân viên y tế sẽ liên hệ với bạn trong vòng 15 phút để xác nhận.`,
      [{ text: 'Xem lịch khám', onPress: () => setActiveTab('my-appointments') }]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Header */}
      <View style={styles.headerBar}>
        <View>
          <Text style={styles.headerSub}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
          <Text style={styles.headerTitle}>Lịch Hẹn Khám Bệnh</Text>
        </View>
        <TouchableOpacity
          style={styles.headerActionBtn}
          onPress={() => Alert.alert('Hỗ trợ', 'Hotline tổng đài đặt hẹn 24/7: 1900 1999 (Miễn cước)')}
        >
          <Ionicons name="call" size={18} color="#0052cc" />
        </TouchableOpacity>
      </View>

      {/* Segmented Tab */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'my-appointments' && styles.tabItemActive]}
          onPress={() => setActiveTab('my-appointments')}
        >
          <Ionicons
            name="calendar"
            size={16}
            color={activeTab === 'my-appointments' ? '#0052cc' : '#64748b'}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.tabText, activeTab === 'my-appointments' && styles.tabTextActive]}>
            Lịch Của Tôi (1)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'new-booking' && styles.tabItemActive]}
          onPress={() => setActiveTab('new-booking')}
        >
          <Ionicons
            name="add-circle"
            size={16}
            color={activeTab === 'new-booking' ? '#0052cc' : '#64748b'}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.tabText, activeTab === 'new-booking' && styles.tabTextActive]}>
            Đặt Hẹn Mới
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'my-appointments' ? (
          /* TAB 1: DANH SÁCH LỊCH KHÁM CỦA TÔI */
          <View style={styles.tabContent}>
            {/* Upcoming Appointment Card */}
            <View style={styles.ticketCard}>
              <View style={styles.ticketBadgeRow}>
                <View style={styles.confirmedBadge}>
                  <View style={styles.greenPulse} />
                  <Text style={styles.confirmedText}>ĐÃ XÁC NHẬN</Text>
                </View>
                <Text style={styles.ticketId}>Mã số: #TM-24089</Text>
              </View>

              <View style={styles.ticketMain}>
                <View style={styles.doctorAvatarBox}>
                  <Ionicons name="medkit" size={24} color="#0052cc" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ticketDoctorName}>TS. BS. Lê Minh Trí</Text>
                  <Text style={styles.ticketSpecialty}>Khoa Tim Mạch Can Thiệp</Text>
                  <Text style={styles.ticketClinic}>Phòng khám 302 • Tầng 3 • Tòa nhà A</Text>
                </View>
              </View>

              <View style={styles.ticketDivider} />

              <View style={styles.ticketDetailRow}>
                <View style={styles.detailItem}>
                  <Ionicons name="calendar-outline" size={15} color="#64748b" />
                  <Text style={styles.detailLabel}>Ngày khám:</Text>
                  <Text style={styles.detailVal}>Thứ 6, 24/10/2026</Text>
                </View>
                <View style={styles.detailItem}>
                  <Ionicons name="time-outline" size={15} color="#64748b" />
                  <Text style={styles.detailLabel}>Khung giờ:</Text>
                  <Text style={styles.detailVal}>09:00 - 09:30</Text>
                </View>
              </View>

              <View style={styles.ticketActionRow}>
                <TouchableOpacity
                  style={styles.directionBtn}
                  onPress={() => Alert.alert('Chỉ đường', 'Địa chỉ: 4AM Clinic - 268 Lý Thường Kiệt, Q.10, TP.HCM')}
                >
                  <Ionicons name="navigate-outline" size={16} color="#0052cc" />
                  <Text style={styles.directionBtnText}>Chỉ đường</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() =>
                    Alert.alert('Xác nhận', 'Bạn có chắc chắn muốn dời hoặc hủy lịch khám này?', [
                      { text: 'Đóng', style: 'cancel' },
                      { text: 'Hủy lịch', style: 'destructive' },
                    ])
                  }
                >
                  <Text style={styles.cancelBtnText}>Dời / Hủy</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Quick Action: Book more */}
            <TouchableOpacity
              style={styles.quickBookBanner}
              onPress={() => setActiveTab('new-booking')}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.quickBookTitle}>Cần đặt thêm lịch khám mới?</Text>
                <Text style={styles.quickBookSub}>Đặt hẹn chuyên khoa chỉ với 3 bước đơn giản</Text>
              </View>
              <View style={styles.quickBookArrow}>
                <Ionicons name="arrow-forward" size={18} color="#ffffff" />
              </View>
            </TouchableOpacity>

            {/* Preparation notice */}
            <View style={styles.guideCard}>
              <View style={styles.guideHeader}>
                <Ionicons name="information-circle" size={18} color="#0284c7" />
                <Text style={styles.guideTitle}>Lưu ý trước khi đi khám tim mạch</Text>
              </View>
              <Text style={styles.guideItem}>• Vui lòng nhịn ăn sáng ít nhất 6 tiếng nếu có chỉ định xét nghiệm đường huyết hoặc mỡ máu.</Text>
              <Text style={styles.guideItem}>• Mang theo đơn thuốc đang sử dụng tại nhà để bác sĩ đối chiếu tương tác thuốc.</Text>
              <Text style={styles.guideItem}>• Có mặt trước giờ hẹn 15 phút tại Quầy tiếp đón Tầng 1 để đo huyết áp ban đầu.</Text>
            </View>
          </View>
        ) : (
          /* TAB 2: ĐẶT LỊCH HẸN MỚI */
          <View style={styles.tabContent}>
            {/* Step 1: Chọn dịch vụ */}
            <Text style={styles.sectionHeading}>1. Chọn dịch vụ khám tim mạch</Text>
            <View style={styles.serviceList}>
              {SERVICES.map((srv) => {
                const isSelected = selectedService === srv.id;
                return (
                  <TouchableOpacity
                    key={srv.id}
                    style={[styles.serviceCard, isSelected && styles.serviceCardSelected]}
                    onPress={() => setSelectedService(srv.id)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.serviceIconWrap, isSelected && styles.serviceIconWrapActive]}>
                      <Ionicons
                        name={srv.icon as any}
                        size={20}
                        color={isSelected ? '#0052cc' : '#64748b'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.serviceTitle, isSelected && styles.serviceTitleActive]}>
                        {srv.name}
                      </Text>
                      <Text style={styles.servicePrice}>{srv.price}</Text>
                    </View>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={20} color="#0052cc" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Step 2: Chọn bác sĩ */}
            <Text style={styles.sectionHeading}>2. Chọn bác sĩ chuyên khoa</Text>
            <View style={styles.doctorList}>
              {DOCTORS.map((doc) => {
                const isSelected = selectedDoctor === doc.id;
                return (
                  <TouchableOpacity
                    key={doc.id}
                    style={[styles.doctorCard, isSelected && styles.doctorCardSelected]}
                    onPress={() => setSelectedDoctor(doc.id)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.docAvatar, { backgroundColor: doc.avatarBg }]}>
                      <Ionicons name="person" size={22} color="#0052cc" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text style={[styles.docName, isSelected && styles.docNameActive]}>{doc.name}</Text>
                        <View style={styles.docRating}>
                          <Ionicons name="star" size={13} color="#f59e0b" />
                          <Text style={styles.docRatingText}>{doc.rating}</Text>
                        </View>
                      </View>
                      <Text style={styles.docTitle}>{doc.title}</Text>
                      <Text style={styles.docSpecialty}>{doc.specialty}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Step 3: Chọn khung giờ */}
            <Text style={styles.sectionHeading}>3. Chọn khung giờ khám (Hôm nay & Ngày mai)</Text>
            <View style={styles.slotGrid}>
              {TIME_SLOTS.map((slot) => {
                const isSelected = selectedSlot === slot;
                return (
                  <TouchableOpacity
                    key={slot}
                    style={[styles.slotItem, isSelected && styles.slotItemActive]}
                    onPress={() => setSelectedSlot(slot)}
                  >
                    <Text style={[styles.slotText, isSelected && styles.slotTextActive]}>{slot}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Submit Button */}
            <TouchableOpacity style={styles.confirmBtn} onPress={handleBookingConfirm} activeOpacity={0.85}>
              <Ionicons name="shield-checkmark" size={18} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.confirmBtnText}>XÁC NHẬN ĐẶT HẸN KHÁM</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerSub: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0052cc',
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 10,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  tabItemActive: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  tabTextActive: {
    color: '#0052cc',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  tabContent: {
    gap: 16,
  },
  ticketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  ticketBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  confirmedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  greenPulse: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16a34a',
    marginRight: 6,
  },
  confirmedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803d',
  },
  ticketId: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  ticketMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  doctorAvatarBox: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketDoctorName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  ticketSpecialty: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0052cc',
    marginTop: 2,
  },
  ticketClinic: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  ticketDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 14,
  },
  ticketDetailRow: {
    gap: 8,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailLabel: {
    fontSize: 12.5,
    color: '#64748b',
  },
  detailVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  ticketActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  directionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  directionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0052cc',
  },
  cancelBtn: {
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  quickBookBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0052cc',
    borderRadius: 18,
    padding: 16,
  },
  quickBookTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  quickBookSub: {
    fontSize: 12,
    color: '#bfdbfe',
    marginTop: 2,
  },
  quickBookArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideCard: {
    backgroundColor: '#f0f9ff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e0f2fe',
    gap: 6,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  guideTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0369a1',
  },
  guideItem: {
    fontSize: 12,
    color: '#0c4a6e',
    lineHeight: 18,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 6,
  },
  serviceList: {
    gap: 8,
  },
  serviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12,
  },
  serviceCardSelected: {
    borderColor: '#0052cc',
    backgroundColor: '#f8faff',
  },
  serviceIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceIconWrapActive: {
    backgroundColor: '#dbeafe',
  },
  serviceTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  serviceTitleActive: {
    color: '#0052cc',
  },
  servicePrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
    marginTop: 2,
  },
  doctorList: {
    gap: 8,
  },
  doctorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12,
  },
  doctorCardSelected: {
    borderColor: '#0052cc',
    backgroundColor: '#f8faff',
  },
  docAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  docNameActive: {
    color: '#0052cc',
  },
  docTitle: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 1,
  },
  docSpecialty: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0284c7',
    marginTop: 1,
  },
  docRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  docRatingText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#b45309',
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotItem: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  slotItemActive: {
    backgroundColor: '#0052cc',
    borderColor: '#0052cc',
  },
  slotText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  slotTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  confirmBtn: {
    flexDirection: 'row',
    backgroundColor: '#0052cc',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  confirmBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
});
