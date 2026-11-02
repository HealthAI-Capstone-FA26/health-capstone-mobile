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

export interface AppointmentItem {
  appointmentId: string;
  appointmentCode: string;
  bookingChannel: 'online' | 'at_hospital';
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
    identityNumber?: string;
    dateOfBirth?: string;
    gender?: string;
    insuranceNumber?: string;
    address?: string;
    email?: string;
    status?: string;
  };
  department?: {
    departmentId: string;
    departmentName: string;
    roomLocation?: string;
    code?: string;
  };
  queueTicket?: {
    ticketId?: string;
    ticketPrefix?: string;
    ticketNumber?: number;
    status?: string;
  };
  slot?: {
    slotId: string;
    slotStartTime: string;
    slotEndTime: string;
  };
}

export const appointmentService = {
  async getFreeSlots(doctorId: string, date: string): Promise<AppointmentSlotResponse[]> {
    return apiFetch<AppointmentSlotResponse[]>(`/doctors/${doctorId}/slots?date=${encodeURIComponent(date)}`, {
      method: 'GET',
    });
  },

  async createAppointment(payload: CreateAppointmentPayload): Promise<AppointmentItem> {
    return apiFetch<AppointmentItem>('/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getMyAppointments(): Promise<AppointmentItem[]> {
    return apiFetch<AppointmentItem[]>('/appointments', {
      method: 'GET',
    });
  },

  async cancelAppointment(id: string, reason?: string): Promise<AppointmentItem> {
    return apiFetch<AppointmentItem>(`/appointments/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ cancelReason: reason || 'Bệnh nhân chủ động hủy lịch' }),
    });
  },
};
