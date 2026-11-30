import { apiFetch } from './api';

export interface NotificationItem {
  notificationId: string;
  notificationType: string;
  channel: string;
  title?: string | null;
  subject?: string | null;
  content?: string | null;
  body?: string | null;
  message?: string | null;
  status: string;
  readAt?: string | null;
  sentAt?: string | null;
  createdAt: string;
  metadata?: Record<string, any> | null;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  total: number;
  page: number;
  limit: number;
}

export const notificationService = {
  async list(params?: {
    page?: number;
    limit?: number;
    unreadOnly?: boolean;
  }): Promise<NotificationListResponse> {
    const search = new URLSearchParams();
    search.append('channel', 'in_app');
    search.append('limit', String(params?.limit ?? 30));
    if (params?.page) search.append('page', String(params.page));
    if (params?.unreadOnly) search.append('unreadOnly', 'true');
    return apiFetch<NotificationListResponse>(`/notifications?${search.toString()}`);
  },

  async getUnreadCount(): Promise<{ unread: number }> {
    return apiFetch<{ unread: number }>('/notifications/unread-count');
  },

  async markRead(notificationId: string): Promise<NotificationItem> {
    return apiFetch<NotificationItem>(
      `/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: 'PATCH' }
    );
  },

  async markAllRead(): Promise<{ updated?: number }> {
    return apiFetch<{ updated?: number }>('/notifications/read-all', {
      method: 'PATCH',
    });
  },
};
