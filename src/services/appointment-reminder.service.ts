import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { AppointmentItem } from './appointment.service';
import {
  REMINDER_LEAD_MS,
  parseAppointmentStartDate,
  computeReminderDate,
} from '@/utils/clinical-pure';

export { REMINDER_LEAD_MS, parseAppointmentStartDate, computeReminderDate };

export const REMINDER_CHANNEL_ID = 'appointment-reminders';
export const REMINDER_ID_PREFIX = 'appt-reminder-';
const ACTIVE_REMINDER_STATUSES = new Set(['confirmed', 'pending']);

let isHandlerInitialized = false;
let syncQueue: Promise<void> = Promise.resolve();

const formatDoctorName = (doctor?: AppointmentItem['doctor']): string => {
  if (!doctor?.fullName) return 'bác sĩ';
  const fullName = doctor.fullName.trim();
  if (/^(BS|TS|PGS|ThS|Bác sĩ)/i.test(fullName)) return fullName;
  if (doctor.title?.trim()) {
    return `${doctor.title.trim().replace(/\.+$/, '')} ${fullName}`;
  }
  return `BS. ${fullName}`;
};

export async function initAppointmentNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;

  if (!isHandlerInitialized) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    isHandlerInitialized = true;
  }

  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
        name: 'Nhắc lịch khám',
        description: 'Thông báo nhắc trước giờ khám 1 tiếng',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250, 200, 250],
        lightColor: '#005284',
      });
    } catch (err) {
      console.warn('[Reminder] Không thể tạo notification channel:', err);
    }
  }
}

async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    if (existing.canAskAgain === false) return false;

    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch (err) {
    console.warn('[Reminder] Không thể kiểm tra quyền thông báo:', err);
    return false;
  }
}

async function runSyncAppointmentReminders(appointments: AppointmentItem[]): Promise<void> {
  if (Platform.OS === 'web') return;

  await initAppointmentNotifications();

  const desired = new Map<
    string,
    { appt: AppointmentItem; reminderDate: Date; timeLabel: string }
  >();
  const nowMs = Date.now();

  for (const appt of appointments) {
    if (!appt?.appointmentId || !ACTIVE_REMINDER_STATUSES.has(appt.status)) continue;

    const startTime = appt.slot?.slotStartTime || appt.appointmentTime;
    const startDate = parseAppointmentStartDate(appt.appointmentDate, startTime);
    if (!startDate) continue;

    const reminderDate = computeReminderDate(startDate, nowMs);
    if (!reminderDate) continue;

    const hh = String(startDate.getHours()).padStart(2, '0');
    const mm = String(startDate.getMinutes()).padStart(2, '0');
    desired.set(`${REMINDER_ID_PREFIX}${appt.appointmentId}`, {
      appt,
      reminderDate,
      timeLabel: `${hh}:${mm}`,
    });
  }

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const existingMap = new Map<string, number>();

  for (const item of scheduled) {
    if (!item.identifier.startsWith(REMINDER_ID_PREFIX)) continue;
    const prevTriggerMs = Number(item.content?.data?.triggerMs ?? 0);
    const target = desired.get(item.identifier);

    // Cancel if appointment was cancelled/completed/past or rescheduled to another time
    if (!target || prevTriggerMs !== target.reminderDate.getTime()) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
    } else {
      existingMap.set(item.identifier, prevTriggerMs);
    }
  }

  if (desired.size === 0) return;

  const granted = await ensureNotificationPermission();
  if (!granted) return;

  for (const [identifier, { appt, reminderDate, timeLabel }] of desired.entries()) {
    if (existingMap.has(identifier)) continue;

    const doctorName = formatDoctorName(appt.doctor);
    const codeSuffix = appt.appointmentCode ? ` (#${appt.appointmentCode})` : '';

    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: 'Sắp đến giờ khám sau 1 tiếng',
        body: `Bạn có lịch khám lúc ${timeLabel} với ${doctorName}${codeSuffix}. Vui lòng đến sớm 10–15 phút.`,
        sound: 'default',
        data: {
          type: 'appointment_reminder',
          appointmentId: appt.appointmentId,
          triggerMs: reminderDate.getTime(),
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminderDate,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  }
}

/**
 * Sync local 1-hour-before reminders for all upcoming confirmed/pending appointments.
 * Serialized so concurrent screen refreshes never race.
 */
export function syncAppointmentReminders(appointments: AppointmentItem[]): Promise<void> {
  syncQueue = syncQueue
    .then(() => runSyncAppointmentReminders(appointments))
    .catch((err) => {
      console.warn('[Reminder] Lỗi đồng bộ thông báo nhắc lịch:', err);
    });
  return syncQueue;
}

export async function clearAllAppointmentReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const reminderIds = scheduled
      .filter((item) => item.identifier.startsWith(REMINDER_ID_PREFIX))
      .map((item) => item.identifier);
    await Promise.all(
      reminderIds.map((id) =>
        Notifications.cancelScheduledNotificationAsync(id).catch(() => {})
      )
    );
  } catch (err) {
    console.warn('[Reminder] Không thể xóa thông báo nhắc lịch:', err);
  }
}
