import { apiFetch } from './api';
export {
  parseAllergyText,
  serializeAllergyGroups,
  type AllergyGroupKey,
  type AllergyGroups,
} from '@/utils/clinical-pure';

export type PatientRecordFeature =
  | 'consents'
  | 'invoices'
  | 'patient_allergies'
  | 'patient_medical_history';

export interface ConsentRecord {
  consentId: string;
  policyType?: string;
  consentType?: string;
  status?: string;
  signatureType?: string;
  signedAt?: string;
  expiresAt?: string | null;
  witnessedByUserId?: string;
  witnessedByUser?: {
    userId?: string;
    fullName?: string;
    email?: string;
    roleCode?: string | null;
  } | null;
  acceptedAt?: string;
  revokedAt?: string | null;
  revokeReason?: string | null;
  createdAt?: string;
  policy?: {
    policyCode?: string;
    title?: string;
    policyType?: string;
    version?: string;
  };
}

export interface InvoiceRecord {
  invoiceId: string;
  invoiceCode: string;
  invoiceType?: string;
  status: string;
  totalAmount: number | string;
  paidAmount?: number | string;
  issuedAt?: string;
  paidAt?: string | null;
  createdAt?: string;
  pdfUrl?: string | null;
}

export interface PatientAllergyRecord {
  allergyId: string;
  allergyText?: string;
  allergenName?: string;
  substance?: string;
  allergenType?: string;
  severity?: string;
  reaction?: string;
  status?: string;
  notes?: string | null;
  recordedAt?: string;
  createdAt?: string;
}

export type MedicalHistoryType =
  | 'chronic_disease'
  | 'surgery'
  | 'family_history'
  | 'cardiac_procedure'
  | 'risk_factor';

export type MedicalHistoryStatus = 'active' | 'resolved' | 'inactive';

export interface PatientMedicalHistoryRecord {
  historyId?: string;
  medicalHistoryId?: string;
  historyType?: MedicalHistoryType | string;
  conditionName?: string;
  diseaseName?: string;
  icdCode?: string | null;
  status?: MedicalHistoryStatus | string;
  diagnosedDate?: string | null;
  onsetDate?: string | null;
  recordedAt?: string | null;
  notes?: string | null;
  createdAt?: string;
}

export interface CreateMedicalHistoryPayload {
  historyType: MedicalHistoryType;
  conditionName: string;
  onsetDate?: string;
  notes?: string;
}

export interface UpdateMedicalHistoryPayload {
  historyType?: MedicalHistoryType;
  conditionName?: string;
  onsetDate?: string | null;
  notes?: string | null;
  status?: MedicalHistoryStatus;
}

const unwrapList = <T,>(res: any): T[] => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.items)) return res.items;
  return [];
};

export const patientRecordsService = {
  async getConsents(patientId: string): Promise<ConsentRecord[]> {
    const res = await apiFetch<any>(
      `/consents?patientId=${encodeURIComponent(patientId)}`,
      { method: 'GET' }
    );
    return unwrapList<ConsentRecord>(res);
  },

  async getInvoices(patientId: string): Promise<InvoiceRecord[]> {
    const res = await apiFetch<any>(
      `/invoices?patientId=${encodeURIComponent(patientId)}`,
      { method: 'GET' }
    );
    return unwrapList<InvoiceRecord>(res);
  },

  async getInvoicePdfUrl(invoiceId: string): Promise<string | null> {
    const res = await apiFetch<any>(`/invoices/${invoiceId}/pdf`, {
      method: 'GET',
    });
    return res?.pdfUrl || res?.url || res?.accessUrl || null;
  },

  async getAllergies(patientId: string): Promise<PatientAllergyRecord[]> {
    const res = await apiFetch<any>(
      `/patients/${encodeURIComponent(patientId)}/allergies`,
      { method: 'GET' }
    );
    return unwrapList<PatientAllergyRecord>(res);
  },

  async createAllergy(
    patientId: string,
    allergyText: string
  ): Promise<PatientAllergyRecord> {
    return apiFetch<PatientAllergyRecord>(
      `/patients/${encodeURIComponent(patientId)}/allergies`,
      {
        method: 'POST',
        body: JSON.stringify({ allergyText }),
      }
    );
  },

  async updateAllergy(
    patientId: string,
    allergyId: string,
    allergyText: string
  ): Promise<PatientAllergyRecord> {
    return apiFetch<PatientAllergyRecord>(
      `/patients/${encodeURIComponent(patientId)}/allergies/${encodeURIComponent(allergyId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ allergyText }),
      }
    );
  },

  async getMedicalHistory(
    patientId: string
  ): Promise<PatientMedicalHistoryRecord[]> {
    const res = await apiFetch<any>(
      `/patients/${encodeURIComponent(patientId)}/medical-history`,
      { method: 'GET' }
    );
    return unwrapList<PatientMedicalHistoryRecord>(res);
  },

  async createMedicalHistory(
    patientId: string,
    payload: CreateMedicalHistoryPayload
  ): Promise<PatientMedicalHistoryRecord> {
    return apiFetch<PatientMedicalHistoryRecord>(
      `/patients/${encodeURIComponent(patientId)}/medical-history`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async updateMedicalHistory(
    patientId: string,
    historyId: string,
    payload: UpdateMedicalHistoryPayload
  ): Promise<PatientMedicalHistoryRecord> {
    return apiFetch<PatientMedicalHistoryRecord>(
      `/patients/${encodeURIComponent(patientId)}/medical-history/${encodeURIComponent(historyId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },
};
