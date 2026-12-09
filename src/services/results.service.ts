import { apiFetch } from './api';

export interface EncounterDoctorSummary {
    doctorId: string;
    doctorCode?: string;
    fullName: string;
    title?: string | null;
    specialization?: string | null;
}

export interface EncounterPatientSummary {
    patientId: string;
    patientCode?: string;
    fullName: string;
    phoneNumber?: string | null;
    dateOfBirth?: string | null;
    gender?: string | null;
    insuranceNumber?: string | null;
}

export interface EncounterVitalObservation {
    observationId: string;
    observationValue: number | string;
    isAbnormal?: boolean;
    item?: {
        itemCode: string;
        itemName: string;
        unit?: string | null;
    } | null;
}

export interface EncounterVitalSession {
    vitalSessionId: string;
    measuredAt: string;
    notes?: string | null;
    observations: EncounterVitalObservation[];
}

export interface EncounterSummary {
    encounterId: string;
    appointmentId?: string | null;
    patientId: string;
    doctorId?: string | null;
    encounterCode: string;
    patientType?: string;
    status: string;
    arrivedAt: string;
    chiefComplaint?: {
        complaintId: string;
        reasonForVisit?: string | null;
        symptoms?: string | null;
    } | null;
    patient?: EncounterPatientSummary | null;
    doctor?: EncounterDoctorSummary | null;
    vitalSignSessions?: EncounterVitalSession[];
}

export interface DiagnosticResultValue {
    resultValueId?: string;
    valueNumeric?: number | string | null;
    valueBoolean?: boolean | null;
    valueText?: string | null;
    numericValue?: number | string | null;
    textValue?: string | null;
    unit?: string | null;
    referenceRange?: string | null;
    isAbnormal?: boolean;
    abnormalFlag?: string | null;
    alerts?: Array<{
        alertId?: string;
        severity?: string;
        flag?: string;
        message?: string;
    }> | null;
    parameter?: {
        parameterCode: string;
        parameterName: string;
        unit?: string | null;
        referenceMin?: number | string | null;
        referenceMax?: number | string | null;
    } | null;
}

export interface DiagnosticAttachment {
    attachmentId: string;
    fileType: string;
    attachmentRole?: string | null;
    fileUrl?: string | null;
    accessUrl?: string | null;
    mimeType?: string | null;
    description?: string | null;
    capturedAt?: string | null;
}

export interface DiagnosticResultRow {
    orderItemId: string;
    orderId: string;
    serviceId: string;
    serviceName: string;
    modality: string;
    panelGroup?: string | null;
    resultKind: 'parametric' | 'image_report' | 'waveform' | string;
    orderedAt: string;
    priority: string;
    taskStatus: string;
    result: {
        resultId: string;
        resultStatus: string;
        findings?: string | null;
        overallConclusion?: string | null;
        notes?: string | null;
        resultedAt?: string | null;
        reviewedAt?: string | null;
        createdAt: string;
        values: DiagnosticResultValue[];
        attachments?: DiagnosticAttachment[];
        enteredByUser?: {
            userId: string;
            email?: string;
            profile?: { fullName?: string | null } | null;
        } | null;
        reviewedByUser?: {
            userId: string;
            email?: string;
            profile?: { fullName?: string | null } | null;
        } | null;
    };
}

export interface EcgAnomalyEventItem {
    eventId?: string;
    eventType?: string;
    severity?: string;
    anomalyScore?: number;
    startOffsetMs?: number;
    endOffsetMs?: number;
    description?: string | null;
}

export interface EcgAiAnalysisData {
    analysisId: string;
    status: string;
    overallResult?: string | null;
    summaryText?: string | null;
    confidenceScore?: number | null;
    completedAt?: string | null;
    modelVersion?: {
        modelName?: string;
        version?: string;
    } | null;
    events?: EcgAnomalyEventItem[];
}

export interface EcgRecordingData {
    recordingId: string;
    recordingType?: string;
    numLeads?: number;
    sampleRateHz?: number;
    durationSeconds?: number | null;
    startedAt?: string | null;
    createdAt?: string;
}

export interface DiagnosisTimelineData {
    diagnosisId: string;
    diagnosisName: string;
    icd10Code: string;
    diagnosisType: string;
    diagnosedAt?: string;
    notes?: string | null;
}

export interface TreatmentConsultationData {
    consultationId?: string;
    treatmentPlan?: string | null;
    lifestyleAdvice?: string | null;
    dietAdvice?: string | null;
    warningSigns?: string | null;
    followUpRequired?: boolean;
    followUpNotes?: string | null;
    consultedAt?: string;
    doctor?: EncounterDoctorSummary | null;
}

export type TimelineEventType =
    | 'chief_complaint'
    | 'vital_sign_session'
    | 'clinical_examination'
    | 'diagnosis'
    | 'diagnostic_order'
    | 'diagnostic_result'
    | 'ecg_recording'
    | 'ecg_ai_analysis'
    | 'treatment_consultation';

export interface TimelineEventItem {
    type: TimelineEventType;
    occurredAt: string;
    summary: string;
    data: any;
}

export interface PatientAllergyItem {
    allergyId: string;
    allergenName: string;
    severity?: string | null;
    reaction?: string | null;
}

export interface PatientMedicalHistoryItem {
    historyId: string;
    conditionName: string;
    diagnosedYear?: number | null;
    notes?: string | null;
}

export interface EncounterTimelineResponse {
    encounter: {
        encounterId: string;
        encounterCode: string;
        status: string;
        arrivedAt: string;
        doctor?: EncounterDoctorSummary | null;
    };
    patient: EncounterPatientSummary;
    readyForConclusion?: boolean;
    diagnosticProgress?: {
        total: number;
        completed: number;
        pending: number;
        cancelledItems: number;
    };
    openAlerts?: {
        resultValues: any[];
        ecgAnomalies: EcgAnomalyEventItem[];
    };
    allergies?: PatientAllergyItem[];
    medicalHistories?: PatientMedicalHistoryItem[];
    timeline: TimelineEventItem[];
}

export interface PrescriptionDrugItem {
    prescriptionItemId: string;
    quantity: number | string;
    dosage: string;
    routeDisplay?: string | null;
    frequency: string;
    durationDays?: number | null;
    instruction?: string | null;
    drug: {
        drugId: string;
        drugCode: string;
        drugName: string;
        genericName?: string;
        strength?: string;
        dosageForm?: string;
        unit?: string;
    };
}

export interface PrescriptionRecord {
    prescriptionId: string;
    prescriptionCode: string;
    encounterId: string;
    status: 'draft' | 'signed' | 'cancelled' | string;
    certificateSerial?: string | null;
    signedAt?: string | null;
    pdfFileUrl?: string | null;
    createdAt: string;
    items: PrescriptionDrugItem[];
    doctor?: EncounterDoctorSummary | null;
    diagnosis?: {
        diagnosisId: string;
        diagnosisName: string;
        icd10Code: string;
    } | null;
}

export interface PrescriptionsFetchResult {
    items: PrescriptionRecord[];
    permissionDenied: boolean;
}

export const resultsService = {
    async getEncountersByPatient(patientId: string): Promise<EncounterSummary[]> {
        return apiFetch<EncounterSummary[]>(
            `/encounters?patientId=${encodeURIComponent(patientId)}`
        );
    },

    async getEncounterTimeline(
        encounterId: string
    ): Promise<EncounterTimelineResponse> {
        return apiFetch<EncounterTimelineResponse>(
            `/post-test-consultation/encounters/${encodeURIComponent(encounterId)}/timeline`
        );
    },

    async getPrescriptions(params: {
        encounterId?: string;
        patientId?: string;
    }): Promise<PrescriptionsFetchResult> {
        const search = new URLSearchParams();
        if (params.encounterId) search.append('encounterId', params.encounterId);
        if (params.patientId) search.append('patientId', params.patientId);
        const qs = search.toString();
        try {
            const items = await apiFetch<PrescriptionRecord[]>(
                `/prescriptions${qs ? `?${qs}` : ''}`
            );
            return {
                items: Array.isArray(items) ? items : [],
                permissionDenied: false,
            };
        } catch (err: any) {
            if (err?.status === 403) {
                return { items: [], permissionDenied: true };
            }
            throw err;
        }
    },
};
