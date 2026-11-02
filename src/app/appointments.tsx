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
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';
import { AuthScreen } from '@/components/auth/AuthScreen';
import {
  doctorService,
  type DoctorResponse,
  CARDIOLOGY_SPECIALIZATIONS,
  getSpecializationLabel,
} from '@/services/doctor.service';
import { patientService, type PatientResponse } from '@/services/patient.service';
import {
  appointmentService,
  type AppointmentSlotResponse,
  type AppointmentItem,
} from '@/services/appointment.service';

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

  const [activeTab, setActiveTab] = useState<'my-appointments' | 'new-booking'>('my-appointments');

  // --- Real Data States ---
  const [myAppointments, setMyAppointments] = useState<AppointmentItem[]>([]);
  const [isLoadingAppointments, setIsLoadingAppointments] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedAppointmentDetail, setSelectedAppointmentDetail] = useState<AppointmentItem | null>(null);

  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [doctors, setDoctors] = useState<DoctorResponse[]>([]);
  const [slots, setSlots] = useState<AppointmentSlotResponse[]>([]);
  const [isLoadingInit, setIsLoadingInit] = useState(false);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Form Selection States ---
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedSpecialization, setSelectedSpecialization] = useState<string>('all');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [serviceLevel, setServiceLevel] = useState<'standard' | 'vip'>('standard');
  const [reasonForVisit, setReasonForVisit] = useState<string>('');

  // 7 Upcoming Days
  const next7Days = useMemo(() => {
    const days = [];
    const today = new Date();
    const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(today.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const dayOfWeek = d.getDay();
      const label = i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : dayNames[dayOfWeek];
      const dateDisplay = `${d.getDate()}/${d.getMonth() + 1}`;
      days.push({ dateStr, label, dateDisplay, isToday: i === 0 });
    }
    return days;
  }, []);

  // Fetch My Appointments
  const loadAppointments = useCallback(async (isRefresh = false) => {
    if (!isAuthenticated) return;
    if (isRefresh) setRefreshing(true);
    else setIsLoadingAppointments(true);

    try {
      const data = await appointmentService.getMyAppointments();
      setMyAppointments(Array.isArray(data) ? data : []);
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

  // Filter Doctors by Specialization
  const filteredDoctors = useMemo(() => {
    if (selectedSpecialization === 'all') return doctors;
    return doctors.filter((doc) => doc.specialization === selectedSpecialization);
  }, [doctors, selectedSpecialization]);

  // When specialization filter changes, auto-select first available doctor
  useEffect(() => {
    if (filteredDoctors.length > 0) {
      if (!filteredDoctors.some((d) => d.doctorId === selectedDoctorId)) {
        setSelectedDoctorId(filteredDoctors[0].doctorId);
      }
    } else {
      setSelectedDoctorId('');
      setSlots([]);
      setSelectedSlotId('');
    }
  }, [filteredDoctors, selectedDoctorId]);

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

  
  const formatDateVN = (dateStr?: string) => {
    if (!dateStr) return '---';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const formatGenderVN = (gender?: string) => {
    if (!gender) return 'Chưa cập nhật';
    const g = gender.toLowerCase();
    if (g === 'male' || g === 'nam') return 'Nam';
    if (g === 'female' || g === 'nu' || g === 'nữ') return 'Nữ';
    return 'Khác';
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
            <View style={[styles.statusDot, { backgroundColor: '#2563eb' }]} />
            <Text style={[styles.statusText, { color: '#1d4ed8' }]}>ĐANG KHÁM</Text>
          </View>
        );
      case 'completed':
        return (
          <View style={[styles.statusBadge, { backgroundColor: '#f1f5f9' }]}>
            <View style={[styles.statusDot, { backgroundColor: '#64748b' }]} />
            <Text style={[styles.statusText, { color: '#475569' }]}>HOÀN THÀNH</Text>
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

    const selectedDoc = doctors.find((d) => d.doctorId === selectedDoctorId);
    const selectedSlotObj = slots.find((s) => s.slotId === selectedSlotId);
    const timeDisplay = selectedSlotObj
      ? formatSlotRange(selectedSlotObj.slotStartTime, selectedSlotObj.slotEndTime)
      : '';

    setIsSubmitting(true);
    try {
      const finalReason = `${serviceLevel === 'vip' ? '[Khám VIP] ' : ''}${
        reasonForVisit.trim() || 'Khám tim mạch định kỳ'
      }`;

      const res = await appointmentService.createAppointment({
        patientId: selectedPatientId,
        doctorId: selectedDoctorId,
        slotId: selectedSlotId,
        reasonForVisit: finalReason,
        priority: serviceLevel === 'vip' ? 'urgent' : 'normal',
      });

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
      Alert.alert('Đặt lịch thất bại', err?.message || 'Không thể đặt lịch khám lúc này.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return <AuthScreen onSuccess={() => {}} />;
  }

  const selectedDoctorObj = doctors.find((d) => d.doctorId === selectedDoctorId);
  const selectedSlotObj = slots.find((s) => s.slotId === selectedSlotId);

  return (
    <SafeAreaView style={styles.safeArea}>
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
          <Ionicons name="call" size={18} color="#0052cc" />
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
            <Ionicons
              name="calendar"
              size={15}
              color={activeTab === 'my-appointments' ? '#0052cc' : '#64748b'}
              style={{ marginRight: 6 }}
            />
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
            <Ionicons
              name="add-circle"
              size={15}
              color={activeTab === 'new-booking' ? '#0052cc' : '#64748b'}
              style={{ marginRight: 6 }}
            />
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
                <ActivityIndicator size="large" color="#0052cc" />
                <Text style={styles.loadingText}>Đang tải danh sách lịch khám...</Text>
              </View>
            ) : myAppointments.length === 0 ? (
              /* Empty State */
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons name="calendar-outline" size={36} color="#0052cc" />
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
              /* List of Real Appointments */
              myAppointments.map((item) => {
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

                return (
                  <View key={item.appointmentId} style={styles.ticketCard}>
                    {/* Header Row */}
                    <View style={styles.ticketBadgeRow}>
                      {renderStatusBadge(item.status)}
                      <View style={styles.ticketCodeChip}>
                        <Ionicons name="receipt-outline" size={12} color="#64748b" />
                        <Text style={styles.ticketId}>
                          #{item.appointmentCode || item.appointmentId.slice(0, 8)}
                        </Text>
                      </View>
                    </View>

                    {/* Doctor Info (Hiển thị tên bác sĩ, không dùng icon trái tim) */}
                    <View style={styles.ticketMain}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.doctorHeaderRow}>
                          <Text style={styles.doctorSectionLabel}>BÁC SĨ PHỤ TRÁCH</Text>
                        </View>
                        <Text style={styles.ticketDoctorName} numberOfLines={1}>
                          {formatDoctorDisplayName(item.doctor)}
                        </Text>
                      </View>
                    </View>

                    {/* Patient Profile Section (Chi tiết hồ sơ bệnh nhân như bên Web) */}
                    <View style={styles.patientProfileBox}>
                      <View style={styles.patientProfileHeader}>
                        <View style={styles.patientProfileTitleRow}>
                          <Ionicons name="person-circle-outline" size={15} color="#0052cc" />
                          <Text style={styles.patientProfileTitle}>HỒ SƠ BỆNH NHÂN</Text>
                        </View>
                        <View style={styles.channelBadge}>
                          <Ionicons
                            name={item.bookingChannel === 'online' ? 'globe-outline' : 'business-outline'}
                            size={11}
                            color="#0052cc"
                          />
                          <Text style={styles.channelBadgeText}>
                            {item.bookingChannel === 'online' ? 'Đặt Online' : 'Tại quầy'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.patientInfoGrid}>
                        <View style={styles.patientInfoRow}>
                          <View style={{ flex: 1.1 }}>
                            <Text style={styles.patientInfoLabel}>Họ và tên</Text>
                            <Text style={styles.patientInfoName} numberOfLines={1}>
                              {item.patient?.fullName || user?.fullName || '---'}
                            </Text>
                          </View>
                          <View style={{ flex: 0.9 }}>
                            <Text style={styles.patientInfoLabel}>Mã hồ sơ BN</Text>
                            <Text style={styles.patientInfoCode} numberOfLines={1}>
                              {item.patient?.patientCode || 'Chưa cấp'}
                            </Text>
                          </View>
                        </View>

                        <View style={[styles.patientInfoRow, { marginTop: 6 }]}>
                          <View style={{ flex: 1.1 }}>
                            <Text style={styles.patientInfoLabel}>Số điện thoại</Text>
                            <Text style={styles.patientInfoValue} numberOfLines={1}>
                              {item.patient?.phoneNumber || user?.phoneNumber || '---'}
                            </Text>
                          </View>
                          <View style={{ flex: 0.9 }}>
                            <Text style={styles.patientInfoLabel}>CCCD / Định danh</Text>
                            <Text style={styles.patientInfoValue} numberOfLines={1}>
                              {item.patient?.identityNumber || 'Chưa cập nhật'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Queue Ticket if available */}
                      {item.queueTicket ? (
                        <View style={styles.queueTicketCard}>
                          <Ionicons name="ticket-outline" size={16} color="#0f766e" />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.queueTicketSmall}>PHIẾU KHÁM HÀNG ĐỢI</Text>
                            <Text style={styles.queueTicketNumber}>
                              {item.queueTicket.ticketPrefix || (item.bookingChannel === 'at_hospital' ? 'B' : 'A')}
                              {String(item.queueTicket.ticketNumber || 1).padStart(3, '0')}
                            </Text>
                          </View>
                          <View style={styles.queueTicketStatusBadge}>
                            <Text style={styles.queueTicketStatusText}>
                              {item.status === 'in_progress' ? 'Đang khám' : 'Đã cấp số'}
                            </Text>
                          </View>
                        </View>
                      ) : null}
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
                          <Ionicons name="calendar-outline" size={13} color="#0052cc" />
                          <Text style={styles.gridColLabel}>NGÀY KHÁM</Text>
                        </View>
                        <Text style={styles.gridColValue} numberOfLines={1}>
                          {dateDisplay}
                        </Text>
                      </View>

                      <View style={styles.ticketGridDivider} />

                      <View style={styles.ticketGridCol}>
                        <View style={styles.gridColHeader}>
                          <Ionicons name="time-outline" size={13} color="#0052cc" />
                          <Text style={styles.gridColLabel}>KHUNG GIỜ</Text>
                        </View>
                        <Text style={styles.gridColValueHighlight} numberOfLines={1}>
                          {timeRange || 'Theo lịch hẹn'}
                        </Text>
                      </View>
                    </View>

                    {/* Reason if available */}
                    {item.reasonForVisit ? (
                      <View style={styles.reasonBadge}>
                        <View style={styles.reasonBadgeHeader}>
                          <Ionicons name="fitness-outline" size={13} color="#0284c7" />
                          <Text style={styles.reasonLabel}>Lý do khám / Triệu chứng:</Text>
                        </View>
                        <Text style={styles.reasonText}>
                          {item.reasonForVisit}
                        </Text>
                      </View>
                    ) : null}

                    {/* Action Buttons */}
                    <View style={styles.ticketActionRow}>
                      <TouchableOpacity
                        style={styles.detailBtn}
                        onPress={() => setSelectedAppointmentDetail(item)}
                      >
                        <Ionicons name="document-text-outline" size={14} color="#0052cc" />
                        <Text style={styles.detailBtnText}>Chi tiết</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.directionBtn}
                        onPress={() =>
                          Alert.alert(
                            'Địa chỉ phòng khám',
                            'Phòng khám Tim Mạch 4AM Healthcare\n📍 268 Lý Thường Kiệt, Phường 14, Quận 10, TP.HCM\n☎️ Hotline: 1900 1999'
                          )
                        }
                      >
                        <Ionicons name="navigate-outline" size={15} color="#0052cc" />
                        <Text style={styles.directionBtnText}>Chỉ đường</Text>
                      </TouchableOpacity>

                      {canCancel ? (
                        <TouchableOpacity
                          style={styles.cancelBtn}
                          onPress={() => handleCancelAppointment(item)}
                        >
                          <Ionicons name="close-circle-outline" size={14} color="#e11d48" />
                          <Text style={styles.cancelBtnText}>Hủy lịch</Text>
                        </TouchableOpacity>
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
                          <Ionicons name="repeat-outline" size={14} color="#0052cc" />
                          <Text style={styles.rebookBtnText}>Đặt lại</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })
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
        ) : (
          /* ======================================================== */
          /* TAB 2: ĐẶT LỊCH HẸN MỚI (REAL API & CARDIOLOGY SPECIALTY) */
          /* ======================================================== */
          <View style={styles.tabContent}>
            {/* STEP 1: HỒ SƠ BỆNH NHÂN */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.stepNumCircle}>
                <Text style={styles.stepNumText}>1</Text>
              </View>
              <Text style={styles.sectionHeading}>Hồ sơ bệnh nhân</Text>
            </View>

            {patients.length === 0 ? (
              <View style={styles.userProfileFallbackCard}>
                <View style={styles.patientAvatarBox}>
                  <Ionicons name="person" size={20} color="#0052cc" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.patientName}>{user?.fullName || 'Bệnh nhân'}</Text>
                  <Text style={styles.patientSub}>Chưa có mã hồ sơ bệnh nhân liên kết</Text>
                </View>
                <View style={styles.activeCheck}>
                  <Ionicons name="checkmark" size={14} color="#ffffff" />
                </View>
              </View>
            ) : (
              <View style={styles.singlePatientCard}>
                <View style={styles.singlePatientAvatarBox}>
                  <Ionicons name="person" size={22} color="#0052cc" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.singlePatientName}>{patients[0].fullName}</Text>
                    <View style={styles.singlePatientBadge}>
                      <Text style={styles.singlePatientBadgeText}>Chính chủ</Text>
                    </View>
                  </View>
                  <Text style={styles.singlePatientCode}>
                    Mã BN: <Text style={{ fontWeight: '700', color: '#0f172a' }}>{patients[0].patientCode}</Text>
                    {patients[0].phoneNumber ? ` • ${patients[0].phoneNumber}` : ''}
                  </Text>
                  {patients[0].gender && (
                    <Text style={styles.singlePatientSub}>
                      Giới tính: {patients[0].gender === 'male' || patients[0].gender === 'Nam' ? 'Nam' : 'Nữ'}
                      {patients[0].dateOfBirth ? ` • NS: ${new Date(patients[0].dateOfBirth).toLocaleDateString('vi-VN')}` : ''}
                    </Text>
                  )}
                </View>
                <View style={styles.singlePatientCheck}>
                  <Ionicons name="checkmark" size={14} color="#ffffff" />
                </View>
              </View>
            )}

            {/* STEP 2: TRIỆU CHỨNG & LÝ DO ĐẾN KHÁM */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.stepNumCircle}>
                <Text style={styles.stepNumText}>2</Text>
              </View>
              <Text style={styles.sectionHeading}>Lý do khám & Triệu chứng ban đầu</Text>
            </View>

            <View style={styles.inputCard}>
              <TextInput
                style={styles.textArea}
                multiline
                numberOfLines={3}
                placeholder="Mô tả triệu chứng bệnh hoặc nhu cầu khám... (Ví dụ: Đau tức ngực trái khi gắng sức, hồi hộp khó thở, huyết áp tăng cao...)"
                placeholderTextColor="#94a3b8"
                value={reasonForVisit}
                onChangeText={setReasonForVisit}
              />

              {/* Quick Cardiology Symptom Chips */}
              <Text style={styles.quickSymptomHeading}>Triệu chứng tim mạch thường gặp:</Text>
              <View style={styles.quickSymptomWrap}>
                {QUICK_CARDIOLOGY_SYMPTOMS.map((sym) => (
                  <TouchableOpacity
                    key={sym}
                    style={styles.quickSymptomChip}
                    onPress={() => {
                      setReasonForVisit((prev) => (prev ? `${prev}, ${sym.toLowerCase()}` : sym));
                    }}
                  >
                    <Text style={styles.quickSymptomText}>+ {sym}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* STEP 3: CHỌN LOẠI HÌNH KHÁM */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.stepNumCircle}>
                <Text style={styles.stepNumText}>3</Text>
              </View>
              <Text style={styles.sectionHeading}>Chọn loại hình dịch vụ</Text>
            </View>

            <View style={styles.serviceLevelRow}>
              <TouchableOpacity
                style={[styles.serviceLevelBtn, serviceLevel === 'standard' && styles.serviceLevelBtnActive]}
                onPress={() => setServiceLevel('standard')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="pulse-outline"
                  size={18}
                  color={serviceLevel === 'standard' ? '#0052cc' : '#64748b'}
                />
                <Text style={[styles.serviceLevelText, serviceLevel === 'standard' && styles.serviceLevelTextActive]}>
                  Khám Tiêu Chuẩn
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.serviceLevelBtn, serviceLevel === 'vip' && styles.serviceLevelBtnActive]}
                onPress={() => setServiceLevel('vip')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="ribbon-outline"
                  size={18}
                  color={serviceLevel === 'vip' ? '#0052cc' : '#64748b'}
                />
                <Text style={[styles.serviceLevelText, serviceLevel === 'vip' && styles.serviceLevelTextActive]}>
                  Khám VIP (Ưu Tiên)
                </Text>
              </TouchableOpacity>
            </View>

            {/* STEP 4: PHÂN NHÁNH CHUYÊN MÔN & BÁC SĨ TIM MẠCH */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.stepNumCircle}>
                <Text style={styles.stepNumText}>4</Text>
              </View>
              <Text style={styles.sectionHeading}>Bác sĩ Tim Mạch phụ trách</Text>
            </View>

            {/* Specialization Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.specFilterScroll}>
              <TouchableOpacity
                style={[styles.specPill, selectedSpecialization === 'all' && styles.specPillActive]}
                onPress={() => setSelectedSpecialization('all')}
              >
                <Text style={[styles.specPillText, selectedSpecialization === 'all' && styles.specPillTextActive]}>
                  Tất cả ({doctors.length})
                </Text>
              </TouchableOpacity>
              {Object.entries(CARDIOLOGY_SPECIALIZATIONS).map(([key, label]) => {
                const isSelected = selectedSpecialization === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.specPill, isSelected && styles.specPillActive]}
                    onPress={() => setSelectedSpecialization(key)}
                  >
                    <Text style={[styles.specPillText, isSelected && styles.specPillTextActive]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Doctor Card List */}
            {isLoadingInit ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="small" color="#0052cc" />
                <Text style={styles.loadingText}>Đang tải danh sách bác sĩ...</Text>
              </View>
            ) : filteredDoctors.length === 0 ? (
              <View style={styles.emptyDoctorBox}>
                <Text style={styles.emptyDoctorText}>Không tìm thấy bác sĩ trong phân nhánh chuyên môn này.</Text>
              </View>
            ) : (
              <View style={styles.doctorGrid}>
                {filteredDoctors.map((doc) => {
                  const isSelected = selectedDoctorId === doc.doctorId;
                  const specLabel = getSpecializationLabel(doc.specialization);

                  return (
                    <TouchableOpacity
                      key={doc.doctorId}
                      style={[styles.doctorCard, isSelected && styles.doctorCardSelected]}
                      onPress={() => setSelectedDoctorId(doc.doctorId)}
                      activeOpacity={0.85}
                    >
                      <View style={[styles.docAvatar, isSelected && styles.docAvatarSelected]}>
                        <Ionicons name="person" size={22} color={isSelected ? '#ffffff' : '#0052cc'} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.docName, isSelected && styles.docNameActive]}>
                          {formatDoctorDisplayName(doc)}
                        </Text>
                        <Text style={styles.docSpecialty}>{specLabel}</Text>
                        <Text style={styles.docCodeText}>Mã BS: {doc.doctorCode}</Text>
                      </View>
                      <View style={[styles.docRadio, isSelected && styles.docRadioActive]}>
                        {isSelected && <View style={styles.docRadioDot} />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* STEP 5: CHỌN NGÀY & KHUNG GIỜ KHÁM */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.stepNumCircle}>
                <Text style={styles.stepNumText}>5</Text>
              </View>
              <Text style={styles.sectionHeading}>Chọn ngày & Khung giờ khám</Text>
            </View>

            {/* 7-Day Date Selector */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateSelectorScroll}>
              {next7Days.map((item) => {
                const isSelected = selectedDate === item.dateStr;
                return (
                  <TouchableOpacity
                    key={item.dateStr}
                    style={[styles.dateCard, isSelected && styles.dateCardActive]}
                    onPress={() => setSelectedDate(item.dateStr)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.dateCardDay, isSelected && styles.dateCardDayActive]}>{item.label}</Text>
                    <Text style={[styles.dateCardNum, isSelected && styles.dateCardNumActive]}>{item.dateDisplay}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Time Slots Grid */}
            {isLoadingSlots ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="small" color="#0052cc" />
                <Text style={styles.loadingText}>Đang tải khung giờ khám còn trống...</Text>
              </View>
            ) : slots.length === 0 ? (
              <View style={styles.emptySlotBox}>
                <Ionicons name="time-outline" size={24} color="#94a3b8" />
                <Text style={styles.emptySlotText}>
                  Đã hết khung giờ trống của bác sĩ vào ngày này. Vui lòng chọn ngày khác hoặc bác sĩ khác.
                </Text>
              </View>
            ) : (
              <View style={styles.slotGrid}>
                {slots.map((s) => {
                  const isSelected = selectedSlotId === s.slotId;
                  const timeText = formatSlotRange(s.slotStartTime, s.slotEndTime);
                  return (
                    <TouchableOpacity
                      key={s.slotId}
                      style={[styles.slotItem, isSelected && styles.slotItemActive]}
                      onPress={() => setSelectedSlotId(s.slotId)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.slotText, isSelected && styles.slotTextActive]}>{timeText}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* BOOKING SUMMARY & CONFIRM BUTTON */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Bác sĩ phụ trách:</Text>
                <Text style={styles.summaryVal}>
                  {selectedDoctorObj ? formatDoctorDisplayName(selectedDoctorObj) : 'Chưa chọn'}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Thời gian khám:</Text>
                <Text style={styles.summaryVal}>
                  {selectedSlotObj
                    ? `${formatSlotRange(selectedSlotObj.slotStartTime, selectedSlotObj.slotEndTime)} • ${selectedDate}`
                    : 'Chưa chọn giờ'}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Loại hình khám:</Text>
                <Text style={styles.summaryVal}>
                  {serviceLevel === 'vip' ? 'Khám VIP Tim Mạch (Ưu tiên)' : 'Khám Tiêu Chuẩn'}
                </Text>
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
                <Ionicons name="shield-checkmark" size={18} color="#ffffff" style={{ marginRight: 8 }} />
              )}
              <Text style={styles.confirmBtnText}>
                {isSubmitting ? 'ĐANG XỬ LÝ ĐẶT HẸN...' : 'XÁC NHẬN ĐẶT HẸN KHÁM'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
      {/* ======================================================== */}
      {/* MODAL: CHI TIẾT LỊCH HẸN & HỒ SƠ BỆNH NHÂN ĐẦY ĐỦ         */}
      {/* ======================================================== */}
      <Modal
        visible={!!selectedAppointmentDetail}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedAppointmentDetail(null)}
      >
        {selectedAppointmentDetail && (
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              {/* Header */}
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <View style={styles.modalHeaderTagRow}>
                    <Text style={styles.modalHeaderTitle}>Chi Tiết Lịch Hẹn</Text>
                    <View style={styles.modalChannelChip}>
                      <Text style={styles.modalChannelChipText}>
                        {selectedAppointmentDetail.bookingChannel === 'online' ? 'Đặt Online' : 'Tại quầy'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.modalHeaderSub}>
                    Mã lịch hẹn: #{selectedAppointmentDetail.appointmentCode || selectedAppointmentDetail.appointmentId.slice(0, 8)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setSelectedAppointmentDetail(null)}
                >
                  <Ionicons name="close" size={20} color="#ffffff" />
                </TouchableOpacity>
              </View>

              {/* Scroll Content */}
              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                {/* Banner: Status & Queue */}
                <View style={styles.modalBanner}>
                  <View>
                    <Text style={styles.modalBannerLabel}>TRẠNG THÁI LỊCH HẸN</Text>
                    <View style={{ marginTop: 6 }}>
                      {renderStatusBadge(selectedAppointmentDetail.status)}
                    </View>
                  </View>
                  {selectedAppointmentDetail.queueTicket && (
                    <View style={styles.modalQueueBox}>
                      <Ionicons name="ticket" size={20} color="#0f766e" />
                      <View>
                        <Text style={styles.modalQueueLabel}>Số Phiếu Khám</Text>
                        <Text style={styles.modalQueueNum}>
                          {selectedAppointmentDetail.queueTicket.ticketPrefix ||
                            (selectedAppointmentDetail.bookingChannel === 'at_hospital' ? 'B' : 'A')}
                          {String(selectedAppointmentDetail.queueTicket.ticketNumber || 1).padStart(3, '0')}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>

                {/* Khối 1: Thông tin bệnh nhân */}
                <View style={styles.modalSectionCard}>
                  <View style={styles.modalSectionHeader}>
                    <Ionicons name="person" size={16} color="#0052cc" />
                    <Text style={styles.modalSectionTitle}>Thông Tin Bệnh Nhân Tiếp Nhận</Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Họ và tên:</Text>
                    <Text style={styles.modalDetailValueBold}>
                      {selectedAppointmentDetail.patient?.fullName || user?.fullName || '---'}
                    </Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Mã hồ sơ BN:</Text>
                    <Text style={[styles.modalDetailValueBold, { color: '#0052cc' }]}>
                      {selectedAppointmentDetail.patient?.patientCode || '---'}
                    </Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Số điện thoại:</Text>
                    <Text style={styles.modalDetailValue}>
                      {selectedAppointmentDetail.patient?.phoneNumber || user?.phoneNumber || 'Chưa cập nhật'}
                    </Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Số CCCD / Định danh:</Text>
                    <Text style={styles.modalDetailValue}>
                      {selectedAppointmentDetail.patient?.identityNumber || 'Chưa cập nhật'}
                    </Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Ngày sinh:</Text>
                    <Text style={styles.modalDetailValue}>
                      {formatDateVN(selectedAppointmentDetail.patient?.dateOfBirth)}
                    </Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Giới tính:</Text>
                    <Text style={styles.modalDetailValue}>
                      {formatGenderVN(selectedAppointmentDetail.patient?.gender)}
                    </Text>
                  </View>

                  {selectedAppointmentDetail.patient?.insuranceNumber ? (
                    <View style={styles.modalDetailRow}>
                      <Text style={styles.modalDetailLabel}>Thẻ BHYT:</Text>
                      <Text style={styles.modalDetailValue}>
                        {selectedAppointmentDetail.patient.insuranceNumber}
                      </Text>
                    </View>
                  ) : null}

                  {selectedAppointmentDetail.patient?.address ? (
                    <View style={styles.modalDetailRow}>
                      <Text style={styles.modalDetailLabel}>Địa chỉ:</Text>
                      <Text style={styles.modalDetailValue}>
                        {selectedAppointmentDetail.patient.address}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Khối 2: Bác sĩ phụ trách */}
                <View style={styles.modalSectionCard}>
                  <View style={styles.modalSectionHeader}>
                    <Ionicons name="medkit" size={16} color="#0052cc" />
                    <Text style={styles.modalSectionTitle}>Bác Sĩ Phụ Trách</Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Bác sĩ khám:</Text>
                    <Text style={styles.modalDetailValueBold}>
                      {formatDoctorDisplayName(selectedAppointmentDetail.doctor)}
                    </Text>
                  </View>
                </View>

                {/* Khối 3: Thời gian khám */}
                <View style={styles.modalSectionCard}>
                  <View style={styles.modalSectionHeader}>
                    <Ionicons name="calendar" size={16} color="#0d9488" />
                    <Text style={styles.modalSectionTitle}>Thời Gian & Đăng Ký</Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Ngày hẹn:</Text>
                    <Text style={styles.modalDetailValueBold}>
                      {selectedAppointmentDetail.appointmentDate
                        ? new Date(selectedAppointmentDetail.appointmentDate).toLocaleDateString('vi-VN', {
                            weekday: 'long',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })
                        : 'Chưa cập nhật'}
                    </Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Khung giờ:</Text>
                    <Text style={[styles.modalDetailValueBold, { color: '#0052cc' }]}>
                      {selectedAppointmentDetail.slot
                        ? formatSlotRange(selectedAppointmentDetail.slot.slotStartTime, selectedAppointmentDetail.slot.slotEndTime)
                        : formatSlotTime(selectedAppointmentDetail.appointmentTime)}
                    </Text>
                  </View>

                  <View style={styles.modalDetailRow}>
                    <Text style={styles.modalDetailLabel}>Kênh tiếp nhận:</Text>
                    <Text style={styles.modalDetailValue}>
                      {selectedAppointmentDetail.bookingChannel === 'online' ? 'Đặt Online' : 'Tại quầy tiếp đón'}
                    </Text>
                  </View>

                  {selectedAppointmentDetail.reasonForVisit ? (
                    <View style={[styles.modalDetailRow, { flexDirection: 'column', alignItems: 'flex-start', gap: 4 }]}>
                      <Text style={styles.modalDetailLabel}>Lý do khám / Triệu chứng:</Text>
                      <View style={styles.modalReasonBox}>
                        <Text style={styles.modalReasonText}>
                          {selectedAppointmentDetail.reasonForVisit}
                        </Text>
                      </View>
                    </View>
                  ) : null}
                </View>
              </ScrollView>

              {/* Footer */}
              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.modalFooterCloseBtn}
                  onPress={() => setSelectedAppointmentDetail(null)}
                >
                  <Text style={styles.modalFooterCloseText}>Đóng</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalFooterGuideBtn}
                  onPress={() =>
                    Alert.alert(
                      'Địa chỉ phòng khám',
                      'Phòng khám Tim Mạch 4AM Healthcare\n📍 268 Lý Thường Kiệt, Phường 14, Quận 10, TP.HCM\n☎️ Hotline: 1900 1999'
                    )
                  }
                >
                  <Ionicons name="navigate-outline" size={15} color="#0052cc" />
                  <Text style={styles.modalFooterGuideText}>Chỉ đường</Text>
                </TouchableOpacity>

                {(selectedAppointmentDetail.status === 'pending' || selectedAppointmentDetail.status === 'confirmed') && (
                  <TouchableOpacity
                    style={styles.modalFooterCancelBtn}
                    onPress={() => {
                      const appt = selectedAppointmentDetail;
                      setSelectedAppointmentDetail(null);
                      handleCancelAppointment(appt);
                    }}
                  >
                    <Ionicons name="close-circle-outline" size={14} color="#e11d48" />
                    <Text style={styles.modalFooterCancelText}>Hủy lịch</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        )}
      </Modal>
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
    fontSize: 10,
    fontWeight: '800',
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
  /* Segmented Tab Bar */
  tabBarContainer: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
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
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  segmentBtnTextActive: {
    color: '#0052cc',
    fontWeight: '800',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 80,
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
    backgroundColor: '#0052cc',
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
  ticketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  ticketBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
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
    color: '#0052cc',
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
    color: '#0052cc',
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
    color: '#0052cc',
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
    color: '#0052cc',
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
    color: '#0052cc',
  },

  /* Banners */
  quickBookBanner: {
    backgroundColor: '#0052cc',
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

  /* Step Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  stepNumCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0052cc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  sectionHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },

  /* Patient Chips */
  patientScroll: {
    gap: 10,
    paddingVertical: 2,
  },
  patientChipCard: {
    width: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  patientChipCardActive: {
    borderColor: '#0052cc',
    backgroundColor: '#eff6ff',
  },
  patientChipAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientChipAvatarActive: {
    backgroundColor: '#0052cc',
  },
  patientChipName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  patientChipNameActive: {
    color: '#0052cc',
  },
  singlePatientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#0052cc',
    gap: 12,
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  singlePatientAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  singlePatientName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  singlePatientBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  singlePatientBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#15803d',
  },
  singlePatientCode: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 2,
  },
  singlePatientSub: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  singlePatientCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#0052cc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userProfileFallbackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#0052cc',
    gap: 10,
  },
  patientAvatarBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  patientSub: {
    fontSize: 11,
    color: '#64748b',
  },
  activeCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0052cc',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Input Card */
  inputCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  textArea: {
    fontSize: 12.5,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
    minHeight: 65,
    textAlignVertical: 'top',
  },
  quickSymptomHeading: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 10,
    marginBottom: 6,
  },
  quickSymptomWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickSymptomChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  quickSymptomText: {
    fontSize: 10.5,
    color: '#334155',
    fontWeight: '600',
  },

  /* Service Level Toggle */
  serviceLevelRow: {
    flexDirection: 'row',
    gap: 10,
  },
  serviceLevelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  serviceLevelBtnActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#0052cc',
  },
  serviceLevelText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748b',
  },
  serviceLevelTextActive: {
    color: '#0052cc',
  },

  /* Specialization Pills */
  specFilterScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  specPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  specPillActive: {
    backgroundColor: '#0052cc',
    borderColor: '#0052cc',
  },
  specPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  specPillTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },

  /* Doctors Grid */
  doctorGrid: {
    gap: 10,
  },
  doctorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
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
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docAvatarSelected: {
    backgroundColor: '#0052cc',
  },
  docName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  docNameActive: {
    color: '#0052cc',
  },
  docSpecialty: {
    fontSize: 11.5,
    color: '#0284c7',
    fontWeight: '600',
    marginTop: 1,
  },
  docCodeText: {
    fontSize: 10.5,
    color: '#94a3b8',
    marginTop: 1,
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
    borderColor: '#0052cc',
  },
  docRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0052cc',
  },
  emptyDoctorBox: {
    padding: 20,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    alignItems: 'center',
  },
  emptyDoctorText: {
    fontSize: 12,
    color: '#64748b',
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
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    gap: 2,
  },
  dateCardActive: {
    backgroundColor: '#0052cc',
    borderColor: '#0052cc',
  },
  dateCardDay: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  dateCardDayActive: {
    color: '#bfdbfe',
  },
  dateCardNum: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  dateCardNumActive: {
    color: '#ffffff',
  },

  /* Time Slots */
  emptySlotBox: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptySlotText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 16,
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotItem: {
    width: '31%',
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotItemActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#0052cc',
  },
  slotText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
  slotTextActive: {
    color: '#0052cc',
    fontWeight: '800',
  },

  /* Summary Card */
  summaryCard: {
    backgroundColor: '#f1f5f9',
    borderRadius: 16,
    padding: 14,
    gap: 6,
    marginTop: 6,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 11.5,
    color: '#64748b',
  },
  summaryVal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },

  /* Confirm Button */
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0052cc',
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 3,
  },
  confirmBtnDisabled: {
    backgroundColor: '#94a3b8',
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },

  doctorHeaderRow: {
    marginBottom: 2,
  },
  doctorSectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0052cc',
    letterSpacing: 0.5,
  },
  patientProfileBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  patientProfileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#edf2f7',
  },
  patientProfileTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  patientProfileTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#334155',
    letterSpacing: 0.4,
  },
  channelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  channelBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0052cc',
  },
  patientInfoGrid: {
    gap: 4,
  },
  patientInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  patientInfoLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '500',
    marginBottom: 1,
  },
  patientInfoName: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  patientInfoCode: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0052cc',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  patientInfoValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1e293b',
  },
  queueTicketCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    padding: 8,
    backgroundColor: '#ccfbf1',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#99f6e4',
  },
  queueTicketSmall: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0f766e',
    letterSpacing: 0.4,
  },
  queueTicketNumber: {
    fontSize: 15,
    fontWeight: '900',
    color: '#115e59',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  queueTicketStatusBadge: {
    backgroundColor: '#0f766e',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  queueTicketStatusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
  },
  detailBtn: {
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
  detailBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0052cc',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
    paddingBottom: Platform.OS === 'ios' ? 30 : 20,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  modalHeaderTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  modalChannelChip: {
    backgroundColor: 'rgba(59, 130, 246, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.4)',
  },
  modalChannelChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#93c5fd',
  },
  modalHeaderSub: {
    fontSize: 11.5,
    color: '#94a3b8',
    marginTop: 4,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  modalBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
  },
  modalBannerLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  modalQueueBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ccfbf1',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#99f6e4',
  },
  modalQueueLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0f766e',
  },
  modalQueueNum: {
    fontSize: 16,
    fontWeight: '900',
    color: '#115e59',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  modalSectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
    gap: 8,
  },
  modalSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalSectionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  modalDetailLabel: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '500',
  },
  modalDetailValue: {
    fontSize: 12,
    color: '#1e293b',
    fontWeight: '600',
  },
  modalDetailValueBold: {
    fontSize: 12.5,
    color: '#0f172a',
    fontWeight: '800',
  },
  modalReasonBox: {
    width: '100%',
    backgroundColor: '#f0f9ff',
    padding: 10,
    borderRadius: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#e0f2fe',
  },
  modalReasonText: {
    fontSize: 12,
    color: '#0369a1',
    lineHeight: 18,
    fontWeight: '500',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    backgroundColor: '#ffffff',
  },
  modalFooterCloseBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFooterCloseText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  modalFooterGuideBtn: {
    flex: 1.2,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFooterGuideText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0052cc',
  },
  modalFooterCancelBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFooterCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#e11d48',
  },

});
