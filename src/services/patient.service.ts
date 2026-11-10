import { apiFetch } from './api';

export type PatientGender = 'male' | 'female' | 'other' | 'unknown';

export interface CreatePatientData {
  fullName: string;
  dateOfBirth: string; // YYYY-MM-DD
  gender: PatientGender;
  identityNumber?: string;
  insuranceNumber?: string;
  phoneNumber: string;
  email?: string;
  address?: string;
  ethnicity?: string;
  relationship?: string;
}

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

export interface MatchSuggestionQuery {
  identityNumber?: string;
  insuranceNumber?: string;
  phoneNumber?: string;
}

export interface MatchSuggestionResult {
  matched: boolean;
  patient?: {
    patientId: string;
    patientCode: string;
    fullName: string;
    dateOfBirth: string;
    maskedIdentityNumber?: string;
    maskedPhoneNumber?: string;
  };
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

  async createPatient(data: CreatePatientData): Promise<PatientResponse> {
    return apiFetch<PatientResponse>('/patients', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updatePatient(id: string, data: Partial<CreatePatientData>): Promise<PatientResponse> {
    return apiFetch<PatientResponse>(`/patients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async findMatchSuggestion(params?: MatchSuggestionQuery): Promise<MatchSuggestionResult> {
    const queryParams = new URLSearchParams();
    if (params?.identityNumber) queryParams.append('identityNumber', params.identityNumber);
    if (params?.insuranceNumber) queryParams.append('insuranceNumber', params.insuranceNumber);
    if (params?.phoneNumber) queryParams.append('phoneNumber', params.phoneNumber);

    const queryString = queryParams.toString();
    const url = `/patients/match-suggestion${queryString ? `?${queryString}` : ''}`;
    return apiFetch<MatchSuggestionResult>(url, {
      method: 'GET',
    });
  },

  async linkUser(id: string): Promise<{ message?: string; patient?: PatientResponse }> {
    return apiFetch<{ message?: string; patient?: PatientResponse }>(`/patients/${id}/link-user`, {
      method: 'POST',
    });
  },
};
