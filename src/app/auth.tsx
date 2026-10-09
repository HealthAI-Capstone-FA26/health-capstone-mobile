import React from 'react';
import { useRouter } from 'expo-router';
import { AuthScreen } from '../components/auth/AuthScreen';

export default function AuthPage() {
  const router = useRouter();

  const handleAuthSuccess = () => {
    // Chuyển hướng về trang chủ sau khi đăng nhập thành công
    router.replace('/');
  };

  return <AuthScreen onSuccess={handleAuthSuccess} />;
}
