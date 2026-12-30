export type AllergyGroupKey = 'DRUG' | 'FOOD' | 'ENVIRONMENT' | 'OTHER';
export type AllergyGroups = Record<AllergyGroupKey, string[]>;

const ALLERGY_GROUP_ORDER: AllergyGroupKey[] = ['DRUG', 'FOOD', 'ENVIRONMENT', 'OTHER'];

export const REMINDER_LEAD_MS = 60 * 60 * 1000; // 1 hour before appointment
const MIN_FUTURE_BUFFER_MS = 10 * 1000;

export function formatIsoDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function isSlotPassed(
  slotStartTime?: string | null,
  dateStr?: string | null,
  now: Date = new Date()
): boolean {
  if (!slotStartTime || !dateStr) return false;
  const todayStr = formatIsoDate(now);
  if (dateStr < todayStr) return true;
  if (dateStr > todayStr) return false;
  const slotDate = new Date(slotStartTime);
  if (Number.isNaN(slotDate.getTime())) return false;
  const slotMinutes = slotDate.getUTCHours() * 60 + slotDate.getUTCMinutes();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return slotMinutes <= nowMinutes;
}

export function classifyDiagnosticRow(row: {
  modality?: string | null;
  resultKind?: string | null;
  serviceName?: string | null;
}): 'ecg' | 'xray' | 'lab' | 'echo' {
  const modality = (row.modality || '').toLowerCase();
  const kind = (row.resultKind || '').toLowerCase();
  const name = (row.serviceName || '').toLowerCase();

  if (
    modality.includes('ecg') ||
    kind === 'waveform' ||
    name.includes('điện tâm đồ') ||
    name.includes('điện tim')
  ) {
    return 'ecg';
  }

  if (
    modality.includes('xray') ||
    modality.includes('x-ray') ||
    name.includes('x-quang') ||
    name.includes('x quang') ||
    name.includes('x-ray') ||
    name.includes('xray')
  ) {
    return 'xray';
  }

  if (
    modality.includes('echo') ||
    modality.includes('ultrasound') ||
    modality.includes('imaging') ||
    kind === 'image_report' ||
    name.includes('siêu âm') ||
    name.includes('ct ') ||
    name.includes('mri')
  ) {
    return 'echo';
  }

  return 'lab';
}

export function parseAllergyText(raw?: string | null): AllergyGroups {
  const groups: AllergyGroups = { DRUG: [], FOOD: [], ENVIRONMENT: [], OTHER: [] };
  if (!raw || !raw.trim()) return groups;

  for (const segment of raw.split(';')) {
    const trimmed = segment.trim();
    if (!trimmed) continue;
    const match = trimmed.match(/^\[([A-Z_]+)\]\s*(.*)$/i);
    let key: AllergyGroupKey = 'OTHER';
    let body = trimmed;
    if (match) {
      const tag = match[1].toUpperCase();
      key = ALLERGY_GROUP_ORDER.includes(tag as AllergyGroupKey)
        ? (tag as AllergyGroupKey)
        : 'OTHER';
      body = match[2].trim();
    }
    const items = body
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const item of items) {
      if (!groups[key].some((x) => x.toLowerCase() === item.toLowerCase())) {
        groups[key].push(item);
      }
    }
  }

  return groups;
}

export function serializeAllergyGroups(groups: AllergyGroups): string {
  return ALLERGY_GROUP_ORDER.map((key) => {
    const cleaned = groups[key].map((s) => s.trim()).filter(Boolean);
    return cleaned.length > 0 ? `[${key}] ${cleaned.join(', ')}` : '';
  })
    .filter(Boolean)
    .join('; ');
}

export function parseAppointmentStartDate(
  appointmentDate?: string | null,
  startTime?: string | null
): Date | null {
  if (!appointmentDate || !startTime) return null;

  const dateMatch = appointmentDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!dateMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  let hour = -1;
  let minute = -1;
  const rawTime = startTime.trim();

  if (rawTime.includes('T')) {
    const parsed = new Date(rawTime);
    if (Number.isNaN(parsed.getTime())) return null;
    hour = parsed.getUTCHours();
    minute = parsed.getUTCMinutes();
  } else {
    const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})/);
    if (!timeMatch) return null;
    hour = Number(timeMatch[1]);
    minute = Number(timeMatch[2]);
  }

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  const localDate = new Date(year, month - 1, day, hour, minute, 0, 0);
  return Number.isNaN(localDate.getTime()) ? null : localDate;
}

export function computeReminderDate(
  appointmentStart: Date,
  nowMs: number = Date.now()
): Date | null {
  const triggerMs = appointmentStart.getTime() - REMINDER_LEAD_MS;
  if (triggerMs <= nowMs + MIN_FUTURE_BUFFER_MS) return null;
  return new Date(triggerMs);
}
