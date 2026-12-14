import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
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
  StatusBar,
  Alert,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  appointmentService,
  type AppointmentItem,
  type AppointmentSlotResponse,
} from '@/services/appointment.service';
import { HospitalGlassCard } from '@/components/patient/HospitalGlassCard';

interface RescheduleAppointmentModalProps {
  visible: boolean;
  appointment: AppointmentItem | null;
  onClose: () => void;
  onRescheduled: (updated: AppointmentItem) => void;
}

export const formatIsoDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatDisplayDate = (iso: string): string => {
  const clean = iso.split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const formatSlotTime = (raw?: string): string => {
  if (!raw) return '--:--';
  if (raw.includes('T')) {
    const dt = new Date(raw);
    if (!Number.isNaN(dt.getTime())) {
      return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    }
  }
  return raw.slice(0, 5);
};

export const RescheduleAppointmentModal = memo(function RescheduleAppointmentModal({
  visible,
  appointment,
  onClose,
  onRescheduled,
}: RescheduleAppointmentModalProps) {
  const quickDates = useMemo(() => {
    const base = new Date();
    return [1, 2, 3, 7].map((offset) => {
      const d = new Date(base);
      d.setDate(base.getDate() + offset);
      const iso = formatIsoDate(d);
      return {
        iso,
        label: `+${offset} ngày (${formatDisplayDate(iso).slice(0, 5)})`,
      };
    });
  }, []);

  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState<AppointmentSlotResponse[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSlots = useCallback(async (doctorId: string, dateStr: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      setSlots([]);
      return;
    }
    setIsLoadingSlots(true);
    setErrorMsg(null);
    try {
      const data = await appointmentService.getFreeSlots(doctorId, dateStr);
      const freeOnly = Array.isArray(data)
        ? data.filter((s) => s.status === 'free' || s.bookedCount < s.capacity)
        : [];
      setSlots(freeOnly);
    } catch (err: any) {
      setSlots([]);
      setErrorMsg(err?.message || 'Không thể tải khung giờ trống của bác sĩ.');
    } finally {
      setIsLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (visible && appointment) {
      const initialDate =
        appointment.appointmentDate?.split('T')[0] || quickDates[0]?.iso || '';
      setSelectedDate(initialDate);
      setSelectedSlotId(null);
      setReason('');
      setErrorMsg(null);
      if (appointment.doctorId && initialDate) {
        loadSlots(appointment.doctorId, initialDate);
      }
    }
  }, [visible, appointment, quickDates, loadSlots]);

  const handleDateChange = useCallback(
    (dateStr: string) => {
      setSelectedDate(dateStr);
      setSelectedSlotId(null);
      if (appointment?.doctorId && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        loadSlots(appointment.doctorId, dateStr);
      }
    },
    [appointment?.doctorId, loadSlots]
  );

  const handleSubmit = useCallback(async () => {
    if (!appointment || isSubmitting) return;
    if (!selectedSlotId) {
      setErrorMsg('Vui lòng chọn một khung giờ khám còn trống.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const updated = await appointmentService.rescheduleAppointment(
        appointment.appointmentId,
        {
          slotId: selectedSlotId,
          reason: reason.trim() || undefined,
        }
      );
      onRescheduled(updated);
      onClose();
      Alert.alert(
        'Đổi lịch thành công',
        `Lịch hẹn ${updated.appointmentCode} đã được chuyển sang ngày ${formatDisplayDate(
          updated.appointmentDate
        )}.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể đổi lịch hẹn lúc này.');
    } finally {
      setIsSubmitting(false);
    }
  }, [appointment, isSubmitting, selectedSlotId, reason, onRescheduled, onClose]);

  return (
    <Modal
      visible={visible}
      presentationStyle="pageSheet"
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>Đổi lịch tái khám</Text>
            <Text style={styles.headerSubtitle}>
              {appointment
                ? `${appointment.appointmentCode} • ${appointment.doctor?.fullName || 'Bác sĩ phụ trách'}`
                : ''}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, pressed ? styles.pressed : null]}
            accessibilityRole="button"
          >
            <Ionicons name="close" size={20} color="#1e293b" />
          </Pressable>
        </View>

        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
        >
          <HospitalGlassCard style={styles.card}>
            <Text style={styles.label}>Chọn nhanh ngày mới</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickDatesRow}
            >
              {quickDates.map((d) => {
                const active = selectedDate === d.iso;
                return (
                  <Pressable
                    key={d.iso}
                    onPress={() => handleDateChange(d.iso)}
                    style={({ pressed }) => [
                      styles.dateChip,
                      active ? styles.dateChipActive : null,
                      pressed ? styles.pressed : null,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.dateChipText,
                        active ? styles.dateChipTextActive : null,
                      ]}
                    >
                      {d.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>Hoặc nhập ngày (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={selectedDate}
              onChangeText={handleDateChange}
              placeholder="Ví dụ: 2026-12-05"
              placeholderTextColor="#94a3b8"
              maxLength={10}
            />
          </HospitalGlassCard>

          <HospitalGlassCard style={styles.card}>
            <Text style={styles.label}>Khung giờ còn trống</Text>
            {isLoadingSlots ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator size="small" color="#0052cc" />
                <Text style={styles.loadingText}>Đang tải lịch bác sĩ...</Text>
              </View>
            ) : slots.length === 0 ? (
              <Text style={styles.emptySlots}>
                Không có khung giờ trống trong ngày này. Vui lòng chọn ngày khác.
              </Text>
            ) : (
              <View style={styles.slotsGrid}>
                {slots.map((slot) => {
                  const active = selectedSlotId === slot.slotId;
                  return (
                    <Pressable
                      key={slot.slotId}
                      onPress={() => {
                        setSelectedSlotId(slot.slotId);
                        setErrorMsg(null);
                      }}
                      style={({ pressed }) => [
                        styles.slotChip,
                        active ? styles.slotChipActive : null,
                        pressed ? styles.pressed : null,
                      ]}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          styles.slotChipText,
                          active ? styles.slotChipTextActive : null,
                        ]}
                      >
                        {formatSlotTime(slot.slotStartTime)} -{' '}
                        {formatSlotTime(slot.slotEndTime)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </HospitalGlassCard>

          <HospitalGlassCard style={styles.card}>
            <Text style={styles.label}>Lý do đổi lịch (tuỳ chọn)</Text>
            <TextInput
              style={styles.input}
              value={reason}
              onChangeText={setReason}
              placeholder="Ví dụ: Bận công tác, xin dời sang hôm khác"
              placeholderTextColor="#94a3b8"
              maxLength={255}
            />
          </HospitalGlassCard>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color="#dc2626" />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            disabled={isSubmitting || !selectedSlotId}
            style={({ pressed }) => [
              styles.submitBtn,
              (isSubmitting || !selectedSlotId) ? styles.disabledBtn : null,
              pressed ? styles.pressed : null,
            ]}
            accessibilityRole="button"
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="calendar-outline" size={18} color="#ffffff" />
                <Text style={styles.submitBtnText}>Xác nhận đổi lịch</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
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
  headerTitleWrap: { flex: 1, paddingRight: 12 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  headerSubtitle: { fontSize: 13, color: '#64748b', marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.78 },
  scrollBody: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { padding: 16, gap: 10 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155' },
  quickDatesRow: { gap: 8, paddingVertical: 4 },
  dateChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  dateChipActive: { backgroundColor: '#0052cc', borderColor: '#0052cc' },
  dateChipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  dateChipTextActive: { color: '#ffffff' },
  input: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#0f172a',
  },
  loadingWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  loadingText: { fontSize: 13, color: '#0052cc' },
  emptySlots: { fontSize: 13, color: '#64748b', lineHeight: 19 },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  slotChipActive: { backgroundColor: '#0052cc', borderColor: '#0052cc' },
  slotChipText: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  slotChipTextActive: { color: '#ffffff' },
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
  errorText: { flex: 1, fontSize: 13, color: '#b91c1c' },
  submitBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#0052cc',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disabledBtn: { opacity: 0.55 },
  submitBtnText: { fontSize: 15, fontWeight: '700', color: '#ffffff' },
});
