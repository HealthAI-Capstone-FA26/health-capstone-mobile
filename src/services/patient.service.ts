import { apiFetch } from './api';

export type PatientGender = 'male' | 'female' | 'other' | 'unknown';

export interface CreatePatientData {
  fullName: string;
  dateOfBirth: string; // YYYY-MM-DD
  gender: PatientGender;
  identityNumber: string;
  phoneNumber: string;
  insuranceNumber?: string;
  email?: string;
  address?: string;
  ethnicity?: string;
}

export type UpdatePatientData = Partial<CreatePatientData>;

export interface PatientResponse {
  patientId: string;
  userId?: string | null;
  patientCode: string;
  fullName: string;
  dateOfBirth: string;
  gender: PatientGender | string;
  identityNumber?: string | null;
  insuranceNumber?: string | null;
  phoneNumber: string;
  email?: string | null;
  address?: string | null;
  ethnicity?: string | null;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MatchSuggestionQuery {
  identityNumber?: string;
  insuranceNumber?: string;
  phoneNumber?: string;
}

export interface MatchedPatientSummary {
  patientId: string;
  patientCode: string;
  fullName: string;
  dateOfBirth: string;
  maskedIdentityNumber?: string | null;
  maskedPhoneNumber?: string | null;
}

export interface MatchSuggestionResult {
  matched: boolean;
  patient?: MatchedPatientSummary;
}

export const patientService = {
  async getMyPatients(): Promise<PatientResponse[]> {
    const res = await apiFetch<PatientResponse[]>('/patients/my', {
      method: 'GET',
    });
    return Array.isArray(res) ? res : [];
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

  async updatePatient(
    id: string,
    data: UpdatePatientData
  ): Promise<PatientResponse> {
    return apiFetch<PatientResponse>(`/patients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async findMatchSuggestion(
    params?: MatchSuggestionQuery
  ): Promise<MatchSuggestionResult> {
    const queryParams = new URLSearchParams();
    const identity = params?.identityNumber?.trim();
    const insurance = params?.insuranceNumber?.trim();
    const phone = params?.phoneNumber?.trim();

    if (identity) queryParams.append('identityNumber', identity);
    if (insurance) queryParams.append('insuranceNumber', insurance);
    if (phone) queryParams.append('phoneNumber', phone);

    const queryString = queryParams.toString();
    const url = `/patients/match-suggestion${queryString ? `?${queryString}` : ''}`;
    return apiFetch<MatchSuggestionResult>(url, {
      method: 'GET',
    });
  },

  async linkUser(
    id: string,
    payload: { identityNumber: string; phoneNumber: string }
  ): Promise<PatientResponse> {
    const res = await apiFetch<
      PatientResponse | { message?: string; patient?: PatientResponse }
    >(`/patients/${id}/link-user`, {
      method: 'POST',
      body: JSON.stringify({
        identityNumber: payload.identityNumber.trim(),
        phoneNumber: payload.phoneNumber.trim(),
      }),
    });
    if (res && typeof res === 'object' && 'patient' in res && res.patient) {
      return res.patient;
    }
    return res as PatientResponse;
  },
};
