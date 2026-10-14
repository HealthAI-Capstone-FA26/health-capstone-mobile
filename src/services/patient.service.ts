import { apiFetch } from './api';

export interface PatientResponse {
  patientId: string;
  userId?: string | null;
  patientCode: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  identityNumber?: string | null;
  insuranceNumber?: string | null;
  phoneNumber: string;
  email?: string | null;
  address?: string | null;
  relationship?: string;
  isPrimaryContact?: boolean;
}

export const patientService = {
  async getMyPatients(): Promise<PatientResponse[]> {
    try {
      const res = await apiFetch<PatientResponse[]>('/patients/my', { method: 'GET' });
      return Array.isArray(res) ? res : [];
    } catch (err) {
      console.warn('Lỗi lấy hồ sơ bệnh nhân (/patients/my):', err);
      return [];
    }
  },
  async getMyPatient(): Promise<PatientResponse | null> {
    const list = await this.getMyPatients();
    return list.length > 0 ? list[0] : null;
  },
};
