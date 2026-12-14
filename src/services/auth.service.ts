import { Platform } from 'react-native';
import { apiFetch, getAuthToken, setAuthToken } from './api';

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) {
    lookup[chars.charCodeAt(i)] = i;
  }

  let bufferLength = Math.floor(clean.length * 0.75);
  if (clean[clean.length - 1] === '=') {
    bufferLength--;
    if (clean[clean.length - 2] === '=') {
      bufferLength--;
    }
  }

  const bytes = new Uint8Array(bufferLength);
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const encoded1 = lookup[clean.charCodeAt(i)];
    const encoded2 = lookup[clean.charCodeAt(i + 1)];
    const encoded3 = lookup[clean.charCodeAt(i + 2)];
    const encoded4 = lookup[clean.charCodeAt(i + 3)];

    bytes[p++] = (encoded1 << 2) | (encoded2 >> 4);
    if (p < bufferLength) {
      bytes[p++] = ((encoded2 & 15) << 4) | (encoded3 >> 2);
    }
    if (p < bufferLength) {
      bytes[p++] = ((encoded3 & 3) << 6) | (encoded4 & 63);
    }
  }
  return bytes;
}

export interface RegisterDto {
  email: string;
  password: string;
  fullName: string;
  phoneNumber?: string;
  avatarUrl?: string;
}

export interface VerifyOtpDto {
  email: string;
  otp: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface AuthUserResponse {
  userId: string;
  email: string;
  fullName: string;
  actorRole: string;
  phoneNumber?: string;
  avatarUrl?: string;
  avatarPreviewUri?: string;
}

export interface LoginSuccessResponse {
  message: string;
  accessToken: string;
  refreshToken: string;
  user: AuthUserResponse;
}

export const authService = {
  // Bước 1 đăng ký: Gửi thông tin -> Nhận thông báo đã gửi OTP
  async register(data: RegisterDto): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Bước 2 đăng ký: Nhập OTP -> Kích hoạt tài khoản
  async verifyRegisterOtp(data: VerifyOtpDto): Promise<{ message: string; user: AuthUserResponse; accessToken?: string }> {
    const res = await apiFetch<any>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res?.accessToken) {
      setAuthToken(res.accessToken);
    }
    return res;
  },

  // Đăng nhập: Nhập Email/Password -> Nhận JWT Token + Thông tin User
  async login(data: LoginDto): Promise<LoginSuccessResponse> {
    const res = await apiFetch<LoginSuccessResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res?.accessToken) {
      setAuthToken(res.accessToken);
    }
    return res;
  },

  // Quên mật khẩu: Gửi email nhận mã OTP
  async forgotPassword(email: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  // Xác thực OTP quên mật khẩu -> Nhận resetToken
  async verifyResetPasswordOtp(data: VerifyOtpDto): Promise<{ message: string; resetToken: string }> {
    return apiFetch<{ message: string; resetToken: string }>('/auth/forgot-password/verify-otp', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Đặt lại mật khẩu mới bằng resetToken
  async resetPassword(resetToken: string, newPassword: string, confirmNewPassword?: string): Promise<{ message: string }> {
    const confirm = confirmNewPassword && confirmNewPassword.trim() ? confirmNewPassword : newPassword;
    return apiFetch<{ message: string }>('/auth/forgot-password/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        resetToken,
        newPassword,
        confirmNewPassword: confirm,
      }),
    });
  },

  // Lấy thông tin tài khoản hiện tại
  async getProfile(): Promise<AuthUserResponse> {
    return apiFetch<AuthUserResponse>('/auth/me', {
      method: 'GET',
    });
  },

  // Cập nhật thông tin profile của người dùng hiện tại (PATCH /users/me)
  async updateMyProfile(data: {
    fullName?: string;
    phoneNumber?: string;
    avatarFile?: {
      uri: string;
      name?: string;
      type?: string;
      base64?: string | null;
      file?: any;
    } | null;
  }): Promise<{
    fullName: string;
    phoneNumber?: string;
    avatarUrl?: string;
  }> {
    const formData = new FormData();
    if (data.fullName !== undefined) {
      formData.append('fullName', data.fullName);
    }
    if (data.phoneNumber !== undefined) {
      formData.append('phoneNumber', data.phoneNumber);
    }
    if (data.avatarFile) {
      if (Platform.OS === 'web' && data.avatarFile.file) {
        formData.append('file', data.avatarFile.file);
      } else {
        const uri = data.avatarFile.uri;
        const rawExt = uri.split('?')[0].split('.').pop()?.toLowerCase();
        const ext =
          rawExt && ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(rawExt)
            ? rawExt
            : 'jpg';
        const mimeType =
          data.avatarFile.type && data.avatarFile.type.includes('/')
            ? data.avatarFile.type
            : ext === 'png'
              ? 'image/png'
              : ext === 'webp'
                ? 'image/webp'
                : 'image/jpeg';
        const fileName = data.avatarFile.name || `avatar-${Date.now()}.${ext}`;
        const base64Data = data.avatarFile.base64;

        // Expo SDK 58 (expo/fetch) convertFormDataAsync yêu cầu entry có phương thức `bytes(): Promise<Uint8Array>`
        formData.append('file', {
          uri,
          name: fileName,
          type: mimeType,
          bytes: async () => {
            if (base64Data) {
              return base64ToUint8Array(base64Data);
            }
            const fileRes = await fetch(uri);
            const arrayBuffer = await fileRes.arrayBuffer();
            return new Uint8Array(arrayBuffer);
          },
        } as any);
      }
    }
    return apiFetch('/users/me', {
      method: 'PATCH',
      body: formData,
    });
  },

  // Đổi mật khẩu (khi đã đăng nhập)
  async changePassword(
    oldPassword: string,
    newPassword: string,
    confirmNewPassword?: string
  ): Promise<{ message: string }> {
    const confirm =
      confirmNewPassword && confirmNewPassword.trim()
        ? confirmNewPassword
        : newPassword;
    return apiFetch<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        oldPassword,
        newPassword,
        confirmNewPassword: confirm,
      }),
    });
  },

  // Đăng xuất: xóa token local ngay lập tức và thu hồi session trên backend ở nền
  logout() {
    const token = getAuthToken();
    setAuthToken(null);
    if (token) {
      void apiFetch('/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        timeoutMs: 8000,
      }).catch(() => {});
    }
  },
};
