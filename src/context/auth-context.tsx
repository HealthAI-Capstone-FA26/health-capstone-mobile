import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  authService,
  type AuthUserResponse,
  type LoginDto,
  type RegisterDto,
  type VerifyOtpDto,
} from '../services/auth.service';

interface AuthContextType {
  user: AuthUserResponse | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (data: LoginDto) => Promise<AuthUserResponse>;
  register: (data: RegisterDto) => Promise<{ message: string }>;
  verifyRegisterOtp: (data: VerifyOtpDto) => Promise<AuthUserResponse>;
  logout: () => void;
  setUser: (user: AuthUserResponse | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUserResponse | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const login = async (data: LoginDto): Promise<AuthUserResponse> => {
    setIsLoading(true);
    try {
      const res = await authService.login(data);
      setUser(res.user);
      setAccessToken(res.accessToken);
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
      setUser(res.user);
      if (res.accessToken) {
        setAccessToken(res.accessToken);
      }
      return res.user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    authService.logout();
    setUser(null);
    setAccessToken(null);
  };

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
      }}
    >
      {children}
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
