import { Platform } from 'react-native';
import { apiFetch } from './api';

export interface AppointmentSlotResponse {
  slotId: string;
  scheduleId: string;
  slotStartTime: string;
  slotEndTime: string;
  capacity: number;
  bookedCount: number;
  status: 'free' | 'booked' | 'blocked';
}

export interface CreateAppointmentPayload {
  patientId: string;
  doctorId: string;
  slotId: string;
  reasonForVisit?: string;
  priority?: 'normal' | 'urgent' | 'emergency';
}

export interface RescheduleAppointmentPayload {
  slotId?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  reason?: string;
}

export interface OnlinePrepayInvoice {
  invoiceId: string;
  invoiceCode: string;
  totalAmount: number;
}

export type PrepayQr =
  | {
      type: 'payos';
      paymentId: string;
      amount: number;
      expiresAt: string;
      checkoutUrl: string;
      qrCode?: string;
      accountNumber?: string;
      accountName?: string;
      bin?: string;
      description: string;
    }
  | {
      type: 'static';
      amount: number;
      bin: string;
      accountNumber: string;
      accountName: string;
      description: string;
      qrData: string;
      qrImage?: string;
    };

export interface AppointmentItem {
  appointmentId: string;
  appointmentCode: string;
  appointmentType?: 'consultation' | 'follow_up' | string;
  bookingChannel: 'online' | 'at_hospital' | 'doctor_follow_up' | string;
  status: 'pending' | 'confirmed' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  patientId: string | null;
  doctorId: string;
  slotId?: string;
  appointmentDate: string;
  appointmentTime: string;
  reasonForVisit?: string;
  priority: 'normal' | 'urgent' | 'emergency';
  doctor?: {
    doctorId: string;
    fullName: string;
    title?: string;
    specialization?: string;
    doctorCode: string;
  };
  patient?: {
    patientId: string;
    patientCode: string;
    fullName: string;
    phoneNumber?: string;
  };
  slot?: {
    slotId: string;
    slotStartTime: string;
    slotEndTime: string;
  };
}

export type OnlineBookingResponse = AppointmentItem & {
  invoice?: OnlinePrepayInvoice;
  payment?: PrepayQr | null;
  accessToken?: string;
};

export interface PaymentTransactionResponse {
  paymentId: string;
  invoiceId: string;
  paymentMethod: 'cash' | 'bank_transfer' | string;
  amount: number | string;
  status: 'pending' | 'success' | 'failed' | string;
  paidAt?: string | null;
}

export interface GuestPaymentStatusResponse {
  appointmentId: string;
  appointmentCode: string;
  appointmentStatus: string;
  paid: boolean;
  confirmed: boolean;
}

export interface ProofImageFile {
  uri: string;
  name?: string;
  type?: string;
  file?: any;
}

export const appointmentService = {
  async getFreeSlots(doctorId: string, date: string): Promise<AppointmentSlotResponse[]> {
    return apiFetch<AppointmentSlotResponse[]>(`/doctors/${doctorId}/slots?date=${encodeURIComponent(date)}`, {
      method: 'GET',
    });
  },

  async createAppointment(payload: CreateAppointmentPayload): Promise<OnlineBookingResponse> {
    return apiFetch<OnlineBookingResponse>('/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getMyAppointments(patientId?: string): Promise<AppointmentItem[]> {
    const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : '';
    return apiFetch<AppointmentItem[]>(`/appointments${qs}`, {
      method: 'GET',
    });
  },

  async cancelAppointment(id: string, reason?: string): Promise<AppointmentItem> {
    return apiFetch<AppointmentItem>(`/appointments/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ cancelReason: reason || 'Bệnh nhân chủ động hủy lịch' }),
    });
  },

  async rescheduleAppointment(
    id: string,
    payload: RescheduleAppointmentPayload
  ): Promise<AppointmentItem> {
    return apiFetch<AppointmentItem>(`/appointments/${id}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async getPaymentById(paymentId: string): Promise<PaymentTransactionResponse> {
    return apiFetch<PaymentTransactionResponse>(`/payments/${paymentId}`, {
      method: 'GET',
    });
  },

  async getGuestPaymentStatus(token: string): Promise<GuestPaymentStatusResponse> {
    return apiFetch<GuestPaymentStatusResponse>('/appointments/guest/payment-status', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  async regeneratePaymentQr(token: string): Promise<PrepayQr> {
    return apiFetch<PrepayQr>('/appointments/guest/payment-qr', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  async regenerateAppointmentPaymentQr(appointmentId: string): Promise<PrepayQr> {
    return apiFetch<PrepayQr>(`/appointments/${appointmentId}/payment-qr`, {
      method: 'POST',
    });
  },

  async uploadPaymentProof(
    token: string,
    proofFile: ProofImageFile,
    reason?: string
  ): Promise<any> {
    const formData = new FormData();
    formData.append('token', token);
    if (reason && reason.trim()) {
      formData.append('reason', reason.trim());
    }

    if (Platform.OS === 'web' && proofFile.file) {
      formData.append('file', proofFile.file);
    } else {
      const uri = proofFile.uri;
      const rawExt = uri.split('?')[0].split('.').pop()?.toLowerCase();
      const ext =
        rawExt && ['jpg', 'jpeg', 'png', 'webp'].includes(rawExt) ? rawExt : 'jpg';
      const mimeType =
        proofFile.type && proofFile.type.includes('/')
          ? proofFile.type
          : ext === 'png'
            ? 'image/png'
            : ext === 'webp'
              ? 'image/webp'
              : 'image/jpeg';
      const fileName = proofFile.name || `payment-proof-${Date.now()}.${ext}`;

      // Expo SDK 58 (expo/fetch) yêu cầu entry FormData có phương thức bytes()
      formData.append('file', {
        uri,
        name: fileName,
        type: mimeType,
        bytes: async () => {
          const res = await fetch(uri);
          return new Uint8Array(await res.arrayBuffer());
        },
      } as any);
    }

    return apiFetch<any>('/appointments/guest/payment-proof', {
      method: 'POST',
      body: formData,
    });
  },
};
