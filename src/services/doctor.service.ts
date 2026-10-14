import { apiFetch } from './api';

export interface DoctorResponse {
  doctorId: string;
  userId?: string | null;
  doctorCode: string;
  fullName: string;
  title?: string | null;
  licenseNumber?: string | null;
  specialization?: string | null;
  isActive: boolean;
  createdAt: string;
}

export const CARDIOLOGY_SPECIALIZATIONS: Record<string, string> = {
  general_cardiology: 'Nội Tim Mạch',
  interventional: 'Can Thiệp Mạch',
  electrophysiology: 'Rối Loạn Nhịp',
  echocardiography: 'Siêu Âm Tim',
  preventive: 'Tim Mạch Dự Phòng',
};

export function getSpecializationLabel(spec?: string | null): string {
  if (!spec) return 'Bác sĩ chuyên khoa Tim Mạch';
  return CARDIOLOGY_SPECIALIZATIONS[spec] || spec;
}

export const doctorService = {
  async getDoctors(query?: { search?: string }): Promise<DoctorResponse[]> {
    const params = new URLSearchParams();
    if (query?.search) params.append('search', query.search);
    const queryString = params.toString();
    const url = `/doctors${queryString ? `?${queryString}` : ''}`;
    return apiFetch<DoctorResponse[]>(url, { method: 'GET' });
  },
};
