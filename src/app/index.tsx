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
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useAuth } from '@/context/auth-context';
import { AppIcon } from '@/components/ui/AppIcon';
import { IconBadge } from '@/components/ui/IconBadge';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { AppBackground } from '@/components/app-background';
import { getAvatarUrl } from '@/services/api';
import { authService } from '@/services/auth.service';
import { patientService, type PatientResponse } from '@/services/patient.service';
import {
  appointmentService,
  type AppointmentItem,
} from '@/services/appointment.service';
import { syncAppointmentReminders } from '@/services/appointment-reminder.service';
import { PatientRecordsModal } from '@/components/patient/PatientRecordsModal';
import type { PatientRecordFeature } from '@/services/patient-records.service';
import {
  doctorService,
  type DoctorResponse,
  getSpecializationLabel,
} from '@/services/doctor.service';

export default function HomeScreen() {
  const router = useRouter();
  const { user, isAuthenticated, setUser, logout, showSuccessModal } = useAuth();

  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [activeRecordFeature, setActiveRecordFeature] =
    useState<PatientRecordFeature | null>(null);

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
        const rawAppointments = Array.isArray(myAppointments)
          ? myAppointments
          : [];
        const patientAppointments = myPatient?.patientId
          ? rawAppointments.filter((a) => a.patientId === myPatient.patientId)
          : [];
        setAppointments(patientAppointments);
        void syncAppointmentReminders(patientAppointments);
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

  const handleLogoutConfirm = () => {
    showSuccessModal({
      title: 'Đăng xuất tài khoản',
      message: 'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản hiện tại?',
      buttonLabel: 'Đăng xuất',
      cancelLabel: 'Hủy',
      variant: 'danger',
      onConfirm: logout,
    });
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

  const maskPhoneMiddle4 = (phone?: string | null): string => {
    if (!phone) return 'Chưa cập nhật';
    const trimmed = phone.trim();
    if (trimmed.length <= 4) return '****';
    const startLen = Math.max(0, Math.floor((trimmed.length - 4) / 2));
    return `${trimmed.slice(0, startLen)}****${trimmed.slice(startLen + 4)}`;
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
        return 'Đã xác nhận';
      case 'checked_in':
      case 'in_progress':
        return 'Đang khám';
      case 'completed':
        return 'Hoàn thành';
      case 'cancelled':
        return 'Đã hủy';
      default:
        return 'Chờ xác nhận';
    }
  };

  const getDoctorAvatarUri = (doc?: any): string => {
    const raw = doc?.avatarUrl || doc?.user?.avatarUrl;
    return raw ? getAvatarUrl(raw) : '';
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
            1. TOP BAR / PATIENT PROFILE HEADER (4AM CARDIOLOGY LIQUID GLASS)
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
                <AppIcon name="heartbeat" size={13} color="#005284" weight="fill" />
                <Text style={styles.hospitalTagName}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
              </View>
              <Text style={styles.patientGreetingText} numberOfLines={1}>
                Xin chào, {displayName}
              </Text>
              <Text style={styles.patientSubDetail} numberOfLines={1}>
                {patient?.patientCode ? (
                  <>
                    <Text style={styles.boldDetail}>#{patient.patientCode}</Text>
                    {formatGender(patient.gender)
                      ? `  •  ${formatGender(patient.gender)}`
                      : ''}
                  </>
                ) : (
                  user?.email || ''
                )}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.headerIconButton}
              onPress={handleLogoutConfirm}
              activeOpacity={0.8}
            >
              <AppIcon name="signOut" size={20} color="#48617A" weight="regular" />
            </TouchableOpacity>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#005284" />
            <Text style={styles.loadingText}>Đang đồng bộ dữ liệu...</Text>
          </View>
        ) : (
          <>
            {/* =========================================================================
                2. KHUNG CHỨC NĂNG (CONSENTS, INVOICES, ALLERGIES, MEDICAL HISTORY)
               ========================================================================= */}
            <View style={styles.patientSummaryCard}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleRow}>
                  <IconBadge name="grid" tone="primary" size="sm" />
                  <Text style={styles.sectionTitle}>Chức năng</Text>
                </View>
                <TouchableOpacity
                  style={styles.detailPillBtn}
                  onPress={() => router.push('/account' as any)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.detailPillText}>Hồ sơ</Text>
                  <AppIcon name="caretRight" size={13} color="#005284" weight="bold" />
                </TouchableOpacity>
              </View>

              <View style={styles.featureGrid}>
                {(
                  [
                    {
                      key: 'consents' as const,
                      label: 'Đồng thuận y tế',
                      sub: 'Phiếu đồng ý khám',
                      icon: 'shieldCheck' as const,
                      tone: 'primary' as const,
                    },
                    {
                      key: 'invoices' as const,
                      label: 'Hóa đơn',
                      sub: 'Thanh toán & PDF',
                      icon: 'receipt' as const,
                      tone: 'success' as const,
                    },
                    {
                      key: 'patient_allergies' as const,
                      label: 'Dị ứng',
                      sub: 'Thuốc & dị nguyên',
                      icon: 'firstAidKit' as const,
                      tone: 'danger' as const,
                    },
                    {
                      key: 'patient_medical_history' as const,
                      label: 'Tiền sử bệnh',
                      sub: 'Bệnh lý nền',
                      icon: 'heartbeat' as const,
                      tone: 'purple' as const,
                    },
                  ] as const
                ).map((item) => (
                  <TouchableOpacity
                    key={item.key}
                    style={styles.featureTile}
                    onPress={() => setActiveRecordFeature(item.key)}
                    activeOpacity={0.82}
                  >
                    <View style={styles.featureTileTopRow}>
                      <IconBadge name={item.icon} tone={item.tone} size="lg" />
                      <AppIcon name="caretRight" size={14} color="#94a3b8" weight="bold" />
                    </View>
                    <Text style={styles.featureTileTitle} numberOfLines={1}>
                      {item.label}
                    </Text>
                    <Text style={styles.featureTileSub} numberOfLines={1}>
                      {item.sub}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* =========================================================================
                3. UPCOMING APPOINTMENT HERO CARD (LỊCH KHÁM SẮP TỚI TỪ /appointments)
               ========================================================================= */}
            {upcomingAppointment ? (
              <View style={styles.heroAppointmentCard}>
                <View style={styles.heroBgWrap} pointerEvents="none">
                  <Svg
                    width="100%"
                    height="100%"
                    viewBox="0 0 360 220"
                    preserveAspectRatio="xMidYMid slice"
                  >
                  <Defs>
                    <LinearGradient id="heroBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <Stop offset="0%" stopColor="#00426B" stopOpacity="1" />
                      <Stop offset="52%" stopColor="#005284" stopOpacity="1" />
                      <Stop offset="100%" stopColor="#0B69A3" stopOpacity="1" />
                    </LinearGradient>
                    <RadialGradient id="heroAuraCyan" cx="86%" cy="14%" r="62%">
                      <Stop offset="0%" stopColor="#38BDF8" stopOpacity="0.32" />
                      <Stop offset="48%" stopColor="#38BDF8" stopOpacity="0.10" />
                      <Stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient id="heroAuraMint" cx="12%" cy="92%" r="50%">
                      <Stop offset="0%" stopColor="#0F9D58" stopOpacity="0.22" />
                      <Stop offset="50%" stopColor="#0F9D58" stopOpacity="0.06" />
                      <Stop offset="100%" stopColor="#0F9D58" stopOpacity="0" />
                    </RadialGradient>
                  </Defs>

                  <Rect x="0" y="0" width="360" height="220" fill="url(#heroBgGrad)" />
                  <Rect x="0" y="0" width="360" height="220" fill="url(#heroAuraCyan)" />
                  <Rect x="0" y="0" width="360" height="220" fill="url(#heroAuraMint)" />

                  <Circle
                    cx="326"
                    cy="24"
                    r="84"
                    stroke="#FFFFFF"
                    strokeOpacity="0.10"
                    strokeWidth="1.2"
                    fill="none"
                  />
                  <Circle
                    cx="326"
                    cy="24"
                    r="130"
                    stroke="#FFFFFF"
                    strokeOpacity="0.06"
                    strokeWidth="1"
                    fill="none"
                  />

                  <Path
                    d="M -10 115 L 185 115 L 198 103 L 210 126 L 222 80 L 234 140 L 246 115 L 262 115 L 272 106 L 282 115 L 370 115"
                    stroke="#C6DFFD"
                    strokeOpacity="0.14"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                  </Svg>
                </View>

                <View style={styles.appointmentLeftTags}>
                  <View style={styles.statusBadgeLive}>
                    <View style={styles.livePulseDot} />
                    <Text style={styles.statusBadgeLiveText}>
                      {getStatusLabel(upcomingAppointment.status)}
                    </Text>
                  </View>
                  <View style={styles.heroTypeBadge}>
                    <Text style={styles.heroTypeText}>
                      {upcomingAppointment.appointmentType === 'follow_up'
                        ? 'Lịch tái khám'
                        : 'Lịch khám mới'}
                    </Text>
                  </View>
                </View>

                {upcomingAppointment.appointmentDate ? (
                  <Text style={styles.appointmentDateBadge}>
                    {new Date(
                      upcomingAppointment.appointmentDate
                    ).toLocaleDateString('vi-VN', {
                      weekday: 'short',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })}
                  </Text>
                ) : null}

                <View style={styles.doctorInfoRow}>
                  <View style={styles.doctorAvatarBox}>
                    {getDoctorAvatarUri(upcomingAppointment.doctor) ? (
                      <ExpoImage
                        source={{ uri: getDoctorAvatarUri(upcomingAppointment.doctor) }}
                        style={styles.doctorAvatarImg}
                        contentFit="cover"
                      />
                    ) : null}
                  </View>
                  <View style={styles.doctorDetailsCol}>
                    <Text style={styles.doctorName} numberOfLines={1}>
                      {formatDoctorDisplayName(upcomingAppointment.doctor)}
                    </Text>
                    <Text style={styles.doctorSpecialty} numberOfLines={1}>
                      {getSpecializationLabel(
                        upcomingAppointment.doctor?.specialization
                      )}
                    </Text>
                    <View style={styles.heroMetaInline}>
                      <View style={styles.appointmentTimeLocation}>
                        <AppIcon name="clock" size={14} color="#C6DFFD" weight="duotone" />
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
                          <AppIcon name="receipt" size={14} color="#C6DFFD" weight="duotone" />
                          <Text style={styles.appointmentMetaText} numberOfLines={1}>
                            #{upcomingAppointment.appointmentCode}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.appointmentPrimaryBtn}
                  onPress={() =>
                    router.push({
                      pathname: '/appointments',
                      params: { tab: 'my-appointments' },
                    } as any)
                  }
                  activeOpacity={0.88}
                >
                  <Text style={styles.appointmentPrimaryBtnText}>
                    Quản Lý Lịch Khám ({appointments.length})
                  </Text>
                  <AppIcon name="arrowRight" size={16} color="#005284" weight="bold" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.emptyAppointmentCard}>
                <View style={styles.emptyAppointmentRow}>
                  <IconBadge name="calendarCheck" tone="primary" size="lg" />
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
                  onPress={() =>
                    router.push({
                      pathname: '/appointments',
                      params: { tab: 'new-booking' },
                    } as any)
                  }
                  activeOpacity={0.85}
                >
                  <View style={{ marginRight: 6 }}>
                    <AppIcon name="calendarPlus" size={16} color="#ffffff" weight="bold" />
                  </View>
                  <Text style={styles.bookNowBtnText}>Đặt Lịch Khám Ngay</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* =========================================================================
                4. DANH SÁCH BÁC SĨ TIM MẠCH (DỮ LIỆU THẬT TỪ /doctors)
               ========================================================================= */}
            <View style={styles.doctorsSection}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.doctorsSectionTitle}>
                  Đội Ngũ Bác Sĩ ({doctors.length})
                </Text>
                <TouchableOpacity
                  style={styles.bookPillBtn}
                  onPress={() =>
                    router.push({
                      pathname: '/appointments',
                      params: { tab: 'new-booking' },
                    } as any)
                  }
                  activeOpacity={0.85}
                >
                  <AppIcon name="calendarPlus" size={14} color="#ffffff" weight="bold" />
                  <Text style={styles.bookPillBtnText}>Đặt lịch</Text>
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
                  {doctors.map((doc) => {
                    const docAvatar = getDoctorAvatarUri(doc);
                    return (
                      <TouchableOpacity
                        key={doc.doctorId}
                        style={styles.doctorCardItem}
                        onPress={() =>
                          router.push({
                            pathname: '/appointments',
                            params: { tab: 'new-booking', doctorId: doc.doctorId },
                          } as any)
                        }
                        activeOpacity={0.88}
                      >
                        <View style={styles.doctorCardAvatarBox}>
                          {docAvatar ? (
                            <ExpoImage
                              source={{ uri: docAvatar }}
                              style={styles.doctorAvatarImg}
                              contentFit="cover"
                            />
                          ) : null}
                        </View>
                        <Text style={styles.doctorCardName} numberOfLines={2}>
                          {formatDoctorDisplayName(doc)}
                        </Text>
                        <Text style={styles.doctorCardSub} numberOfLines={1}>
                          {getSpecializationLabel(doc.specialization)}
                        </Text>
                        <View style={styles.doctorCodePill}>
                          <Text style={styles.doctorCardCode} numberOfLines={1}>
                            #{doc.doctorCode}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <PatientRecordsModal
        visible={activeRecordFeature !== null}
        feature={activeRecordFeature}
        patientId={patient?.patientId}
        patientName={patient?.fullName}
        onClose={() => setActiveRecordFeature(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#EAF3FC',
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
    color: '#48617A',
    fontWeight: '600',
  },

  // 1. Floating Greeting Header
  headerContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 82, 132, 0.08)',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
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
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#005284',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 25,
  },
  avatarInitialText: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  onlineBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#0F9D58',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  greetingCol: {
    flex: 1,
  },
  hospitalTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  hospitalTagName: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0E68A8',
    letterSpacing: 0.4,
  },
  patientGreetingText: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  patientSubDetail: {
    fontSize: 12,
    color: '#48617A',
    marginTop: 2,
  },
  boldDetail: {
    fontWeight: '700',
    color: '#48617A',
  },
  headerIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ECEEF3',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // 2. Patient Summary Card
  patientSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 82, 132, 0.08)',
    gap: 12,
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  patientCardIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E6F1FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  detailPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E6F1FC',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  detailPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#005284',
  },
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  featureTile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: '#F7F9FF',
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E5ECF6',
    gap: 3,
  },
  featureTileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  featureIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 2,
  },
  featureTileTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  featureTileSub: {
    fontSize: 11.5,
    color: '#717881',
    fontWeight: '500',
  },

  // 3. Upcoming Appointment Hero Card
  heroAppointmentCard: {
    position: 'relative',
    backgroundColor: '#005284',
    borderRadius: 26,
    padding: 18,
    gap: 12,
    overflow: 'hidden',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 7,
  },
  heroBgWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  appointmentLeftTags: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusBadgeLive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  livePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#0EA5E9',
  },
  statusBadgeLiveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  heroTypeBadge: {
    backgroundColor: '#C6DFFD',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroTypeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005284',
  },
  appointmentDateBadge: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    marginTop: 2,
  },
  doctorInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  doctorAvatarBox: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    overflow: 'hidden',
  },
  doctorAvatarImg: {
    width: '100%',
    height: '100%',
  },
  doctorDetailsCol: {
    flex: 1,
    gap: 3,
  },
  doctorName: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  doctorSpecialty: {
    fontSize: 13,
    color: '#C6DFFD',
    fontWeight: '600',
  },
  heroMetaInline: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 3,
  },
  appointmentTimeLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  appointmentMetaText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
  },
  appointmentPrimaryBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    height: 46,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  appointmentPrimaryBtnText: {
    color: '#005284',
    fontSize: 14,
    fontWeight: '800',
  },

  // Empty Appointment Card
  emptyAppointmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#C6DFFD',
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
    borderRadius: 16,
    backgroundColor: '#E6F1FC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyAppointmentTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptyAppointmentSub: {
    fontSize: 12,
    color: '#48617A',
    marginTop: 2,
  },
  bookNowBtn: {
    backgroundColor: '#005284',
    borderRadius: 999,
    height: 44,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bookNowBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },

  // 4. Doctors Section
  doctorsSection: {
    gap: 12,
  },
  doctorsSectionTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  bookPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#005284',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  bookPillBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  doctorsScrollContainer: {
    gap: 12,
    paddingBottom: 4,
  },
  emptyDoctorsBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ECEEF3',
  },
  emptyDoctorsText: {
    fontSize: 12.5,
    color: '#48617A',
  },
  doctorCardItem: {
    width: 172,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 82, 132, 0.08)',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  doctorCardAvatarBox: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#ECEEF3',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginBottom: 12,
    overflow: 'hidden',
  },
  doctorCardName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  doctorCardSub: {
    fontSize: 12,
    color: '#0E68A8',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  doctorCodePill: {
    backgroundColor: '#ECEEF3',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  doctorCardCode: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#48617A',
  },
});
