import { Platform } from 'react-native';

// Fallback IP for development:
// - Android Emulator: 10.0.2.2
// - iOS Simulator / Web: localhost
// - Configurable via process.env.EXPO_PUBLIC_API_URL
const DEFAULT_HOST = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || `${DEFAULT_HOST}/api/v1`;

if (__DEV__) {
  console.log('[API] Connecting to:', API_BASE_URL);
}

let currentAccessToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  currentAccessToken = token;
};

export const getAuthToken = () => currentAccessToken;

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export const getAvatarUrl = (avatar?: string | null) => {
  if (!avatar) return '';
  if (avatar.startsWith('http://') || avatar.startsWith('https://')) {
    return avatar;
  }
  const baseUrl =
    process.env.EXPO_PUBLIC_UPLOAD_BASE_URL ||
    'https://storage.googleapis.com/healthcare-ai-uploads';
  const cleanPath = avatar.startsWith('/') ? avatar.slice(1) : avatar;
  return `${baseUrl}/${cleanPath}`;
};

export async function apiFetch<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json; charset=utf-8',
    ...(isFormData ? {} : { 'Content-Type': 'application/json; charset=utf-8' }),
    ...(options.headers as Record<string, string>),
  };

  if (currentAccessToken && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${currentAccessToken}`;
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const errorMsg = Array.isArray(data?.message)
        ? data.message.join(', ')
        : data?.message || data?.error || `Yêu cầu thất bại (${response.status})`;
      throw new ApiError(errorMsg, response.status, data);
    }

    return data as T;
  } catch (error: any) {
    if (error instanceof ApiError) {
      throw error;
    }
    // Network or connection error
    throw new ApiError(
      error?.message || 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.',
      0
    );
  }
}
