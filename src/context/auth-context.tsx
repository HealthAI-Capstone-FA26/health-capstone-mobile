import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ApiError, setAuthToken, setOnUnauthorized } from '../services/api';
import { BrandColors } from '@/constants/theme';
import {
  authService,
  type AuthUserResponse,
  type LoginDto,
  type RegisterDto,
  type VerifyOtpDto,
} from '../services/auth.service';
import {
  SuccessModal,
  type SuccessModalPayload,
} from '../components/ui/SuccessModal';
import { clearAllAppointmentReminders } from '../services/appointment-reminder.service';

const TOKEN_STORAGE_KEY = 'healthai_access_token';
const USER_STORAGE_KEY = 'healthai_auth_user';

const storage = {
  async get(key: string): Promise<string | null> {
    try {
      if (Platform.OS === 'web') {
        return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
      }
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
        return;
      }
      await SecureStore.setItemAsync(key, value);
    } catch {
      // Bỏ qua lỗi storage cục bộ để không chặn luồng đăng nhập
    }
  },
  async remove(key: string): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
        return;
      }
      await SecureStore.deleteItemAsync(key);
    } catch {
      // ignore
    }
  },
};

const serializeUser = (u: AuthUserResponse): string => {
  const { avatarPreviewUri: _omit, ...persistable } = u;
  return JSON.stringify(persistable);
};

interface AuthContextType {
  user: AuthUserResponse | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (data: LoginDto, rememberMe?: boolean) => Promise<AuthUserResponse>;
  register: (data: RegisterDto) => Promise<{ message: string }>;
  verifyRegisterOtp: (data: VerifyOtpDto) => Promise<AuthUserResponse>;
  logout: () => void;
  setUser: (user: AuthUserResponse | null) => void;
  showSuccessModal: (payload: SuccessModalPayload) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUserState] = useState<AuthUserResponse | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRestoring, setIsRestoring] = useState<boolean>(true);
  const [successModal, setSuccessModal] = useState<SuccessModalPayload | null>(null);

  const showSuccessModal = useCallback((payload: SuccessModalPayload) => {
    setSuccessModal(payload);
  }, []);

  const clearPersistedSession = useCallback(async () => {
    await Promise.all([
      storage.remove(TOKEN_STORAGE_KEY),
      storage.remove(USER_STORAGE_KEY),
    ]);
  }, []);

  const persistSession = useCallback(async (token: string, authUser: AuthUserResponse) => {
    await Promise.all([
      storage.set(TOKEN_STORAGE_KEY, token),
      storage.set(USER_STORAGE_KEY, serializeUser(authUser)),
    ]);
  }, []);

  const setUser = useCallback((nextUser: AuthUserResponse | null) => {
    setUserState(nextUser);
    if (nextUser) {
      // Chỉ cập nhật cache user nếu phiên hiện tại đang được ghi nhớ
      storage.get(TOKEN_STORAGE_KEY).then((storedToken) => {
        if (storedToken) {
          storage.set(USER_STORAGE_KEY, serializeUser(nextUser));
        }
      });
    }
  }, []);

  // Khôi phục phiên đăng nhập đã lưu khi mở lại app
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [storedToken, storedUserRaw] = await Promise.all([
          storage.get(TOKEN_STORAGE_KEY),
          storage.get(USER_STORAGE_KEY),
        ]);
        if (!active || !storedToken) return;

        setAuthToken(storedToken);

        let cachedUser: AuthUserResponse | null = null;
        if (storedUserRaw) {
          try {
            cachedUser = JSON.parse(storedUserRaw);
          } catch {
            cachedUser = null;
          }
        }

        if (cachedUser) {
          setAccessToken(storedToken);
          setUserState(cachedUser);
          setIsRestoring(false);
        }

        // Xác thực lại token với backend (nếu 401 thì tự đăng xuất, nếu lỗi mạng thì giữ cache)
        try {
          const freshUser = await authService.getProfile();
          if (!active) return;
          const mergedUser = cachedUser
            ? { ...cachedUser, ...freshUser, avatarUrl: freshUser.avatarUrl || cachedUser.avatarUrl }
            : freshUser;
          setAccessToken(storedToken);
          setUserState(mergedUser);
          await storage.set(USER_STORAGE_KEY, serializeUser(mergedUser));
        } catch (err) {
          if (!active) return;
          if (err instanceof ApiError && err.status === 401) {
            authService.logout();
            setUserState(null);
            setAccessToken(null);
            void clearAllAppointmentReminders();
            await clearPersistedSession();
          }
        }
      } finally {
        if (active) setIsRestoring(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [clearPersistedSession]);

  const login = async (data: LoginDto, rememberMe = true): Promise<AuthUserResponse> => {
    setIsLoading(true);
    try {
      const res = await authService.login(data);
      setUserState(res.user);
      setAccessToken(res.accessToken);
      if (rememberMe && res.accessToken) {
        await persistSession(res.accessToken, res.user);
      } else {
        await clearPersistedSession();
      }
      return res.user;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: RegisterDto): Promise<{ message: string }> => {
    setIsLoading(true);
    try {
      return await authService.register(data);
    } finally {
      setIsLoading(false);
    }
  };

  const verifyRegisterOtp = async (data: VerifyOtpDto): Promise<AuthUserResponse> => {
    setIsLoading(true);
    try {
      const res = await authService.verifyRegisterOtp(data);
      setUserState(res.user);
      if (res.accessToken) {
        setAccessToken(res.accessToken);
        await persistSession(res.accessToken, res.user);
      }
      return res.user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = useCallback(() => {
    authService.logout();
    setUserState(null);
    setAccessToken(null);
    void clearAllAppointmentReminders();
    void clearPersistedSession();
  }, [clearPersistedSession]);

  useEffect(() => {
    setOnUnauthorized(logout);
    return () => setOnUnauthorized(null);
  }, [logout]);

  if (isRestoring) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: BrandColors.surface }}>
        <ActivityIndicator size="large" color={BrandColors.primary} />
      </View>
    );
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isAuthenticated: !!user && !!accessToken,
        isLoading,
        login,
        register,
        verifyRegisterOtp,
        logout,
        setUser,
        showSuccessModal,
      }}
    >
      {children}
      <SuccessModal
        payload={successModal}
        onClose={() => setSuccessModal(null)}
      />
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
