import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { AppBackground } from '@/components/app-background';
import { getAvatarUrl } from '@/services/api';
import { authService } from '@/services/auth.service';
import { patientService, type PatientResponse } from '@/services/patient.service';
import {
  appointmentService,
  type AppointmentItem,
} from '@/services/appointment.service';
import {
  doctorService,
  type DoctorResponse,
  getSpecializationLabel,
} from '@/services/doctor.service';

export default function HomeScreen() {
  const router = useRouter();
  const { user, isAuthenticated, setUser, logout } = useAuth();

  const [showQrModal, setShowQrModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  const [patient, setPatient] = useState<PatientResponse | null>(null);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [user?.avatarUrl]);

  const loadHomeData = useCallback(
    async (isRefresh = false) => {
      if (!isAuthenticated) return;
      if (isRefresh) setRefreshing(true);
      else setIsLoading(true);

      try {
        const [myPatient, myAppointments, doctorList, freshProfile] =
          await Promise.all([
            patientService.getMyPatient().catch(() => null),
            appointmentService.getMyAppointments().catch(() => []),
            doctorService.getDoctors().catch(() => []),
            authService.getProfile().catch(() => null),
          ]);

        if (freshProfile) {
          setUser({
            ...freshProfile,
            avatarUrl: freshProfile.avatarUrl || user?.avatarUrl,
            avatarPreviewUri: user?.avatarPreviewUri,
          });
        }

        setPatient(myPatient);
        setAppointments(Array.isArray(myAppointments) ? myAppointments : []);
        setDoctors(
          Array.isArray(doctorList) ? doctorList.filter((d) => d.isActive) : []
        );
      } catch (err) {
        console.warn('Lỗi tải dữ liệu trang chủ:', err);
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated, setUser, user?.avatarUrl]
  );

  useEffect(() => {
    if (isAuthenticated) {
      loadHomeData();
    }
  }, [isAuthenticated, loadHomeData]);

  // Lọc lịch hẹn sắp tới từ dữ liệu thật
  const upcomingAppointment = useMemo(() => {
    const activeStatuses = ['pending', 'confirmed', 'checked_in', 'in_progress'];
    const activeList = appointments.filter((a) =>
      activeStatuses.includes(a.status)
    );
    return activeList.length > 0 ? activeList[0] : null;
  }, [appointments]);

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

  const formatSlotTime = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      const hours = String(d.getUTCHours()).padStart(2, '0');
      const minutes = String(d.getUTCMinutes()).padStart(2, '0');
      return `${hours}:${minutes}`;
    } catch {
      return '';
    }
  };

  const formatSlotRange = (start?: string, end?: string) => {
    if (!start || !end) return '';
    return `${formatSlotTime(start)} - ${formatSlotTime(end)}`;
  };

  const formatDoctorDisplayName = (doc?: {
    fullName?: string;
    title?: string | null;
  }) => {
    if (!doc) return 'Bác sĩ Tim Mạch';
    const fullName = (doc.fullName || '').trim();
    if (/^(BS|TS|PGS|ThS|Bác sĩ)/i.test(fullName)) {
      return fullName;
    }
    if (doc.title && doc.title.trim()) {
      const cleanTitle = doc.title.trim().replace(/\.+$/, '');
      return `${cleanTitle} ${fullName}`;
    }
    return fullName || 'Bác sĩ Tim Mạch';
  };

  const formatGender = (gender?: string | null) => {
    if (!gender) return null;
    if (gender === 'male' || gender === 'Nam') return 'Nam';
    if (gender === 'female' || gender === 'Nữ') return 'Nữ';
    return gender;
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'ĐÃ XÁC NHẬN';
      case 'checked_in':
      case 'in_progress':
        return 'ĐANG KHÁM';
      case 'completed':
        return 'HOÀN THÀNH';
      case 'cancelled':
        return 'ĐÃ HỦY';
      default:
        return 'CHỜ XÁC NHẬN';
    }
  };

  const displayName =
    patient?.fullName ||
    user?.fullName ||
    user?.email?.split('@')[0] ||
    'Bệnh nhân';

  const remoteAvatarUri = user?.avatarUrl ? getAvatarUrl(user.avatarUrl) : '';
  const avatarUri =
    (!avatarLoadError && remoteAvatarUri) || user?.avatarPreviewUri || '';

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackground />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadHomeData(true)}
          />
        }
      >
        {/* =========================================================================
            1. TOP BAR / PATIENT PROFILE HEADER (DỮ LIỆU THẬT TỪ AUTH & PATIENT API)
           ========================================================================= */}
        <View style={styles.headerContainer}>
          <View style={styles.patientProfileRow}>
            <TouchableOpacity
              style={styles.avatarWrapper}
              onPress={() => router.push('/account' as any)}
              activeOpacity={0.85}
            >
              <View style={styles.avatarCircle}>
                {avatarUri ? (
                  <ExpoImage
                    source={{ uri: avatarUri }}
                    style={styles.avatarImage}
                    contentFit="cover"
                    transition={200}
                    onError={() => setAvatarLoadError(true)}
                  />
                ) : (
                  <Text style={styles.avatarInitialText}>
                    {displayName.charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
              <View style={styles.onlineBadge} />
            </TouchableOpacity>

            <View style={styles.greetingCol}>
              <View style={styles.hospitalTagRow}>
                <Text style={styles.hospitalTagName}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
              </View>
              <Text style={styles.patientGreetingText}>
                Xin chào, {displayName} 👋
              </Text>
              <Text style={styles.patientSubDetail}>
                {patient?.patientCode ? (
                  <>
                    Mã BN: <Text style={styles.boldDetail}>#{patient.patientCode}</Text>
                    {formatGender(patient.gender)
                      ? ` • ${formatGender(patient.gender)}`
                      : ''}
                  </>
                ) : (
                  user?.email || ''
                )}
              </Text>
            </View>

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

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#0052cc" />
            <Text style={styles.loadingText}>Đang đồng bộ dữ liệu...</Text>
          </View>
        ) : (
          <>
            {/* =========================================================================
                2. HỒ SƠ BỆNH NHÂN ĐÃ LIÊN KẾT (/patients/my)
               ========================================================================= */}
            {patient && (
              <View style={styles.patientSummaryCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionTitleRow}>
                    <Ionicons name="id-card-outline" size={18} color="#0052cc" />
                    <Text style={styles.sectionTitle}>Hồ Sơ Bệnh Nhân</Text>
                  </View>
                  <TouchableOpacity onPress={() => setShowQrModal(true)}>
                    <Text style={styles.viewAllText}>Xem thẻ QR</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.patientSummaryGrid}>
                  <View style={styles.patientInfoItem}>
                    <Text style={styles.patientInfoLabel}>Mã bệnh nhân</Text>
                    <Text style={styles.patientInfoValue}>
                      #{patient.patientCode}
                    </Text>
                  </View>

                  <View style={styles.patientInfoItem}>
                    <Text style={styles.patientInfoLabel}>Số điện thoại</Text>
                    <Text style={styles.patientInfoValue}>
                      {patient.phoneNumber || user?.phoneNumber || 'Chưa cập nhật'}
                    </Text>
                  </View>

                  {patient.dateOfBirth ? (
                    <View style={styles.patientInfoItem}>
                      <Text style={styles.patientInfoLabel}>Ngày sinh</Text>
                      <Text style={styles.patientInfoValue}>
                        {new Date(patient.dateOfBirth).toLocaleDateString('vi-VN')}
                      </Text>
                    </View>
                  ) : null}

                  {patient.insuranceNumber ? (
                    <View style={styles.patientInfoItem}>
                      <Text style={styles.patientInfoLabel}>Số BHYT</Text>
                      <Text style={styles.patientInfoValue}>
                        {patient.insuranceNumber}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            )}

            {/* =========================================================================
                3. UPCOMING APPOINTMENT HERO CARD (LỊCH KHÁM SẮP TỚI TỪ /appointments)
               ========================================================================= */}
            {upcomingAppointment ? (
              <View style={styles.heroAppointmentCard}>
                <View style={styles.appointmentTagRow}>
                  <View style={styles.statusBadgeLive}>
                    <View style={styles.livePulseDot} />
                    <Text style={styles.statusBadgeLiveText}>
                      {getStatusLabel(upcomingAppointment.status)}
                    </Text>
                  </View>
                  <Text style={styles.appointmentDateBadge}>
                    {upcomingAppointment.appointmentDate
                      ? new Date(
                          upcomingAppointment.appointmentDate
                        ).toLocaleDateString('vi-VN', {
                          weekday: 'short',
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })
                      : ''}
                  </Text>
                </View>

                <View style={styles.doctorInfoRow}>
                  <View style={styles.doctorAvatarBox}>
                    <Ionicons name="person" size={28} color="#0052cc" />
                  </View>
                  <View style={styles.doctorDetailsCol}>
                    <Text style={styles.doctorName}>
                      {formatDoctorDisplayName(upcomingAppointment.doctor)}
                    </Text>
                    <Text style={styles.doctorSpecialty}>
                      {getSpecializationLabel(
                        upcomingAppointment.doctor?.specialization
                      )}
                    </Text>
                    <View style={styles.appointmentTimeLocation}>
                      <Ionicons name="time-outline" size={14} color="#bfdbfe" />
                      <Text style={styles.appointmentMetaText}>
                        {upcomingAppointment.slot
                          ? formatSlotRange(
                              upcomingAppointment.slot.slotStartTime,
                              upcomingAppointment.slot.slotEndTime
                            )
                          : formatSlotTime(upcomingAppointment.appointmentTime) ||
                            'Theo lịch hẹn'}
                      </Text>
                    </View>
                    {upcomingAppointment.appointmentCode ? (
                      <View style={styles.appointmentTimeLocation}>
                        <Ionicons
                          name="receipt-outline"
                          size={14}
                          color="#bfdbfe"
                        />
                        <Text style={styles.appointmentMetaText}>
                          Mã phiếu: #{upcomingAppointment.appointmentCode}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {upcomingAppointment.reasonForVisit ? (
                  <Text style={styles.appointmentReasonText} numberOfLines={2}>
                    Lý do khám: {upcomingAppointment.reasonForVisit}
                  </Text>
                ) : null}

                <View style={styles.appointmentActionRow}>
                  <TouchableOpacity
                    style={styles.appointmentPrimaryBtn}
                    onPress={() => router.push('/appointments' as any)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.appointmentPrimaryBtnText}>
                      Quản Lý Lịch Khám ({appointments.length})
                    </Text>
                    <Ionicons name="arrow-forward" size={14} color="#0052cc" />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.emptyAppointmentCard}>
                <View style={styles.emptyAppointmentRow}>
                  <View style={styles.emptyAppointmentIcon}>
                    <Ionicons name="calendar-outline" size={24} color="#0052cc" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.emptyAppointmentTitle}>
                      Chưa có lịch hẹn sắp tới
                    </Text>
                    <Text style={styles.emptyAppointmentSub}>
                      {appointments.length > 0
                        ? `Bạn có ${appointments.length} lịch khám trong lịch sử.`
                        : 'Đặt lịch hẹn trực tuyến với bác sĩ chuyên khoa Tim Mạch.'}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.bookNowBtn}
                  onPress={() => router.push('/appointments' as any)}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={16}
                    color="#ffffff"
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.bookNowBtnText}>Đặt Lịch Khám Ngay</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* =========================================================================
                4. DANH SÁCH BÁC SĨ TIM MẠCH (DỮ LIỆU THẬT TỪ /doctors)
               ========================================================================= */}
            <View style={styles.doctorsSection}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  Đội Ngũ Bác Sĩ ({doctors.length})
                </Text>
                <TouchableOpacity
                  onPress={() => router.push('/appointments' as any)}
                >
                  <Text style={styles.viewAllText}>Đặt lịch</Text>
                </TouchableOpacity>
              </View>

              {doctors.length === 0 ? (
                <View style={styles.emptyDoctorsBox}>
                  <Text style={styles.emptyDoctorsText}>
                    Chưa có danh sách bác sĩ hoạt động.
                  </Text>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.doctorsScrollContainer}
                >
                  {doctors.map((doc) => (
                    <View key={doc.doctorId} style={styles.doctorCardItem}>
                      <View style={styles.doctorCardAvatarBox}>
                        <Ionicons name="medical" size={28} color="#0052cc" />
                      </View>
                      <Text style={styles.doctorCardName} numberOfLines={2}>
                        {formatDoctorDisplayName(doc)}
                      </Text>
                      <Text style={styles.doctorCardSub} numberOfLines={1}>
                        {getSpecializationLabel(doc.specialization)}
                      </Text>
                      <Text style={styles.doctorCardCode}>
                        Mã BS: #{doc.doctorCode}
                      </Text>
                      <TouchableOpacity
                        style={styles.bookDoctorBtn}
                        onPress={() => router.push('/appointments' as any)}
                      >
                        <Text style={styles.bookDoctorBtnText}>Đặt Hẹn</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* =========================================================================
          5. MODAL: THẺ KHÁM BỆNH ĐIỆN TỬ (DỮ LIỆU THẬT TỪ PATIENT & USER)
         ========================================================================= */}
      <Modal
        visible={showQrModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowQrModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContentCard}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalLogoRow}>
                <Image
                  source={require('@/assets/images/logo.png')}
                  style={styles.modalLogo}
                  resizeMode="contain"
                />
                <View>
                  <Text style={styles.modalHospitalTitle}>
                    PHÒNG KHÁM TIM MẠCH 4AM
                  </Text>
                  <Text style={styles.modalHospitalSub}>
                    THẺ KHÁM BỆNH ĐIỆN TỬ
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.closeModalBtn}
                onPress={() => setShowQrModal(false)}
              >
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.qrCodeBox}>
              <Ionicons name="qr-code" size={150} color="#0b3c8f" />
              <Text style={styles.qrPatientId}>
                {patient?.patientCode
                  ? `MÃ BN: ${patient.patientCode}`
                  : `ID: ${user?.userId?.slice(0, 8) || ''}`}
              </Text>
            </View>

            <View style={styles.patientInfoTable}>
              <View style={styles.patientInfoRow}>
                <Text style={styles.infoKey}>Họ và tên:</Text>
                <Text style={styles.infoVal}>{displayName}</Text>
              </View>
              <View style={styles.patientInfoRow}>
                <Text style={styles.infoKey}>Email:</Text>
                <Text style={styles.infoVal}>
                  {patient?.email || user?.email || 'Chưa cập nhật'}
                </Text>
              </View>
              {(patient?.phoneNumber || user?.phoneNumber) ? (
                <View style={styles.patientInfoRow}>
                  <Text style={styles.infoKey}>Số điện thoại:</Text>
                  <Text style={styles.infoVal}>
                    {patient?.phoneNumber || user?.phoneNumber}
                  </Text>
                </View>
              ) : null}
              {formatGender(patient?.gender) ? (
                <View style={styles.patientInfoRow}>
                  <Text style={styles.infoKey}>Giới tính:</Text>
                  <Text style={styles.infoVal}>
                    {formatGender(patient?.gender)}
                  </Text>
                </View>
              ) : null}
              {patient?.dateOfBirth ? (
                <View style={styles.patientInfoRow}>
                  <Text style={styles.infoKey}>Ngày sinh:</Text>
                  <Text style={styles.infoVal}>
                    {new Date(patient.dateOfBirth).toLocaleDateString('vi-VN')}
                  </Text>
                </View>
              ) : null}
              {patient?.insuranceNumber ? (
                <View style={styles.patientInfoRow}>
                  <Text style={styles.infoKey}>Số BHYT:</Text>
                  <Text style={styles.infoVal}>{patient.insuranceNumber}</Text>
                </View>
              ) : null}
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

  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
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
    borderRadius: 24,
    backgroundColor: '#0052cc',
    borderWidth: 2,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  avatarInitialText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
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

  // 2. Patient Summary Card
  patientSummaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  viewAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0052cc',
  },
  patientSummaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  patientInfoItem: {
    minWidth: '46%',
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  patientInfoLabel: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 2,
  },
  patientInfoValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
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
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    borderWidth: 2,
    borderColor: '#38bdf8',
    justifyContent: 'center',
    alignItems: 'center',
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
  appointmentReasonText: {
    fontSize: 11.5,
    color: '#dbeafe',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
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

  // Empty Appointment Card
  emptyAppointmentCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#dbeafe',
    gap: 12,
  },
  emptyAppointmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyAppointmentIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyAppointmentTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptyAppointmentSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  bookNowBtn: {
    backgroundColor: '#0052cc',
    borderRadius: 12,
    height: 40,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bookNowBtnText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
  },

  // 4. Doctors Section
  doctorsSection: {
    gap: 12,
  },
  doctorsScrollContainer: {
    gap: 12,
  },
  emptyDoctorsBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyDoctorsText: {
    fontSize: 12.5,
    color: '#64748b',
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
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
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
  doctorCardCode: {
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

  // 5. Modal Styles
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
