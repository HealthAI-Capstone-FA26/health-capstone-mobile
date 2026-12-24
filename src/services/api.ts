import { Platform } from 'react-native';

// Fallback IP for development:
// - Android Emulator: 10.0.2.2
// - iOS Simulator / Web: localhost
// - Configurable via process.env.EXPO_PUBLIC_API_URL
const DEFAULT_HOST = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
const PROD_FALLBACK_API_URL = 'https://healthcare-ai-capstone-nr9f.onrender.com/api/v1';
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? `${DEFAULT_HOST}/api/v1` : PROD_FALLBACK_API_URL);

if (__DEV__) {
  console.log('[API] Connecting to:', API_BASE_URL);
}

let currentAccessToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

const DEFAULT_TIMEOUT_MS = 25000;
const AUTH_EXEMPT_401_RE = /\/auth\/(login|register|verify-otp|forgot-password|change-password|logout)/i;

export const setAuthToken = (token: string | null) => {
  currentAccessToken = token;
};

export const getAuthToken = () => currentAccessToken;

export const setOnUnauthorized = (handler: (() => void) | null) => {
  onUnauthorizedHandler = handler;
};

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

export type ApiFetchOptions = RequestInit & {
  timeoutMs?: number;
};

export async function apiFetch<T = any>(
  endpoint: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json; charset=utf-8',
    ...(isFormData ? {} : { 'Content-Type': 'application/json; charset=utf-8' }),
    ...(fetchOptions.headers as Record<string, string>),
  };

  const hadToken = Boolean(currentAccessToken && !headers['Authorization']);
  if (hadToken) {
    headers['Authorization'] = `Bearer ${currentAccessToken}`;
  }

  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      if (response.status === 401 && hadToken && !AUTH_EXEMPT_401_RE.test(url)) {
        // Xóa token trước để các request song song khác không gọi logout trùng lặp
        currentAccessToken = null;
        onUnauthorizedHandler?.();
      }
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
    if (timedOut) {
      throw new ApiError(
        'Kết nối máy chủ quá lâu. Vui lòng kiểm tra mạng hoặc thử lại sau.',
        408
      );
    }
    // Network or connection error
    throw new ApiError(
      error?.message || 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.',
      0
    );
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}
