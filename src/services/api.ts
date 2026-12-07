import { Platform } from 'react-native';

// Fallback IP for development:
// - Android Emulator: 10.0.2.2
// - iOS Simulator / Web: localhost
// - Configurable via process.env.EXPO_PUBLIC_API_URL
const DEFAULT_HOST = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
const PROD_FALLBACK_API_URL = 'https://healthcare-ai-capstone-1.onrender.com/api/v1';
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? `${DEFAULT_HOST}/api/v1` : PROD_FALLBACK_API_URL);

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

  // Trích xuất host từ API_BASE_URL (ví dụ: 192.168.0.102) để dùng cho MinIO local (port 9000)
  const apiHostMatch = API_BASE_URL.match(/^https?:\/\/([^/:]+)/i);
  const apiHost = apiHostMatch ? apiHostMatch[1] : 'localhost';
  const isLocalBackend =
    API_BASE_URL.startsWith('http://localhost') ||
    API_BASE_URL.startsWith('http://127.0.0.1') ||
    API_BASE_URL.startsWith('http://10.0.2.2') ||
    API_BASE_URL.startsWith('http://192.168.') ||
    API_BASE_URL.startsWith('http://172.');

  if (
    avatar.startsWith('http://') ||
    avatar.startsWith('https://') ||
    avatar.startsWith('file://') ||
    avatar.startsWith('content://') ||
    avatar.startsWith('data:')
  ) {
    // Nếu backend trả về URL chứa localhost/127.0.0.1 nhưng app đang chạy qua IP LAN (vd 192.168.0.102)
    if (isLocalBackend && apiHost !== 'localhost' && apiHost !== '127.0.0.1') {
      return avatar.replace(
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i,
        `http://${apiHost}$2`
      );
    }
    return avatar;
  }

  const defaultBaseUrl = isLocalBackend
    ? `http://${apiHost}:9000/app-uploads`
    : 'https://gljqmokmvcyararjgugt.supabase.co/storage/v1/object/public/capstone';

  let baseUrl = process.env.EXPO_PUBLIC_UPLOAD_BASE_URL || defaultBaseUrl;
  if (isLocalBackend && apiHost !== 'localhost' && apiHost !== '127.0.0.1') {
    baseUrl = baseUrl.replace(
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i,
      `http://${apiHost}$2`
    );
  }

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
