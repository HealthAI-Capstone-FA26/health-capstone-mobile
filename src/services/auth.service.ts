import { Platform } from 'react-native';
import { apiFetch, setAuthToken } from './api';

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
        formData.append('file', {
          uri,
          name: fileName,
          type: mimeType,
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

  // Đăng xuất
  logout() {
    setAuthToken(null);
  },
};
