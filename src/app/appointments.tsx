import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { BrandColors } from '@/constants/theme';
import { AppIcon } from '@/components/ui/AppIcon';
import { useAuth } from '@/context/auth-context';
import { AppBackground } from '@/components/app-background';
import { getAvatarUrl } from '@/services/api';
import { isoToDmyDate } from '@/components/patient/patient-utils';
import {
  doctorService,
  type DoctorResponse,
  getSpecializationLabel,
} from '@/services/doctor.service';
import { patientService, type PatientResponse } from '@/services/patient.service';
import {
  appointmentService,
  type AppointmentSlotResponse,
  type AppointmentItem,
  type OnlineBookingResponse,
} from '@/services/appointment.service';
import { syncAppointmentReminders } from '@/services/appointment-reminder.service';
import {
  RescheduleAppointmentModal,
  formatIsoDate,
} from '@/components/appointments/RescheduleAppointmentModal';
import { PrepayPaymentPanel } from '@/components/appointments/PrepayPaymentPanel';

const isSlotPassed = (slotStartTime?: string | null, dateStr?: string | null): boolean => {
  if (!slotStartTime || !dateStr) return false;
  const todayStr = formatIsoDate(new Date());
  if (dateStr < todayStr) return true;
  if (dateStr > todayStr) return false;
  const slotDate = new Date(slotStartTime);
  if (Number.isNaN(slotDate.getTime())) return false;
  const now = new Date();
  return slotDate.getUTCHours() * 60 + slotDate.getUTCMinutes() <= now.getHours() * 60 + now.getMinutes();
};

const getDoctorAvatarUri = (doc?: any): string => {
  const raw = doc?.avatarUrl || doc?.user?.avatarUrl;
  return raw ? getAvatarUrl(raw) : '';
};

const QUICK_CARDIOLOGY_SYMPTOMS = [
  'Đau thắt ngực',
  'Khó thở khi gắng sức',
  'Hồi hộp tim đập nhanh',
  'Tăng huyết áp khó kiểm soát',
  'Tái khám sau can thiệp stent',
  'Phù hai chi dưới',
  'Chóng mặt, choáng váng',
];

export default function AppointmentsScreen() {
  const { isAuthenticated, user } = useAuth();
  const { tab: paramTab, doctorId: paramDoctorId } = useLocalSearchParams<{
    tab?: string;
    doctorId?: string;
  }>();

  const [activeTab, setActiveTab] = useState<'my-appointments' | 'new-booking'>(
    paramTab === 'new-booking' ? 'new-booking' : 'my-appointments'
  );
  const [appointmentTypeFilter, setAppointmentTypeFilter] = useState<'all' | 'follow_up' | 'consultation'>('all');

  // --- Real Data States ---
  const [myAppointments, setMyAppointments] = useState<AppointmentItem[]>([]);
  const [isLoadingAppointments, setIsLoadingAppointments] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [slots, setSlots] = useState<AppointmentSlotResponse[]>([]);
  const [isLoadingInit, setIsLoadingInit] = useState(false);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [payingAppointmentId, setPayingAppointmentId] = useState<string | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentItem | null>(null);
  const [pendingBooking, setPendingBooking] = useState<{
    booking: OnlineBookingResponse;
    patientLabel: string;
    doctorLabel: string;
    slotLabel: string;
  } | null>(null);

  // 7 Upcoming Days (local timezone — tránh lệch ngày khi dùng toISOString() từ 00:00-06:59 UTC+7)
  const next7Days = useMemo(() => {
    const today = new Date();
    const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      return {
        dateStr: formatIsoDate(d),
        label: i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : dayNames[d.getDay()],
        dateDisplay: `${d.getDate()}/${d.getMonth() + 1}`,
        isToday: i === 0,
      };
    });
  }, []);

  // --- Form Selection States ---
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(next7Days[1].dateStr);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [reasonForVisit, setReasonForVisit] = useState<string>('');

  // Fetch My Appointments
  const loadAppointments = useCallback(async (isRefresh = false) => {
    if (!isAuthenticated) return;
    if (isRefresh) setRefreshing(true);
    else setIsLoadingAppointments(true);

    try {
      const myPatients = await patientService.getMyPatients().catch(() => []);
      const activePatientId =
        Array.isArray(myPatients) && myPatients.length > 0
          ? myPatients[0].patientId
          : null;

      if (!activePatientId) {
        setMyAppointments([]);
        void syncAppointmentReminders([]);
        return;
      }

      const data = await appointmentService.getMyAppointments(activePatientId);
      const list = Array.isArray(data) ? data : [];
      const patientAppointments = list.filter((a) => a.patientId === activePatientId);
      setMyAppointments(patientAppointments);
      void syncAppointmentReminders(patientAppointments);
    } catch (err: any) {
      console.warn('Lỗi lấy danh sách lịch hẹn:', err);
    } finally {
      setIsLoadingAppointments(false);
      setRefreshing(false);
    }
  }, [isAuthenticated]);

  // Initial Form Data (Patients & Doctors)
  const loadFormData = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoadingInit(true);
    try {
      const [patientList, doctorList] = await Promise.all([
        patientService.getMyPatients().catch(() => []),
        doctorService.getDoctors().catch(() => []),
      ]);

      const validPatients = Array.isArray(patientList) ? patientList : [];
      setPatients(validPatients);
      if (validPatients.length > 0 && !selectedPatientId) {
        setSelectedPatientId(validPatients[0].patientId);
      }

      const activeDocs = Array.isArray(doctorList) ? doctorList.filter((d) => d.isActive) : [];
      setDoctors(activeDocs);
      if (activeDocs.length > 0 && !selectedDoctorId) {
        setSelectedDoctorId(activeDocs[0].doctorId);
      }
    } catch (err) {
      console.warn('Lỗi tải dữ liệu đăng ký khám:', err);
    } finally {
      setIsLoadingInit(false);
    }
  }, [isAuthenticated, selectedPatientId, selectedDoctorId]);

  useEffect(() => {
    if (isAuthenticated) {
      loadAppointments();
      loadFormData();
    }
  }, [isAuthenticated, loadAppointments, loadFormData]);

  // Sync navigation params from Home (open booking tab & pre-select tapped doctor)
  useEffect(() => {
    if (paramTab === 'new-booking' || paramTab === 'my-appointments') {
      setActiveTab(paramTab);
    }
    if (typeof paramDoctorId === 'string' && paramDoctorId.trim()) {
      setSelectedDoctorId(paramDoctorId.trim());
    }
  }, [paramTab, paramDoctorId]);

  // Auto-select first available doctor when doctors load (preserving paramDoctorId)
  useEffect(() => {
    if (doctors.length === 0) return;
    if (!doctors.some((d) => d.doctorId === selectedDoctorId)) {
      const preferred =
        typeof paramDoctorId === 'string' &&
        doctors.some((d) => d.doctorId === paramDoctorId)
          ? paramDoctorId
          : doctors[0].doctorId;
      setSelectedDoctorId(preferred);
    }
  }, [doctors, selectedDoctorId, paramDoctorId]);

  // Load Slots whenever Doctor or Date changes
  useEffect(() => {
    if (!selectedDoctorId || !selectedDate) {
      setSlots([]);
      setSelectedSlotId('');
      return;
    }

    let isMounted = true;
    const fetchSlots = async () => {
      setIsLoadingSlots(true);
      try {
        const freeSlots = await appointmentService.getFreeSlots(selectedDoctorId, selectedDate);
        if (isMounted) {
          const valid = Array.isArray(freeSlots) ? freeSlots : [];
          setSlots(valid);
          if (valid.length > 0) {
            setSelectedSlotId(valid[0].slotId);
          } else {
            setSelectedSlotId('');
          }
        }
      } catch (err) {
        if (isMounted) {
          setSlots([]);
          setSelectedSlotId('');
        }
      } finally {
        if (isMounted) setIsLoadingSlots(false);
      }
    };

    fetchSlots();
    return () => {
      isMounted = false;
    };
  }, [selectedDoctorId, selectedDate]);

  // Helper: Format Time Slot UTC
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

  // Helper to format clean doctor display name without repeating titles
  const formatDoctorDisplayName = (doc?: { fullName?: string; title?: string | null }) => {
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

  // Status mapping badge
  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'confirmed':
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#dcfce7' }]}>
            <View style={[styles.statusDot, { backgroundColor: '#16a34a' }]} />
            <Text style={[styles.statusText, { color: '#15803d' }]}>ĐÃ XÁC NHẬN</Text>
          </View>
        );
      case 'checked_in':
      case 'in_progress':
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#dbeafe' }]}>
            <View style={[styles.statusDot, { backgroundColor: '#005284' }]} />
            <Text style={[styles.statusText, { color: '#005284' }]}>ĐANG KHÁM</Text>
          </View>
        );
      case 'completed':
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#dcfce7' }]}>
            <View style={[styles.statusDot, { backgroundColor: '#16a34a' }]} />
            <Text style={[styles.statusText, { color: '#15803d' }]}>HOÀN THÀNH</Text>
          </View>
        );
      case 'cancelled':
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#ffe4e6' }]}>
            <View style={[styles.statusDot, { backgroundColor: '#e11d48' }]} />
            <Text style={[styles.statusText, { color: '#be123c' }]}>ĐÃ HỦY</Text>
          </View>
        );
      default:
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#fef3c7' }]}>
            <View style={[styles.statusDot, { backgroundColor: '#d97706' }]} />
            <Text style={[styles.statusText, { color: '#b45309' }]}>CHỜ XÁC NHẬN</Text>
          </View>
        );
    }
  };

  // Mở lại QR PayOS cho lịch online đang pending từ danh sách "Lịch hẹn của tôi"
  const handleResumePayment = useCallback(
    async (item: AppointmentItem) => {
      if (payingAppointmentId) return;
      setPayingAppointmentId(item.appointmentId);
      try {
        const freshQr = await appointmentService.regenerateAppointmentPaymentQr(
          item.appointmentId
        );
        const dateDisplay = item.appointmentDate
          ? new Date(item.appointmentDate).toLocaleDateString('vi-VN')
          : '';
        const slotRange = item.slot
          ? `${formatSlotTime(item.slot.slotStartTime)} - ${formatSlotTime(item.slot.slotEndTime)}`
          : '';
        setPendingBooking({
          booking: {
            ...item,
            payment: freshQr,
          },
          patientLabel: item.patient
            ? `${item.patient.fullName} (${item.patient.patientCode || 'BN'})`
            : user?.fullName || 'Bệnh nhân',
          doctorLabel: formatDoctorDisplayName(item.doctor),
          slotLabel: [slotRange, dateDisplay].filter(Boolean).join(', ') || 'Theo lịch hẹn',
        });
        setActiveTab('new-booking');
      } catch (err: any) {
        Alert.alert(
          'Không thể mở thanh toán',
          err?.message || 'Hóa đơn có thể đã quá hạn thanh toán 30 phút. Vui lòng đặt lại lịch mới.'
        );
        loadAppointments(true);
      } finally {
        setPayingAppointmentId(null);
      }
    },
    [payingAppointmentId, user?.fullName, loadAppointments]
  );

  // Handle Cancel Appointment
  const handleCancelAppointment = (item: AppointmentItem) => {
    Alert.alert(
      'Hủy lịch hẹn',
      `Bạn có chắc chắn muốn hủy lịch khám với ${item.doctor?.fullName || 'Bác sĩ'} không?`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Xác nhận hủy',
          style: 'destructive',
          onPress: async () => {
            try {
              await appointmentService.cancelAppointment(item.appointmentId);
              Alert.alert('Thành công', 'Lịch hẹn đã được hủy thành công.');
              loadAppointments();
            } catch (err: any) {
              Alert.alert('Lỗi', err?.message || 'Không thể hủy lịch hẹn.');
            }
          },
        },
      ]
    );
  };

  // Handle Booking Submit
  const handleBookingConfirm = async () => {
    if (!selectedPatientId) {
      Alert.alert('Thông báo', 'Vui lòng chọn hồ sơ bệnh nhân đi khám.');
      return;
    }
    if (!selectedDoctorId) {
      Alert.alert('Thông báo', 'Vui lòng chọn bác sĩ tim mạch phụ trách.');
      return;
    }
    if (!selectedSlotId) {
      Alert.alert('Thông báo', 'Vui lòng chọn khung giờ khám còn trống.');
      return;
    }

    const selectedPatientObj = patients.find((p) => p.patientId === selectedPatientId);
    const selectedDoc = doctors.find((d) => d.doctorId === selectedDoctorId);
    const selectedSlotObj = slots.find((s) => s.slotId === selectedSlotId);
    if (!selectedSlotObj || isSlotPassed(selectedSlotObj.slotStartTime, selectedDate)) {
      Alert.alert('Khung giờ đã qua', 'Khung giờ bạn chọn đã kết thúc, vui lòng chọn khung giờ khác.');
      return;
    }

    const timeDisplay = formatSlotRange(selectedSlotObj.slotStartTime, selectedSlotObj.slotEndTime);

    setIsSubmitting(true);
    try {
      const finalReason = reasonForVisit.trim() || 'Chưa điền';

      const res = await appointmentService.createAppointment({
        patientId: selectedPatientId,
        doctorId: selectedDoctorId,
        slotId: selectedSlotId,
        reasonForVisit: finalReason,
        priority: 'normal',
      });

      if (res.payment || res.invoice) {
        const displayDate = selectedDate.split('-').reverse().join('/');
        setPendingBooking({
          booking: res,
          patientLabel: selectedPatientObj
            ? `${selectedPatientObj.fullName} (${selectedPatientObj.patientCode || 'BN'})`
            : user?.fullName || 'Bệnh nhân',
          doctorLabel: selectedDoc ? formatDoctorDisplayName(selectedDoc) : 'Bác sĩ Tim mạch trực',
          slotLabel: `${timeDisplay}, ${displayDate}`,
        });
        loadAppointments(true);
        return;
      }

      Alert.alert(
        'Đặt lịch thành công! 🎉',
        `Mã lịch hẹn: ${res.appointmentCode || 'TM-OK'}\nBác sĩ: ${
          selectedDoc?.fullName || 'Chuyên khoa'
        }\nKhung giờ: ${timeDisplay}\nNgày khám: ${selectedDate}\n\nVui lòng có mặt trước giờ hẹn 15 phút tại Quầy tiếp đón Tầng 1.`,
        [
          {
            text: 'Xem Lịch Của Tôi',
            onPress: () => {
              setActiveTab('my-appointments');
              loadAppointments();
            },
          },
        ]
      );
    } catch (err: any) {
      const msg = String(err?.message || '');
      const isConflict =
        err?.status === 409 ||
        msg.toLowerCase().includes('đầy') ||
        msg.toLowerCase().includes('đã được đặt');
      if (isConflict && selectedDoctorId && selectedDate) {
        setSelectedSlotId('');
        appointmentService
          .getFreeSlots(selectedDoctorId, selectedDate)
          .then((s) => setSlots(Array.isArray(s) ? s : []))
          .catch(() => {});
      }
      Alert.alert('Đặt lịch thất bại', msg || 'Không thể đặt lịch khám lúc này.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedDoctorObj = doctors.find((d) => d.doctorId === selectedDoctorId);
  const selectedSlotObj = slots.find((s) => s.slotId === selectedSlotId);
  const availableSlotCount = slots.filter(
    (s) => !isSlotPassed(s.slotStartTime, selectedDate)
  ).length;

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackground />
      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <View>
          <Text style={styles.headerSub}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
          <Text style={styles.headerTitle}>Lịch Hẹn & Đặt Khám</Text>
        </View>
        <TouchableOpacity
          style={styles.headerActionBtn}
          onPress={() =>
            Alert.alert('Tổng đài hỗ trợ 4AM', 'Hotline tư vấn và cấp cứu tim mạch 24/7:\n📞 1900 1999 (Miễn phí)')
          }
        >
          <AppIcon name="phone" size={18} color={BrandColors.primary} weight="duotone" />
        </TouchableOpacity>
      </View>

      {/* Segmented Tab Bar */}
      <View style={styles.tabBarContainer}>
        <View style={styles.segmentedControl}>
          <TouchableOpacity
            style={[styles.segmentBtn, activeTab === 'my-appointments' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('my-appointments')}
            activeOpacity={0.8}
          >
            <View style={{ marginRight: 6 }}>
              <AppIcon
                name="calendarBlank"
                size={16}
                color={activeTab === 'my-appointments' ? BrandColors.primary : '#64748b'}
                weight={activeTab === 'my-appointments' ? 'duotone' : 'regular'}
              />
            </View>
            <Text
              style={[
                styles.segmentBtnText,
                activeTab === 'my-appointments' && styles.segmentBtnTextActive,
              ]}
            >
              Lịch Của Tôi {myAppointments.length > 0 ? `(${myAppointments.length})` : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentBtn, activeTab === 'new-booking' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('new-booking')}
            activeOpacity={0.8}
          >
            <View style={{ marginRight: 6 }}>
              <AppIcon
                name="calendarPlus"
                size={16}
                color={activeTab === 'new-booking' ? BrandColors.primary : '#64748b'}
                weight={activeTab === 'new-booking' ? 'duotone' : 'regular'}
              />
            </View>
            <Text
              style={[
                styles.segmentBtnText,
                activeTab === 'new-booking' && styles.segmentBtnTextActive,
              ]}
            >
              Đặt Hẹn Mới
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          activeTab === 'my-appointments' ? (
            <RefreshControl refreshing={refreshing} onRefresh={() => loadAppointments(true)} />
          ) : undefined
        }
      >
        {activeTab === 'my-appointments' ? (
          /* ======================================================== */
          /* TAB 1: DANH SÁCH LỊCH KHÁM CỦA TÔI                       */
          /* ======================================================== */
          <View style={styles.tabContent}>
            {isLoadingAppointments ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#005284" />
                <Text style={styles.loadingText}>Đang tải danh sách lịch khám...</Text>
              </View>
            ) : myAppointments.length === 0 ? (
              /* Empty State */
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons name="calendar-outline" size={36} color="#005284" />
                </View>
                <Text style={styles.emptyTitle}>Chưa có lịch khám nào</Text>
                <Text style={styles.emptyDesc}>
                  Bạn chưa có lịch hẹn khám tim mạch nào sắp tới. Hãy đặt lịch ngay để được bác sĩ chuyên khoa thăm khám.
                </Text>
                <TouchableOpacity
                  style={styles.emptyBtn}
                  onPress={() => setActiveTab('new-booking')}
                  activeOpacity={0.85}
                >
                  <Ionicons name="add-circle" size={18} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.emptyBtnText}>Đặt lịch khám ngay</Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* Filter Bar + List of Real Appointments */
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.typeFilterScroll}
                >
                  {[
                    {
                      key: 'all' as const,
                      label: `Tất cả (${myAppointments.length})`,
                    },
                    {
                      key: 'follow_up' as const,
                      label: `Lịch tái khám (${
                        myAppointments.filter((a) => a.appointmentType === 'follow_up').length
                      })`,
                    },
                    {
                      key: 'consultation' as const,
                      label: `Lịch khám mới (${
                        myAppointments.filter((a) => a.appointmentType !== 'follow_up').length
                      })`,
                    },
                  ].map((tab) => {
                    const active = appointmentTypeFilter === tab.key;
                    const isFollowUpTab = tab.key === 'follow_up';
                    return (
                      <TouchableOpacity
                        key={tab.key}
                        style={[
                          styles.typeFilterPill,
                          active
                            ? isFollowUpTab
                              ? styles.typeFilterPillFollowUpActive
                              : styles.typeFilterPillActive
                            : null,
                        ]}
                        onPress={() => setAppointmentTypeFilter(tab.key)}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.typeFilterText,
                            active ? styles.typeFilterTextActive : null,
                          ]}
                        >
                          {tab.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {myAppointments
                  .filter((a) => {
                    if (appointmentTypeFilter === 'follow_up') {
                      return a.appointmentType === 'follow_up';
                    }
                    if (appointmentTypeFilter === 'consultation') {
                      return a.appointmentType !== 'follow_up';
                    }
                    return true;
                  })
                  .map((item, idx) => {
                const docSpecialty = getSpecializationLabel(item.doctor?.specialization);
                const timeRange = item.slot
                  ? formatSlotRange(item.slot.slotStartTime, item.slot.slotEndTime)
                  : formatSlotTime(item.appointmentTime);
                const dateDisplay = item.appointmentDate
                  ? new Date(item.appointmentDate).toLocaleDateString('vi-VN', {
                      weekday: 'short',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })
                  : 'Chưa cập nhật';

                const canCancel = item.status === 'pending' || item.status === 'confirmed';
                const isFollowUp = item.appointmentType === 'follow_up';

                return (
                  <Animated.View
                    key={`${appointmentTypeFilter}-${item.appointmentId}`}
                    entering={FadeInDown.delay(Math.min(idx, 5) * 40).duration(200)}
                    style={[
                      styles.ticketCard,
                      isFollowUp ? styles.ticketCardFollowUp : null,
                    ]}
                  >
                    {/* Header Row */}
                    <View style={styles.ticketBadgeRow}>
                      <View style={styles.badgeLeftGroup}>
                        {renderStatusBadge(item.status)}
                        <View
                          style={[
                            styles.typeTagBadge,
                            isFollowUp
                              ? styles.typeTagFollowUp
                              : styles.typeTagConsultation,
                          ]}
                        >
                          <Ionicons
                            name={isFollowUp ? 'repeat' : 'calendar-outline'}
                            size={11}
                            color={isFollowUp ? '#7c3aed' : '#0369a1'}
                          />
                          <Text
                            style={[
                              styles.typeTagText,
                              isFollowUp
                                ? styles.typeTagTextFollowUp
                                : styles.typeTagTextConsultation,
                            ]}
                          >
                            {isFollowUp
                              ? 'Lịch tái khám (BS chỉ định)'
                              : item.bookingChannel === 'at_hospital'
                                ? 'Lịch khám (Tại quầy)'
                                : 'Lịch khám mới'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.ticketCodeChip}>
                        <Ionicons name="receipt-outline" size={12} color="#64748b" />
                        <Text style={styles.ticketId}>
                          #{item.appointmentCode || item.appointmentId.slice(0, 8)}
                        </Text>
                      </View>
                    </View>

                    {/* Doctor Info */}
                    <View style={styles.ticketMain}>
                      <View style={styles.doctorAvatarBox}>
                        <Ionicons name="heart-circle" size={24} color="#005284" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.ticketDoctorName} numberOfLines={1}>
                          {formatDoctorDisplayName(item.doctor)}
                        </Text>
                        <View style={styles.specLocationRow}>
                          <View style={styles.specMiniTag}>
                            <Text style={styles.specMiniText}>{docSpecialty}</Text>
                          </View>
                          <Text style={styles.ticketClinic}>• Khu Tiếp Nhận SE01</Text>
                        </View>
                      </View>
                    </View>

                    {/* Perforated Separator with notches */}
                    <View style={styles.perforatedRow}>
                      <View style={styles.perforatedNotchLeft} />
                      <View style={styles.perforatedLine} />
                      <View style={styles.perforatedNotchRight} />
                    </View>

                    {/* 2-Column Grid Date & Time */}
                    <View style={styles.ticketGridBox}>
                      <View style={styles.ticketGridCol}>
                        <View style={styles.gridColHeader}>
                          <Ionicons name="calendar-outline" size={13} color="#005284" />
                          <Text style={styles.gridColLabel}>NGÀY KHÁM</Text>
                        </View>
                        <Text style={styles.gridColValue} numberOfLines={1}>
                          {dateDisplay}
                        </Text>
                      </View>

                      <View style={styles.ticketGridDivider} />

                      <View style={styles.ticketGridCol}>
                        <View style={styles.gridColHeader}>
                          <Ionicons name="time-outline" size={13} color="#005284" />
                          <Text style={styles.gridColLabel}>KHUNG GIỜ</Text>
                        </View>
                        <Text style={styles.gridColValueHighlight} numberOfLines={1}>
                          {timeRange || 'Theo lịch hẹn'}
                        </Text>
                      </View>
                    </View>

                    {/* Reason */}
                    <View style={styles.reasonBadge}>
                      <View style={styles.reasonBadgeHeader}>
                        <Ionicons name="fitness-outline" size={13} color="#0284c7" />
                        <Text style={styles.reasonLabel}>Lý do khám / Triệu chứng:</Text>
                      </View>
                      <Text style={styles.reasonText}>
                        {item.reasonForVisit?.trim() || 'Chưa điền'}
                      </Text>
                    </View>

                    {/* Action Buttons */}
                    {item.status === 'pending' &&
                    item.bookingChannel === 'online' &&
                    item.appointmentType !== 'follow_up' ? (
                      <TouchableOpacity
                        style={[
                          styles.payNowBtn,
                          payingAppointmentId === item.appointmentId && { opacity: 0.65 },
                        ]}
                        onPress={() => handleResumePayment(item)}
                        disabled={Boolean(payingAppointmentId)}
                        activeOpacity={0.85}
                      >
                        {payingAppointmentId === item.appointmentId ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <Ionicons name="qr-code-outline" size={16} color="#ffffff" />
                        )}
                        <Text style={styles.payNowBtnText}>
                          {payingAppointmentId === item.appointmentId
                            ? 'Đang mở cổng thanh toán...'
                            : 'Thanh toán ngay (PayOS / QR)'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    <View style={styles.ticketActionRow}>
                      <TouchableOpacity
                        style={styles.directionBtn}
                        onPress={() =>
                          Alert.alert(
                            'Địa chỉ phòng khám',
                            'Phòng khám Tim Mạch 4AM Healthcare\n📍 268 Lý Thường Kiệt, Phường 14, Quận 10, TP.HCM\n☎️ Hotline: 1900 1999'
                          )
                        }
                      >
                        <Ionicons name="navigate-outline" size={15} color="#005284" />
                        <Text style={styles.directionBtnText}>Chỉ đường</Text>
                      </TouchableOpacity>

                      {canCancel ? (
                        <View style={styles.rightActionGroup}>
                          {item.appointmentType === 'follow_up' ? (
                            <TouchableOpacity
                              style={styles.rescheduleBtn}
                              onPress={() => setRescheduleTarget(item)}
                            >
                              <Ionicons name="calendar-outline" size={14} color="#005284" />
                              <Text style={styles.rescheduleBtnText}>Đổi lịch</Text>
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity
                            style={styles.cancelBtn}
                            onPress={() => handleCancelAppointment(item)}
                          >
                            <Ionicons name="close-circle-outline" size={14} color="#e11d48" />
                            <Text style={styles.cancelBtnText}>Hủy lịch</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={styles.rebookBtn}
                          onPress={() => {
                            if (item.doctor?.doctorId) {
                              setSelectedDoctorId(item.doctor.doctorId);
                            }
                            setActiveTab('new-booking');
                          }}
                        >
                          <Ionicons name="repeat-outline" size={14} color="#005284" />
                          <Text style={styles.rebookBtnText}>Đặt lại</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </Animated.View>
                );
              })}
              </>
            )}

            {/* Quick Action: Book more */}
            <TouchableOpacity
              style={styles.quickBookBanner}
              onPress={() => setActiveTab('new-booking')}
              activeOpacity={0.9}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.quickBookTitle}>Cần đặt thêm lịch khám mới?</Text>
                <Text style={styles.quickBookSub}>Đặt hẹn chuyên khoa tim mạch trực tuyến dễ dàng</Text>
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
              <Text style={styles.guideItem}>• Vui lòng nhịn ăn sáng ít nhất 6 tiếng nếu có xét nghiệm mỡ máu / đường huyết.</Text>
              <Text style={styles.guideItem}>• Mang theo các toa thuốc và hồ sơ bệnh án cũ đang điều trị tại nhà.</Text>
              <Text style={styles.guideItem}>• Có mặt trước giờ hẹn 15 phút tại Quầy tiếp đón Tầng 1 để kiểm tra sinh hiệu ban đầu.</Text>
            </View>
          </View>
        ) : pendingBooking ? (
          <View style={styles.tabContent}>
            <PrepayPaymentPanel
              booking={pendingBooking.booking}
              patientLabel={pendingBooking.patientLabel}
              doctorLabel={pendingBooking.doctorLabel}
              slotLabel={pendingBooking.slotLabel}
              onPaymentSuccess={() => {
                loadAppointments(true);
              }}
              onViewAppointments={() => {
                setPendingBooking(null);
                setSelectedSlotId('');
                setReasonForVisit('');
                setActiveTab('my-appointments');
                loadAppointments();
              }}
              onReset={() => {
                setPendingBooking(null);
                setSelectedSlotId('');
                setReasonForVisit('');
              }}
            />
          </View>
        ) : (
          /* ======================================================== */
          /* TAB 2: ĐẶT LỊCH HẸN MỚI (4AM CARDIOLOGY UNIFIED UI)      */
          /* ======================================================== */
          <View style={styles.tabContent}>
            {/* CARD 1: HỒ SƠ BỆNH NHÂN */}
            <View style={styles.bookingCard}>
              <View style={styles.stepCardHeader}>
                <View style={styles.stepCardHeaderLeft}>
                  <View style={styles.stepNumCircle}>
                    <Text style={styles.stepNumText}>1</Text>
                  </View>
                  <Text style={styles.sectionHeading}>Hồ sơ bệnh nhân</Text>
                </View>
                {patients.length > 0 ? (
                  <View style={styles.ownerBadge}>
                    <Text style={styles.ownerBadgeText}>Chính chủ</Text>
                  </View>
                ) : null}
              </View>

              {patients.length === 0 ? (
                <View style={styles.patientInfoBox}>
                  <View style={styles.patientAvatarBox}>
                    <AppIcon name="user" size={20} color={BrandColors.primary} weight="duotone" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.patientName}>{user?.fullName || 'Bệnh nhân'}</Text>
                    <Text style={styles.patientSub}>Chưa có mã hồ sơ bệnh nhân liên kết</Text>
                  </View>
                  <View style={styles.activeCheck}>
                    <AppIcon name="check" size={14} color="#ffffff" weight="bold" />
                  </View>
                </View>
              ) : (
                <View style={styles.patientInfoBox}>
                  <View style={styles.singlePatientAvatarBox}>
                    <AppIcon name="user" size={20} color={BrandColors.primary} weight="duotone" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.singlePatientName} numberOfLines={1}>
                      {patients[0].fullName}
                    </Text>
                    <Text style={styles.singlePatientCode}>
                      Mã BN:{' '}
                      <Text style={{ fontWeight: '700', color: BrandColors.ink }}>
                        {patients[0].patientCode}
                      </Text>
                      {patients[0].phoneNumber ? ` • ${patients[0].phoneNumber}` : ''}
                    </Text>
                    {patients[0].gender || patients[0].dateOfBirth ? (
                      <Text style={styles.singlePatientSub}>
                        {patients[0].gender
                          ? `Giới tính: ${patients[0].gender === 'male' || patients[0].gender === 'Nam' ? 'Nam' : 'Nữ'}`
                          : ''}
                        {patients[0].gender && patients[0].dateOfBirth ? ' • ' : ''}
                        {patients[0].dateOfBirth ? `NS: ${isoToDmyDate(patients[0].dateOfBirth)}` : ''}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.singlePatientCheck}>
                    <AppIcon name="check" size={14} color="#ffffff" weight="bold" />
                  </View>
                </View>
              )}
            </View>

            {/* CARD 2: LÝ DO KHÁM & TRIỆU CHỨNG */}
            <View style={styles.bookingCard}>
              <View style={styles.stepCardHeader}>
                <View style={styles.stepCardHeaderLeft}>
                  <View style={styles.stepNumCircle}>
                    <Text style={styles.stepNumText}>2</Text>
                  </View>
                  <Text style={styles.sectionHeading}>Lý do khám &amp; triệu chứng</Text>
                </View>
                <View style={styles.stepHeaderRight}>
                  {reasonForVisit.trim().length > 0 ? (
                    <TouchableOpacity
                      style={styles.clearReasonBtn}
                      onPress={() => setReasonForVisit('')}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.clearReasonText}>Xóa</Text>
                    </TouchableOpacity>
                  ) : null}
                  <View style={styles.mutedPill}>
                    <Text style={styles.mutedPillText}>Tuỳ chọn</Text>
                  </View>
                </View>
              </View>

              <TextInput
                style={styles.textArea}
                multiline
                numberOfLines={3}
                placeholder="Mô tả triệu chứng hoặc nhu cầu khám... (VD: Đau tức ngực trái, hồi hộp khó thở, huyết áp tăng cao...)"
                placeholderTextColor="#94a3b8"
                value={reasonForVisit}
                onChangeText={setReasonForVisit}
              />

              <Text style={styles.quickSymptomHeading}>Gợi ý triệu chứng thường gặp</Text>
              <View style={styles.quickSymptomWrap}>
                {QUICK_CARDIOLOGY_SYMPTOMS.map((sym) => {
                  const isAdded = reasonForVisit.toLowerCase().includes(sym.toLowerCase());
                  return (
                    <TouchableOpacity
                      key={sym}
                      style={[
                        styles.quickSymptomChip,
                        isAdded && styles.quickSymptomChipActive,
                      ]}
                      activeOpacity={0.78}
                      onPress={() => {
                        setReasonForVisit((prev) => {
                          if (prev.toLowerCase().includes(sym.toLowerCase())) return prev;
                          return prev.trim() ? `${prev.trim()}, ${sym.toLowerCase()}` : sym;
                        });
                      }}
                    >
                      <Text
                        style={[
                          styles.quickSymptomText,
                          isAdded && styles.quickSymptomTextActive,
                        ]}
                      >
                        {isAdded ? '✓ ' : '+ '}
                        {sym}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* CARD 3: BÁC SĨ TIM MẠCH PHỤ TRÁCH */}
            <View style={styles.bookingCard}>
              <View style={styles.stepCardHeader}>
                <View style={styles.stepCardHeaderLeft}>
                  <View style={styles.stepNumCircle}>
                    <Text style={styles.stepNumText}>3</Text>
                  </View>
                  <Text style={styles.sectionHeading}>Bác sĩ phụ trách</Text>
                </View>
                <View style={styles.softPrimaryPill}>
                  <Text style={styles.softPrimaryPillText}>{doctors.length} bác sĩ</Text>
                </View>
              </View>

              {isLoadingInit ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="small" color={BrandColors.primary} />
                  <Text style={styles.loadingText}>Đang tải danh sách bác sĩ...</Text>
                </View>
              ) : doctors.length === 0 ? (
                <View style={styles.emptyDoctorBox}>
                  <Text style={styles.emptyDoctorText}>Chưa có bác sĩ khả dụng.</Text>
                </View>
              ) : (
                <View style={styles.doctorGrid}>
                  {doctors.map((doc) => {
                    const isSelected = selectedDoctorId === doc.doctorId;
                    const specLabel = getSpecializationLabel(doc.specialization);
                    const docAvatar = getDoctorAvatarUri(doc);

                    return (
                      <TouchableOpacity
                        key={doc.doctorId}
                        style={[styles.doctorCard, isSelected && styles.doctorCardSelected]}
                        onPress={() => setSelectedDoctorId(doc.doctorId)}
                        activeOpacity={0.85}
                      >
                        <View style={styles.docAvatar}>
                          {docAvatar ? (
                            <ExpoImage
                              source={{ uri: docAvatar }}
                              style={styles.docAvatarImg}
                              contentFit="cover"
                            />
                          ) : null}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[styles.docName, isSelected && styles.docNameActive]}
                            numberOfLines={1}
                          >
                            {formatDoctorDisplayName(doc)}
                          </Text>
                          <View style={styles.docMetaRow}>
                            <View style={styles.docSpecPill}>
                              <Text style={styles.docSpecPillText} numberOfLines={1}>
                                {specLabel}
                              </Text>
                            </View>
                            <Text style={styles.docCodeText}>#{doc.doctorCode}</Text>
                          </View>
                        </View>
                        <View style={[styles.docRadio, isSelected && styles.docRadioActive]}>
                          {isSelected ? <View style={styles.docRadioDot} /> : null}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            {/* CARD 4: CHỌN NGÀY & KHUNG GIỜ KHÁM */}
            <View style={styles.bookingCard}>
              <View style={styles.stepCardHeader}>
                <View style={styles.stepCardHeaderLeft}>
                  <View style={styles.stepNumCircle}>
                    <Text style={styles.stepNumText}>4</Text>
                  </View>
                  <Text style={styles.sectionHeading}>Ngày &amp; khung giờ khám</Text>
                </View>
                {!isLoadingSlots ? (
                  <View style={styles.softPrimaryPill}>
                    <Text style={styles.softPrimaryPillText}>
                      {availableSlotCount} giờ trống
                    </Text>
                  </View>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dateSelectorScroll}
              >
                {next7Days.map((item) => {
                  const isSelected = selectedDate === item.dateStr;
                  return (
                    <TouchableOpacity
                      key={item.dateStr}
                      style={[styles.dateCard, isSelected && styles.dateCardActive]}
                      onPress={() => setSelectedDate(item.dateStr)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.dateCardDay, isSelected && styles.dateCardDayActive]}>
                        {item.label}
                      </Text>
                      <Text style={[styles.dateCardNum, isSelected && styles.dateCardNumActive]}>
                        {item.dateDisplay}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.cardDivider} />

              <Text style={styles.slotSectionLabel}>
                Khung giờ ngày {isoToDmyDate(selectedDate)}
              </Text>

              {isLoadingSlots ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="small" color={BrandColors.primary} />
                  <Text style={styles.loadingText}>Đang tải khung giờ khám còn trống...</Text>
                </View>
              ) : slots.length === 0 ? (
                <View style={styles.emptySlotBox}>
                  <AppIcon name="clock" size={26} color="#94a3b8" weight="duotone" />
                  <Text style={styles.emptySlotText}>
                    Đã hết khung giờ trống của bác sĩ vào ngày này. Vui lòng chọn ngày khác hoặc bác sĩ khác.
                  </Text>
                </View>
              ) : (
                <View style={styles.slotGrid}>
                  {slots.map((s) => {
                    const isPassed = isSlotPassed(s.slotStartTime, selectedDate);
                    const isSelected = selectedSlotId === s.slotId && !isPassed;
                    const timeText = formatSlotRange(s.slotStartTime, s.slotEndTime);
                    return (
                      <TouchableOpacity
                        key={s.slotId}
                        style={[
                          styles.slotItem,
                          isSelected && styles.slotItemActive,
                          isPassed && styles.slotItemPassed,
                        ]}
                        onPress={() => {
                          if (!isPassed) setSelectedSlotId(s.slotId);
                        }}
                        disabled={isPassed}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.slotText,
                            isSelected && styles.slotTextActive,
                            isPassed && styles.slotTextPassed,
                          ]}
                        >
                          {timeText}
                        </Text>
                        {isPassed ? <Text style={styles.slotPassedLabel}>Hết giờ</Text> : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            {/* CARD 5: TÓM TẮT LỊCH HẸN & XÁC NHẬN */}
            <View style={[styles.bookingCard, styles.summaryOuterCard]}>
              <View style={styles.summaryHeader}>
                <AppIcon name="receipt" size={18} color={BrandColors.primary} weight="duotone" />
                <Text style={styles.summaryHeaderTitle}>Tóm tắt lịch hẹn</Text>
              </View>

              <View style={styles.summaryInnerBox}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Bệnh nhân:</Text>
                  <Text style={styles.summaryVal} numberOfLines={1}>
                    {patients[0]?.fullName || user?.fullName || 'Bệnh nhân'}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Bác sĩ phụ trách:</Text>
                  <Text style={styles.summaryVal} numberOfLines={1}>
                    {selectedDoctorObj ? formatDoctorDisplayName(selectedDoctorObj) : 'Chưa chọn'}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Thời gian khám:</Text>
                  <Text style={styles.summaryVal} numberOfLines={1}>
                    {selectedSlotObj
                      ? `${formatSlotRange(selectedSlotObj.slotStartTime, selectedSlotObj.slotEndTime)} • ${isoToDmyDate(selectedDate)}`
                      : 'Chưa chọn giờ'}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Lý do khám:</Text>
                  <Text style={styles.summaryVal} numberOfLines={2}>
                    {reasonForVisit.trim() || 'Chưa điền'}
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.confirmBtn,
                (!selectedDoctorId || !selectedSlotId || isSubmitting) && styles.confirmBtnDisabled,
              ]}
              onPress={handleBookingConfirm}
              disabled={!selectedDoctorId || !selectedSlotId || isSubmitting}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#ffffff" style={{ marginRight: 8 }} />
              ) : (
                <View style={{ marginRight: 8 }}>
                  <AppIcon name="shieldCheck" size={18} color="#ffffff" weight="fill" />
                </View>
              )}
              <Text style={styles.confirmBtnText}>
                {isSubmitting ? 'Đang xử lý đặt hẹn...' : 'Xác nhận & Thanh toán'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <RescheduleAppointmentModal
        visible={rescheduleTarget !== null}
        appointment={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onRescheduled={() => loadAppointments(true)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BrandColors.surface,
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(241, 245, 249, 0.9)',
  },
  headerSub: {
    fontSize: 10,
    fontWeight: '800',
    color: BrandColors.primary,
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: BrandColors.ink,
    marginTop: 2,
  },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* Segmented Tab Bar */
  tabBarContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: BrandColors.surfaceMuted,
    borderRadius: 14,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
  },
  segmentBtnActive: {
    backgroundColor: '#ffffff',
    shadowColor: BrandColors.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.inkMuted,
  },
  segmentBtnTextActive: {
    color: BrandColors.primary,
    fontWeight: '800',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 120,
  },
  tabContent: {
    gap: 16,
  },
  centerBox: {
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },

  /* Empty state */
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#005284',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Ticket Card - Mobbin Boarding Pass Style */
  typeFilterScroll: {
    gap: 8,
    paddingBottom: 4,
  },
  typeFilterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  typeFilterPillActive: {
    backgroundColor: '#005284',
    borderColor: '#005284',
  },
  typeFilterPillFollowUpActive: {
    backgroundColor: '#7c3aed',
    borderColor: '#7c3aed',
  },
  typeFilterText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  typeFilterTextActive: {
    color: '#ffffff',
  },
  ticketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  ticketCardFollowUp: {
    borderLeftWidth: 4,
    borderLeftColor: '#7c3aed',
  },
  ticketBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  badgeLeftGroup: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  typeTagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  typeTagFollowUp: {
    backgroundColor: '#f3e8ff',
  },
  typeTagConsultation: {
    backgroundColor: '#e0f2fe',
  },
  typeTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  typeTagTextFollowUp: {
    color: '#7c3aed',
  },
  typeTagTextConsultation: {
    color: '#0369a1',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  ticketCodeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  ticketId: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  ticketMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 4,
  },
  doctorAvatarBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  ticketDoctorName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  specLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  specMiniTag: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  specMiniText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#005284',
  },
  ticketClinic: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },

  /* Perforated Separator */
  perforatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    marginHorizontal: -16,
    position: 'relative',
  },
  perforatedNotchLeft: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#f8fafc',
    marginLeft: -7,
  },
  perforatedLine: {
    flex: 1,
    height: 1,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  perforatedNotchRight: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#f8fafc',
    marginRight: -7,
  },

  /* 2-Column Grid Date & Time */
  ticketGridBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  ticketGridCol: {
    flex: 1,
  },
  gridColHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  gridColLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#005284',
    letterSpacing: 0.5,
  },
  gridColValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  gridColValueHighlight: {
    fontSize: 13,
    fontWeight: '800',
    color: '#005284',
  },
  ticketGridDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#e2e8f0',
    marginHorizontal: 10,
  },

  /* Reason Badge */
  reasonBadge: {
    marginTop: 10,
    backgroundColor: '#f0f9ff',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0f2fe',
  },
  reasonBadgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  reasonLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0369a1',
  },
  reasonText: {
    fontSize: 12,
    color: '#0c4a6e',
    lineHeight: 17,
    fontWeight: '500',
  },

  /* Ticket Actions */
  payNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#16a34a',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginTop: 12,
  },
  payNowBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  ticketActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  directionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
  },
  directionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005284',
  },
  rightActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rescheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  rescheduleBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005284',
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#e11d48',
  },
  rebookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  rebookBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005284',
  },

  /* Banners */
  quickBookBanner: {
    backgroundColor: '#005284',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickBookTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
  quickBookSub: {
    fontSize: 11.5,
    color: '#bfdbfe',
    marginTop: 2,
  },
  quickBookArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideCard: {
    backgroundColor: '#f0f9ff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#bae6fd',
    gap: 4,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  guideTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0369a1',
  },
  guideItem: {
    fontSize: 11,
    color: '#0c4a6e',
    lineHeight: 16,
  },

  /* New Booking Unified Cards (4AM Cardiology) */
  bookingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: BrandColors.border,
    gap: 12,
    shadowColor: BrandColors.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  stepCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  stepHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepNumCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: BrandColors.ink,
    flexShrink: 1,
  },
  ownerBadge: {
    backgroundColor: '#E6F7EE',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  ownerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.success,
  },
  mutedPill: {
    backgroundColor: BrandColors.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  mutedPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.inkMuted,
  },
  clearReasonBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  clearReasonText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  softPrimaryPill: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  softPrimaryPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.primary,
  },

  /* Patient Info Box */
  patientInfoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: BrandColors.primaryTint,
    gap: 12,
  },
  singlePatientAvatarBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  singlePatientName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: BrandColors.ink,
  },
  singlePatientCode: {
    fontSize: 12,
    color: BrandColors.inkMuted,
    marginTop: 2,
  },
  singlePatientSub: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 2,
  },
  singlePatientCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientAvatarBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientName: {
    fontSize: 14,
    fontWeight: '800',
    color: BrandColors.ink,
  },
  patientSub: {
    fontSize: 11.5,
    color: BrandColors.inkMuted,
    marginTop: 2,
  },
  activeCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Reason Input & Symptom Chips */
  textArea: {
    fontSize: 13,
    color: BrandColors.ink,
    backgroundColor: BrandColors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BrandColors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 74,
    textAlignVertical: 'top',
  },
  quickSymptomHeading: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BrandColors.inkMuted,
  },
  quickSymptomWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  quickSymptomChip: {
    backgroundColor: BrandColors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  quickSymptomChipActive: {
    backgroundColor: BrandColors.primarySoft,
    borderColor: BrandColors.primary,
  },
  quickSymptomText: {
    fontSize: 11.5,
    color: '#334155',
    fontWeight: '600',
  },
  quickSymptomTextActive: {
    color: BrandColors.primary,
    fontWeight: '700',
  },

  /* Doctors List */
  doctorGrid: {
    gap: 10,
  },
  doctorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: BrandColors.border,
    gap: 12,
  },
  doctorCardSelected: {
    borderColor: BrandColors.primary,
    borderWidth: 1.5,
    backgroundColor: BrandColors.surface,
  },
  docAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: BrandColors.primarySoft,
    overflow: 'hidden',
  },
  docAvatarImg: {
    width: '100%',
    height: '100%',
  },
  docName: {
    fontSize: 14,
    fontWeight: '800',
    color: BrandColors.ink,
  },
  docNameActive: {
    color: BrandColors.primary,
  },
  docMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  docSpecPill: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    maxWidth: '75%',
  },
  docSpecPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  docCodeText: {
    fontSize: 11,
    fontWeight: '600',
    color: BrandColors.inkMuted,
  },
  docRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docRadioActive: {
    borderColor: BrandColors.primary,
  },
  docRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: BrandColors.primary,
  },
  emptyDoctorBox: {
    padding: 18,
    backgroundColor: BrandColors.surface,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  emptyDoctorText: {
    fontSize: 12.5,
    color: BrandColors.inkMuted,
  },

  /* 7-Day Date Selector */
  dateSelectorScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  dateCard: {
    width: 72,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: BrandColors.surface,
    borderWidth: 1,
    borderColor: BrandColors.border,
    alignItems: 'center',
    gap: 3,
  },
  dateCardActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  dateCardDay: {
    fontSize: 11,
    fontWeight: '600',
    color: BrandColors.inkMuted,
  },
  dateCardDayActive: {
    color: BrandColors.primaryTint,
  },
  dateCardNum: {
    fontSize: 13.5,
    fontWeight: '800',
    color: BrandColors.ink,
  },
  dateCardNumActive: {
    color: '#ffffff',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  slotSectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BrandColors.ink,
  },

  /* Time Slots */
  emptySlotBox: {
    backgroundColor: BrandColors.surface,
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  emptySlotText: {
    fontSize: 12.5,
    color: BrandColors.inkMuted,
    textAlign: 'center',
    lineHeight: 17,
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotItem: {
    width: '31%',
    backgroundColor: BrandColors.surface,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BrandColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotItemActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  slotItemPassed: {
    backgroundColor: BrandColors.surfaceMuted,
    borderColor: BrandColors.border,
    opacity: 0.65,
  },
  slotText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
  slotTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  slotTextPassed: {
    color: '#94a3b8',
    textDecorationLine: 'line-through',
  },
  slotPassedLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#94a3b8',
    marginTop: 2,
  },

  /* Summary Card */
  summaryOuterCard: {
    borderColor: BrandColors.primaryTint,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  summaryHeaderTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: BrandColors.ink,
  },
  summaryInnerBox: {
    backgroundColor: BrandColors.surface,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  summaryLabel: {
    fontSize: 12,
    color: BrandColors.inkMuted,
  },
  summaryVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BrandColors.ink,
    flex: 1,
    textAlign: 'right',
  },

  /* Confirm Button */
  confirmBtn: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.primary,
    borderRadius: 16,
    shadowColor: BrandColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 3,
  },
  confirmBtnDisabled: {
    backgroundColor: '#94a3b8',
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#ffffff',
  },
});
