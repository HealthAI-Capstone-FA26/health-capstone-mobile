import type {
  CreatePatientData,
  PatientGender,
  PatientResponse,
} from '@/services/patient.service';

export interface PatientFormValues {
  fullName: string;
  dateOfBirth: string; // DD-MM-YYYY in UI, converted to YYYY-MM-DD on submit
  gender: PatientGender;
  identityNumber: string;
  phoneNumber: string;
  insuranceNumber: string;
  email: string;
  address: string;
  ethnicity: string;
}

export const GENDER_OPTIONS: { value: PatientGender; label: string }[] = [
  { value: 'male', label: 'Nam' },
  { value: 'female', label: 'Nữ' },
];

export const mapGenderLabel = (gender?: string | null): string => {
  switch (gender) {
    case 'male':
    case 'Nam':
      return 'Nam';
    case 'female':
    case 'Nữ':
      return 'Nữ';
    case 'other':
    case 'Khác':
      return 'Khác';
    case 'unknown':
    case 'Chưa rõ':
      return 'Chưa rõ';
    default:
      return 'Chưa cập nhật';
  }
};

export const normalizeGender = (gender?: string | null): PatientGender => {
  if (gender === 'male' || gender === 'Nam') return 'male';
  if (gender === 'female' || gender === 'Nữ') return 'female';
  if (gender === 'other' || gender === 'Khác') return 'other';
  if (gender === 'unknown' || gender === 'Chưa rõ') return 'unknown';
  return 'male';
};

export const formatDateForDisplay = (dobStr?: string | null): string => {
  if (!dobStr) return 'Chưa cập nhật';
  const clean = dobStr.split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
  }
  return dobStr;
};

export const toIsoDateInput = (dobStr?: string | null): string => {
  if (!dobStr) return '';
  return dobStr.split('T')[0];
};

export const isoToDmyDate = (isoStr?: string | null): string => {
  if (!isoStr) return '';
  const clean = isoStr.split('T')[0].trim();
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return clean;
  return `${m[3]}-${m[2]}-${m[1]}`;
};

export const dmyToIsoDate = (value?: string | null): string | null => {
  if (!value) return null;
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (!match) return null;
  const d = Number(match[1]);
  const m = Number(match[2]);
  const y = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1900) return null;
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

export const isValidIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return false;
  }
  const today = new Date();
  if (date.getTime() > today.getTime()) return false;
  return y >= 1900;
};

export const createEmptyPatientForm = (defaults?: {
  fullName?: string;
  phoneNumber?: string;
  email?: string;
  identityNumber?: string;
  insuranceNumber?: string;
}): PatientFormValues => ({
  fullName: defaults?.fullName || '',
  dateOfBirth: '',
  gender: 'male',
  identityNumber: defaults?.identityNumber || '',
  phoneNumber: defaults?.phoneNumber || '',
  insuranceNumber: defaults?.insuranceNumber || '',
  email: defaults?.email || '',
  address: '',
  ethnicity: 'Kinh',
});

export const patientToFormValues = (
  patient: PatientResponse
): PatientFormValues => ({
  fullName: patient.fullName || '',
  dateOfBirth: isoToDmyDate(patient.dateOfBirth),
  gender: normalizeGender(patient.gender),
  identityNumber: patient.identityNumber || '',
  phoneNumber: patient.phoneNumber || '',
  insuranceNumber: patient.insuranceNumber || '',
  email: patient.email || '',
  address: patient.address || '',
  ethnicity: patient.ethnicity || '',
});

export const validatePatientForm = (
  values: PatientFormValues
): { error: string | null; payload?: CreatePatientData } => {
  const fullName = values.fullName.trim();
  const dateOfBirth = values.dateOfBirth.trim();
  const identityNumber = values.identityNumber.trim();
  const phoneNumber = values.phoneNumber.trim();
  const insuranceNumber = values.insuranceNumber.trim();
  const email = values.email.trim();
  const address = values.address.trim();
  const ethnicity = values.ethnicity.trim();

  if (!fullName) {
    return { error: 'Vui lòng nhập họ và tên bệnh nhân.' };
  }
  if (fullName.length > 255) {
    return { error: 'Họ và tên không được vượt quá 255 ký tự.' };
  }

  if (!dateOfBirth) {
    return { error: 'Vui lòng nhập ngày sinh theo định dạng DD-MM-YYYY.' };
  }
  const isoDob = dmyToIsoDate(dateOfBirth);
  if (!isoDob || !isValidIsoDate(isoDob)) {
    return {
      error:
        'Ngày sinh không hợp lệ. Vui lòng nhập đúng định dạng DD-MM-YYYY (ví dụ: 20-05-1990).',
    };
  }

  if (!identityNumber) {
    return { error: 'Vui lòng nhập số CCCD / CMND.' };
  }
  if (identityNumber.length > 20) {
    return { error: 'Số CCCD / CMND không được vượt quá 20 ký tự.' };
  }

  if (!phoneNumber) {
    return { error: 'Vui lòng nhập số điện thoại liên hệ.' };
  }
  if (phoneNumber.length > 20) {
    return { error: 'Số điện thoại không được vượt quá 20 ký tự.' };
  }

  if (insuranceNumber.length > 20) {
    return { error: 'Số thẻ BHYT không được vượt quá 20 ký tự.' };
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Email không đúng định dạng.' };
  }

  if (address.length > 255) {
    return { error: 'Địa chỉ không được vượt quá 255 ký tự.' };
  }

  if (ethnicity.length > 50) {
    return { error: 'Dân tộc không được vượt quá 50 ký tự.' };
  }

  const payload: CreatePatientData = {
    fullName,
    dateOfBirth: isoDob,
    gender: values.gender,
    identityNumber,
    phoneNumber,
    ...(insuranceNumber ? { insuranceNumber } : {}),
    ...(email ? { email } : {}),
    ...(address ? { address } : {}),
    ...(ethnicity ? { ethnicity } : {}),
  };

  return { error: null, payload };
};

export const extractFriendlyPatientError = (
  err: any,
  fallbackMessage: string
): string => {
  const status = err?.status;
  const rawMsg = typeof err?.message === 'string' ? err.message : '';

  if (status === 409) {
    if (rawMsg) return rawMsg;
    return 'Thông tin hồ sơ bị trùng lặp hoặc tài khoản đã liên kết hồ sơ khác.';
  }
  if (status === 400) {
    if (rawMsg) return rawMsg;
    return 'Thông tin nhập chưa hợp lệ. Vui lòng kiểm tra lại các trường bắt buộc.';
  }
  return rawMsg || fallbackMessage;
};

