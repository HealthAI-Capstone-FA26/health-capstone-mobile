import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TextInput,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';
import {
  appointmentService,
  type AppointmentItem,
  type AppointmentSlotResponse,
} from '@/services/appointment.service';
import { isoToDmyDate, dmyToIsoDate } from '../patient/patient-utils';

interface RescheduleAppointmentModalProps {
  visible: boolean;
  appointment: AppointmentItem | null;
  onClose: () => void;
  onRescheduled: (updated: AppointmentItem) => void;
}

const QUICK_REASONS = [
  'Bận công tác',
  'Có việc gia đình',
  'Muốn đổi khung giờ khác',
];

const DAY_NAMES = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export const formatIsoDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatDisplayDate = (iso?: string | null): string => {
  if (!iso) return '--/--/----';
  const clean = iso.split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

// Backend lưu slotStartTime/slotEndTime theo UTC wall-clock (08:00Z = 08:00 giờ phòng khám)
const formatSlotTime = (raw?: string | null): string => {
  if (!raw) return '--:--';
  if (raw.includes('T')) {
    const dt = new Date(raw);
    if (!Number.isNaN(dt.getTime())) {
      return `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')}`;
    }
  }
  return raw.slice(0, 5);
};

const isSlotPassed = (slotStartTime?: string | null, dateStr?: string | null): boolean => {
  if (!slotStartTime || !dateStr) return false;
  const todayStr = formatIsoDate(new Date());
  if (dateStr < todayStr) return true;
  if (dateStr > todayStr) return false;
  const dt = new Date(slotStartTime);
  if (Number.isNaN(dt.getTime())) return false;
  const now = new Date();
  return dt.getUTCHours() * 60 + dt.getUTCMinutes() <= now.getHours() * 60 + now.getMinutes();
};

export const RescheduleAppointmentModal = memo(function RescheduleAppointmentModal({
  visible,
  appointment,
  onClose,
  onRescheduled,
}: RescheduleAppointmentModalProps) {
  const insets = useSafeAreaInsets();
  const { showSuccessModal } = useAuth();
  const loadSeqRef = useRef(0);

  const upcomingDays = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const iso = formatIsoDate(d);
      return {
        iso,
        dayLabel: i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : DAY_NAMES[d.getDay()],
        dateShort: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
      };
    });
  }, []);

  const [selectedDate, setSelectedDate] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [slots, setSlots] = useState<AppointmentSlotResponse[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const doctorId = appointment?.doctorId || appointment?.doctor?.doctorId || '';

  const loadSlots = useCallback(async (targetDoctorId: string, dateStr: string) => {
    const seq = ++loadSeqRef.current;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      setSlots([]);
      setIsLoadingSlots(false);
      return;
    }
    const todayStr = formatIsoDate(new Date());
    if (dateStr < todayStr) {
      setSlots([]);
      setIsLoadingSlots(false);
      setErrorMsg('Ngày hẹn mới phải từ hôm nay trở đi.');
      return;
    }

    setIsLoadingSlots(true);
    setErrorMsg(null);
    try {
      const data = await appointmentService.getFreeSlots(targetDoctorId, dateStr);
      if (seq !== loadSeqRef.current) return;
      const freeOnly = Array.isArray(data)
        ? data.filter((s) => s.status === 'free' || s.bookedCount < s.capacity)
        : [];
      setSlots(freeOnly);
    } catch (err: any) {
      if (seq !== loadSeqRef.current) return;
      setSlots([]);
      setErrorMsg(err?.message || 'Không thể tải khung giờ trống của bác sĩ.');
    } finally {
      if (seq === loadSeqRef.current) {
        setIsLoadingSlots(false);
      }
    }
  }, []);

  useEffect(() => {
    if (visible && appointment) {
      const todayStr = formatIsoDate(new Date());
      const rawDate = appointment.appointmentDate?.split('T')[0] || todayStr;
      const initialDate = rawDate < todayStr ? todayStr : rawDate;
      setSelectedDate(initialDate);
      setDateInput(isoToDmyDate(initialDate));
      setSelectedSlotId(null);
      setReason('');
      setErrorMsg(null);
      if (doctorId) {
        loadSlots(doctorId, initialDate);
      }
    }
  }, [visible, appointment, doctorId, loadSlots]);

  const handleDateChange = useCallback(
    (dateStr: string) => {
      setSelectedDate(dateStr);
      setDateInput(isoToDmyDate(dateStr));
      setSelectedSlotId(null);
      setErrorMsg(null);
      if (doctorId && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        loadSlots(doctorId, dateStr);
      }
    },
    [doctorId, loadSlots]
  );

  const handleManualDateChange = useCallback(
    (raw: string) => {
      setDateInput(raw);
      setSelectedSlotId(null);
      setErrorMsg(null);
      const iso = dmyToIsoDate(raw);
      if (iso) {
        setSelectedDate(iso);
        if (doctorId) {
          loadSlots(doctorId, iso);
        }
      }
    },
    [doctorId, loadSlots]
  );

  const handleSubmit = useCallback(async () => {
    if (!appointment || isSubmitting) return;
    const todayStr = formatIsoDate(new Date());
    const parsedIso = dmyToIsoDate(dateInput);
    if (!parsedIso || parsedIso !== selectedDate) {
      setErrorMsg('Vui lòng nhập đúng định dạng ngày DD-MM-YYYY (VD: 30-12-2026).');
      return;
    }
    if (selectedDate < todayStr) {
      setErrorMsg('Ngày hẹn mới không thể ở trong quá khứ.');
      return;
    }
    if (!selectedSlotId) {
      setErrorMsg('Vui lòng chọn một khung giờ khám còn trống.');
      return;
    }
    const chosenSlot = slots.find((s) => s.slotId === selectedSlotId);
    if (!chosenSlot || isSlotPassed(chosenSlot.slotStartTime, selectedDate)) {
      setErrorMsg('Khung giờ bạn chọn đã qua, vui lòng chọn khung giờ khác.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const updated = await appointmentService.rescheduleAppointment(
        appointment.appointmentId,
        {
          slotId: selectedSlotId,
          appointmentDate: selectedDate,
          reason: reason.trim() || 'Bệnh nhân đổi ngày tái khám trên ứng dụng',
        }
      );
      const newSlotText = `${formatSlotTime(chosenSlot.slotStartTime)} - ${formatSlotTime(chosenSlot.slotEndTime)}`;
      onRescheduled(updated);
      onClose();
      setTimeout(() => {
        showSuccessModal({
          title: 'Đổi lịch thành công',
          message: `Lịch tái khám ${updated.appointmentCode} đã được dời sang ${newSlotText}, ngày ${formatDisplayDate(selectedDate)}.`,
          buttonLabel: 'Hoàn tất',
        });
      }, 220);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (err?.status === 409 || msg.toLowerCase().includes('đầy')) {
        setSelectedSlotId(null);
        if (doctorId) loadSlots(doctorId, selectedDate);
      }
      setErrorMsg(msg || 'Không thể đổi lịch hẹn lúc này.');
    } finally {
      setIsSubmitting(false);
    }
  }, [
    appointment,
    dateInput,
    isSubmitting,
    selectedDate,
    selectedSlotId,
    slots,
    reason,
    doctorId,
    loadSlots,
    onRescheduled,
    onClose,
    showSuccessModal,
  ]);

  const headerTopPadding = Platform.OS === 'ios' ? Math.max(insets.top, 14) : 12;
  const currentTimeText = appointment?.slot
    ? `${formatSlotTime(appointment.slot.slotStartTime)} - ${formatSlotTime(appointment.slot.slotEndTime)}`
    : formatSlotTime(appointment?.appointmentTime);
  const selectedSlotObj = slots.find((s) => s.slotId === selectedSlotId);

  return (
    <Modal
      visible={visible}
      presentationStyle="fullScreen"
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header đồng bộ */}
        <View style={[styles.header, { paddingTop: headerTopPadding }]}>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={20} color="#005284" />
          </Pressable>
          <Text style={styles.headerTitle}>Đổi Lịch Tái Khám</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollBody,
            { paddingBottom: Math.max(insets.bottom, 24) + 100 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Thẻ tóm tắt lịch hiện tại */}
          {appointment ? (
            <View style={styles.currentCard}>
              <View style={styles.currentTopRow}>
                <View style={styles.followUpBadge}>
                  <Ionicons name="repeat" size={12} color="#6d28d9" />
                  <Text style={styles.followUpBadgeText}>Lịch tái khám hiện tại</Text>
                </View>
                <Text style={styles.codeText}>#{appointment.appointmentCode}</Text>
              </View>
              <Text style={styles.doctorName}>
                {appointment.doctor?.fullName || 'Bác sĩ phụ trách'}
              </Text>
              <View style={styles.currentMetaRow}>
                <View style={styles.metaChip}>
                  <Ionicons name="calendar-outline" size={13} color="#005284" />
                  <Text style={styles.metaChipText}>
                    {formatDisplayDate(appointment.appointmentDate)}
                  </Text>
                </View>
                <View style={styles.metaChip}>
                  <Ionicons name="time-outline" size={13} color="#005284" />
                  <Text style={styles.metaChipText}>{currentTimeText}</Text>
                </View>
              </View>
            </View>
          ) : null}

          {/* Bước 1: Chọn ngày mới */}
          <View style={styles.card}>
            <View style={styles.stepRow}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>1</Text>
              </View>
              <Text style={styles.cardHeading}>Chọn ngày tái khám mới</Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.daysScroll}
            >
              {upcomingDays.map((d) => {
                const active = selectedDate === d.iso;
                return (
                  <Pressable
                    key={d.iso}
                    onPress={() => handleDateChange(d.iso)}
                    style={({ pressed }) => [
                      styles.dayCard,
                      active && styles.dayCardActive,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.dayCardSub, active && styles.dayCardTextActive]}>
                      {d.dayLabel}
                    </Text>
                    <Text style={[styles.dayCardDate, active && styles.dayCardTextActive]}>
                      {d.dateShort}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.manualDateWrap}>
              <Text style={styles.subLabel}>Hoặc nhập ngày khác (DD-MM-YYYY)</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="calendar-outline" size={16} color="#005284" />
                <TextInput
                  style={styles.input}
                  value={dateInput}
                  onChangeText={handleManualDateChange}
                  placeholder="Ví dụ: 30-12-2026"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numbers-and-punctuation"
                  maxLength={10}
                />
              </View>
            </View>
          </View>

          {/* Bước 2: Chọn khung giờ */}
          <View style={styles.card}>
            <View style={styles.stepRow}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>2</Text>
              </View>
              <Text style={styles.cardHeading}>
                Khung giờ trống ({formatDisplayDate(selectedDate)})
              </Text>
            </View>

            {isLoadingSlots ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator size="small" color="#005284" />
                <Text style={styles.loadingText}>Đang tải lịch trống của bác sĩ...</Text>
              </View>
            ) : slots.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="time-outline" size={22} color="#94a3b8" />
                <Text style={styles.emptySlots}>
                  Không có khung giờ trống trong ngày này. Hãy chọn ngày khác phía trên.
                </Text>
              </View>
            ) : (
              <View style={styles.slotsGrid}>
                {slots.map((slot) => {
                  const passed = isSlotPassed(slot.slotStartTime, selectedDate);
                  const active = selectedSlotId === slot.slotId && !passed;
                  const remaining = Math.max(0, (slot.capacity ?? 1) - (slot.bookedCount ?? 0));
                  return (
                    <Pressable
                      key={slot.slotId}
                      disabled={passed}
                      onPress={() => {
                        if (!passed) {
                          setSelectedSlotId(slot.slotId);
                          setErrorMsg(null);
                        }
                      }}
                      style={({ pressed }) => [
                        styles.slotChip,
                        active && styles.slotChipActive,
                        passed && styles.slotChipPassed,
                        pressed && !passed && styles.pressed,
                      ]}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          styles.slotChipText,
                          active && styles.slotChipTextActive,
                          passed && styles.slotChipTextPassed,
                        ]}
                      >
                        {formatSlotTime(slot.slotStartTime)} - {formatSlotTime(slot.slotEndTime)}
                      </Text>
                      <Text
                        style={[
                          styles.slotMetaText,
                          active && styles.slotChipTextActive,
                          passed && styles.slotChipTextPassed,
                        ]}
                      >
                        {passed ? 'Hết giờ' : `Còn ${remaining} chỗ`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Bước 3: Lý do đổi lịch */}
          <View style={styles.card}>
            <View style={styles.stepRow}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>3</Text>
              </View>
              <Text style={styles.cardHeading}>Lý do đổi lịch (tuỳ chọn)</Text>
            </View>

            <View style={styles.quickReasonRow}>
              {QUICK_REASONS.map((item) => {
                const active = reason === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setReason(active ? '' : item)}
                    style={({ pressed }) => [
                      styles.reasonChip,
                      active && styles.reasonChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.reasonChipText, active && styles.reasonChipTextActive]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.inputWrap}>
              <Ionicons name="create-outline" size={16} color="#64748b" />
              <TextInput
                style={styles.input}
                value={reason}
                onChangeText={setReason}
                placeholder="Nhập lý do khác nếu cần..."
                placeholderTextColor="#94a3b8"
                maxLength={255}
              />
            </View>
          </View>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={17} color="#dc2626" />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            disabled={isSubmitting || !selectedSlotId}
            style={({ pressed }) => [
              styles.submitBtn,
              (isSubmitting || !selectedSlotId) && styles.disabledBtn,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={19} color="#ffffff" />
                <Text style={styles.submitBtnText}>
                  {selectedSlotObj
                    ? `Xác nhận dời sang ${formatSlotTime(selectedSlotObj.slotStartTime)}, ${formatDisplayDate(selectedDate).slice(0, 5)}`
                    : 'Xác nhận đổi lịch'}
                </Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15, 23, 42, 0.08)',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  headerSpacer: { width: 38 },
  pressed: { opacity: 0.78 },
  scrollView: { flex: 1 },
  scrollBody: { padding: 14, gap: 12 },
  currentCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(109, 40, 217, 0.22)',
    gap: 8,
  },
  currentTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  followUpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f5f3ff',
    borderWidth: 1,
    borderColor: '#ddd6fe',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  followUpBadgeText: { fontSize: 11.5, fontWeight: '700', color: '#6d28d9' },
  codeText: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  doctorName: { fontSize: 15.5, fontWeight: '800', color: '#0f172a' },
  currentMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  metaChipText: { fontSize: 12.5, fontWeight: '700', color: '#005284' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.12)',
    gap: 10,
  },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#005284',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: { fontSize: 12, fontWeight: '800', color: '#ffffff' },
  cardHeading: { fontSize: 14.5, fontWeight: '800', color: '#0f172a' },
  daysScroll: { gap: 8, paddingVertical: 2 },
  dayCard: {
    width: 68,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.12)',
    alignItems: 'center',
    gap: 3,
  },
  dayCardActive: { backgroundColor: '#005284', borderColor: '#005284' },
  dayCardSub: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  dayCardDate: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  dayCardTextActive: { color: '#ffffff' },
  manualDateWrap: { gap: 6, marginTop: 2 },
  subLabel: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  inputWrap: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.14)',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  input: { flex: 1, fontSize: 14.5, color: '#0f172a', paddingVertical: 0 },
  loadingWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  loadingText: { fontSize: 13, color: '#005284', fontWeight: '600' },
  emptyBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  emptySlots: { fontSize: 12.5, color: '#64748b', textAlign: 'center', lineHeight: 18 },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: {
    width: '48%',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1.2,
    borderColor: 'rgba(15, 23, 42, 0.14)',
    alignItems: 'center',
    gap: 2,
  },
  slotChipActive: { backgroundColor: '#005284', borderColor: '#005284' },
  slotChipPassed: { backgroundColor: '#f1f5f9', borderColor: '#e2e8f0', opacity: 0.6 },
  slotChipText: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  slotChipTextActive: { color: '#ffffff' },
  slotChipTextPassed: { color: '#94a3b8', textDecorationLine: 'line-through' },
  slotMetaText: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  quickReasonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  reasonChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  reasonChipActive: { backgroundColor: '#eff6ff', borderColor: '#93c5fd' },
  reasonChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  reasonChipTextActive: { color: '#005284', fontWeight: '700' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: 12,
    borderRadius: 12,
  },
  errorText: { flex: 1, fontSize: 12.5, lineHeight: 18, color: '#b91c1c' },
  submitBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#005284',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disabledBtn: { opacity: 0.5 },
  submitBtnText: { fontSize: 14.5, fontWeight: '800', color: '#ffffff' },
});
