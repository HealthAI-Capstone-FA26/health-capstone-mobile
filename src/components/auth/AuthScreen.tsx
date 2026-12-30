import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Image,
  Dimensions,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
  useWindowDimensions,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { authService } from '../../services/auth.service';
import { useAuth } from '../../context/auth-context';

type ScreenView = 'welcome' | 'login' | 'register' | 'forgot-password';
type AuthStep = 'form' | 'otp' | 'reset-password';

interface AuthScreenProps {
  onSuccess?: () => void;
}

// Decorative Dot Grid Component
const DotGrid: React.FC<{ rows: number; cols: number; color?: string }> = ({
  rows,
  cols,
  color = '#7dd3fc',
}) => (
  <View style={styles.dotGridContainer}>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <View key={`r-${rIdx}`} style={styles.dotGridRow}>
        {Array.from({ length: cols }).map((_, cIdx) => (
          <View
            key={`c-${cIdx}`}
            style={[styles.gridDot, { backgroundColor: color }]}
          />
        ))}
      </View>
    ))}
  </View>
);

// Decorative Outline Medical Cross (+) Component
const MedicalCross: React.FC<{ size?: number; color?: string }> = ({
  size = 28,
  color = '#7dd3fc',
}) => (
  <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
    <View
      style={{
        position: 'absolute',
        width: size,
        height: size * 0.35,
        borderRadius: size * 0.12,
        borderWidth: 2,
        borderColor: color,
        backgroundColor: 'transparent',
      }}
    />
    <View
      style={{
        position: 'absolute',
        width: size * 0.35,
        height: size,
        borderRadius: size * 0.12,
        borderWidth: 2,
        borderColor: color,
        backgroundColor: 'transparent',
      }}
    />
  </View>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    login: contextLogin,
    verifyRegisterOtp: contextVerifyOtp,
    logout,
    showSuccessModal,
  } = useAuth();
  const { width: screenWidth } = useWindowDimensions();

  // Screen modes
  const [viewMode, setViewMode] = useState<ScreenView>('welcome');
  const [step, setStep] = useState<AuthStep>('form');
  const [activeSlide, setActiveSlide] = useState(0);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetToken, setResetToken] = useState('');

  // UI Enhancement states
  const [focusedInput, setFocusedInput] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const sliderRef = useRef<FlatList>(null);

  // Input Refs để đảm bảo chạm vào bất kỳ đâu trên ô input (kể cả icon/viền) đều kích hoạt bàn phím ngay lập tức
  const loginEmailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const loginPasswordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const regFullNameRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const regEmailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const regPhoneRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const regPasswordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const regConfirmPasswordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const forgotEmailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const otpInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const resetPasswordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmResetPasswordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Slider definition
  const SLIDES = [
    {
      id: 'slide-1',
      image: require('@/assets/images/onboarding_consult.png'),
      title: 'Đặt lịch khám bệnh trực tuyến',
      description: 'Đặt lịch khám bệnh nhanh chóng, không cần phải xếp hàng chờ đợi lấy số',
      type: 'consult',
    },
    {
      id: 'slide-2',
      image: require('@/assets/images/onboarding_doctor.png'),
      title: 'Xem hồ sơ sức khoẻ cá nhân',
      description: 'Quản lý hồ sơ sức khoẻ, kết quả khám chữa bệnh',
      type: 'record',
    },
  ];

  // Auto-scroll slider smoothly
  useEffect(() => {
    if (viewMode !== 'welcome' || isAuthenticated) return;
    const interval = setInterval(() => {
      setActiveSlide((prev) => {
        const next = (prev + 1) % SLIDES.length;
        sliderRef.current?.scrollToOffset({
          offset: next * screenWidth,
          animated: true,
        });
        return next;
      });
    }, 4500);
    return () => clearInterval(interval);
  }, [viewMode, isAuthenticated, screenWidth]);

  const clearMessages = () => {
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleSlideScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const slideIndex = Math.round(event.nativeEvent.contentOffset.x / screenWidth);
    if (slideIndex !== activeSlide && slideIndex >= 0 && slideIndex < SLIDES.length) {
      setActiveSlide(slideIndex);
    }
  };

  const goToSlide = (index: number) => {
    setActiveSlide(index);
    sliderRef.current?.scrollToOffset({
      offset: index * screenWidth,
      animated: true,
    });
  };

  // Tính độ mạnh mật khẩu
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, text: '', color: '#e2e8f0' };
    if (pass.length < 6) return { score: 1, text: 'Quá ngắn', color: '#ef4444' };
    const hasNum = /\d/.test(pass);
    const hasLetter = /[a-zA-Z]/.test(pass);
    if (pass.length >= 8 && hasNum && hasLetter) {
      return { score: 3, text: 'Rất mạnh', color: '#10b981' };
    }
    return { score: 2, text: 'Trung bình', color: '#f59e0b' };
  };

  const passwordStrength = getPasswordStrength(password);

  // 1. Xử lý Đăng Nhập
  const handleLogin = async () => {
    clearMessages();
    if (!email.trim()) {
      setErrorMessage('Vui lòng nhập địa chỉ Email hoặc Số điện thoại.');
      return;
    }
    if (!password) {
      setErrorMessage('Vui lòng nhập Mật khẩu.');
      return;
    }

    setIsSubmitting(true);
    try {
      await contextLogin(
        {
          email: email.trim().toLowerCase(),
          password,
        },
        rememberMe
      );
      setSuccessMessage('Đăng nhập thành công!');
      if (onSuccess) {
        onSuccess();
      } else {
        router.replace('/');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 2. Xử lý Đăng Ký
  const handleRegister = async () => {
    clearMessages();
    if (!fullName.trim()) {
      setErrorMessage('Vui lòng nhập Họ và tên.');
      return;
    }
    if (!email.trim()) {
      setErrorMessage('Vui lòng nhập địa chỉ Email.');
      return;
    }
    const cleanPhone = phoneNumber.trim();
    if (cleanPhone && !/^0\d{9}$/.test(cleanPhone)) {
      setErrorMessage('Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0 (vd: 0912345678).');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Mật khẩu phải có ít nhất 8 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Mật khẩu xác nhận không khớp.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.register({
        email: email.trim().toLowerCase(),
        password,
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
      });
      setSuccessMessage(res?.message || 'Mã xác thực OTP đã được gửi tới email của bạn.');
      setStep('otp');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Đăng ký thất bại. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. Xử lý Xác thực OTP Đăng ký
  const handleVerifyOtp = async () => {
    clearMessages();
    if (!otpCode.trim() || otpCode.trim().length < 6) {
      setErrorMessage('Vui lòng nhập mã OTP 6 chữ số hợp lệ.');
      return;
    }

    setIsSubmitting(true);
    try {
      await contextVerifyOtp({
        email: email.trim().toLowerCase(),
        otp: otpCode.trim(),
      });
      await contextLogin(
        {
          email: email.trim().toLowerCase(),
          password,
        },
        rememberMe
      );
      showSuccessModal({
        title: 'Kích hoạt thành công',
        message: 'Tài khoản của bạn đã được kích hoạt thành công và sẵn sàng sử dụng.',
        buttonLabel: 'Bắt đầu ngay',
      });
      if (onSuccess) {
        onSuccess();
      } else {
        router.replace('/');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 4. Xử lý Quên Mật Khẩu
  const handleForgotPassword = async () => {
    clearMessages();
    if (!email.trim()) {
      setErrorMessage('Vui lòng nhập địa chỉ Email để lấy lại mật khẩu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.forgotPassword(email.trim().toLowerCase());
      setSuccessMessage(res?.message || 'Mã OTP đặt lại mật khẩu đã được gửi đến email của bạn.');
      setStep('otp');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Không tìm thấy tài khoản với email này.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 5. Xử lý Xác thực OTP Quên Mật Khẩu
  const handleVerifyResetOtp = async () => {
    clearMessages();
    if (!otpCode.trim() || otpCode.trim().length < 6) {
      setErrorMessage('Vui lòng nhập mã OTP 6 chữ số.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.verifyResetPasswordOtp({
        email: email.trim().toLowerCase(),
        otp: otpCode.trim(),
      });
      setResetToken(res.resetToken);
      setSuccessMessage('Xác thực OTP thành công. Vui lòng nhập mật khẩu mới.');
      setStep('reset-password');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 6. Đặt lại Mật Khẩu Mới (2 bước kiểm tra: độ dài >= 8 và mật khẩu xác nhận phải khớp)
  const handleResetPassword = async () => {
    clearMessages();
    if (newPassword.length < 8) {
      setErrorMessage('Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.resetPassword(resetToken, newPassword, confirmNewPassword);
      Alert.alert('Thành công 🎉', res?.message || 'Đổi mật khẩu thành công! Vui lòng đăng nhập lại bằng mật khẩu mới.');
      setNewPassword('');
      setConfirmNewPassword('');
      setResetToken('');
      setViewMode('login');
      setStep('form');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Đặt lại mật khẩu thất bại. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================================
  // VIEW: ĐÃ ĐĂNG NHẬP (PROFILE / LOGOUT)
  // =========================================================================
  if (isAuthenticated && user) {
    return (
      <SafeAreaView style={styles.safeAreaWhite}>
        <View style={styles.authenticatedContainer}>
          <View style={styles.topBrandHeader}>
            <Image
              source={require('@/assets/images/logo.png')}
              style={styles.brandLogoImage}
              resizeMode="contain"
            />
            <View style={styles.brandTextGroup}>
              <Text style={styles.brandTitleLine1}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
              <Text style={styles.brandTitleLine2}>THÀNH PHỐ HỒ CHÍ MINH</Text>
              <Text style={styles.brandSlogan}>Chăm sóc tận tâm - Nâng tầm sự sống</Text>
            </View>
          </View>

          <View style={styles.profileCard}>
            <View style={styles.profileAvatar}>
              <Ionicons name="person" size={40} color="#005284" />
            </View>
            <Text style={styles.profileName}>{user.fullName || user.email}</Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>
                {user.actorRole === 'PATIENT' ? 'Bệnh nhân' : user.actorRole || 'Thành viên'}
              </Text>
            </View>
            <Text style={styles.profileEmail}>{user.email}</Text>

            <View style={styles.profileActions}>
              <TouchableOpacity
                style={styles.homeActionButton}
                onPress={() => router.replace('/')}
              >
                <Ionicons name="home-outline" size={18} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.homeActionText}>Về Trang Chủ</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.logoutActionButton}
                onPress={() => {
                  logout();
                  setViewMode('welcome');
                }}
              >
                <Ionicons name="log-out-outline" size={18} color="#e11d48" style={{ marginRight: 6 }} />
                <Text style={styles.logoutActionText}>Đăng Xuất</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // VIEW: ONBOARDING / LANDING SCREEN (KHI MỚI MỞ APP)
  // =========================================================================
  if (viewMode === 'welcome') {
    return (
      <SafeAreaView style={styles.safeAreaWhite}>
        {/* Ambient background glows */}
        <View style={styles.ambientGlowWelcome1} pointerEvents="none" />
        <View style={styles.ambientGlowWelcome2} pointerEvents="none" />
        <View style={styles.welcomeContainer}>
          {/* Top Brand Header */}
          <View style={styles.welcomeHeaderRow}>
            <View style={styles.topBrandHeader}>
              <Image
                source={require('@/assets/images/logo.png')}
                style={styles.brandLogoImage}
                resizeMode="contain"
              />
              <View style={styles.brandTextGroup}>
                <Text style={styles.brandTitleLine1}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
                <Text style={styles.brandTitleLine2}>THÀNH PHỐ HỒ CHÍ MINH</Text>
                <Text style={styles.brandTitleEn}>4AM CARDIOLOGY CLINIC HCMC</Text>
                <Text style={styles.brandSlogan}>Chăm sóc tận tâm - Nâng tầm sự sống</Text>
              </View>
            </View>

            {/* Top Right Decorative Dot Grid */}
            <View style={styles.topRightDots}>
              <DotGrid rows={4} cols={5} color="#7dd3fc" />
            </View>
          </View>

          {/* Carousel Slider */}
          <View style={styles.carouselWrapper}>
            <FlatList
              ref={sliderRef}
              data={SLIDES}
              keyExtractor={(item) => item.id}
              horizontal
              pagingEnabled
              snapToInterval={screenWidth}
              snapToAlignment="start"
              decelerationRate="fast"
              bounces={false}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleSlideScroll}
              getItemLayout={(_, index) => ({
                length: screenWidth,
                offset: screenWidth * index,
                index,
              })}
              renderItem={({ item, index }) => (
                <View style={[styles.slideItem, { width: screenWidth }]}>
                  {/* Decorative illustration container */}
                  <View style={styles.imageOuterFrame}>
                    {/* Background decorative elements based on slide */}
                    {index === 0 ? (
                      <View style={styles.slide1Accents}>
                        <View style={styles.slide1BackgroundCurve} />
                        <View style={styles.slide1DotGrid}>
                          <DotGrid rows={5} cols={3} color="#7dd3fc" />
                        </View>
                      </View>
                    ) : (
                      <View style={styles.slide2Accents}>
                        <View style={styles.slide2LeftWave} />
                        <View style={styles.slide2CrossTop}>
                          <MedicalCross size={28} color="#7dd3fc" />
                        </View>
                        <View style={styles.slide2CrossBottom}>
                          <MedicalCross size={34} color="#7dd3fc" />
                        </View>
                        <View style={styles.slide2DotGrid}>
                          <DotGrid rows={4} cols={4} color="#7dd3fc" />
                        </View>
                      </View>
                    )}

                    {/* Doctor Consultation Image */}
                    <View style={styles.imageCardContainer}>
                      <Image
                        source={item.image}
                        style={styles.slideDoctorImage}
                        resizeMode="cover"
                      />
                    </View>
                  </View>

                  {/* Slide Titles */}
                  <View style={styles.slideTextContainer}>
                    <Text style={styles.slideMainTitle}>{item.title}</Text>
                    <Text style={styles.slideSubDescription}>{item.description}</Text>
                  </View>
                </View>
              )}
            />

            {/* Pagination Indicators */}
            <View style={styles.paginationRow}>
              {SLIDES.map((_, idx) => (
                <TouchableOpacity
                  key={`dot-${idx}`}
                  onPress={() => goToSlide(idx)}
                  activeOpacity={0.8}
                  style={[
                    styles.paginationDot,
                    activeSlide === idx ? styles.paginationDotActive : styles.paginationDotInactive,
                  ]}
                />
              ))}
            </View>
          </View>

          {/* Bottom 2 Buttons: Đăng nhập & Đăng ký */}
          <View style={styles.bottomButtonsContainer}>
            <TouchableOpacity
              style={styles.primaryLoginButton}
              onPress={() => {
                clearMessages();
                setViewMode('login');
                setStep('form');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryLoginButtonText}>Đăng nhập</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.primaryRegisterButton}
              onPress={() => {
                clearMessages();
                setViewMode('register');
                setStep('form');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryRegisterButtonText}>Đăng ký</Text>
            </TouchableOpacity>
          </View>

          {/* Bottom decorative cyan semicircle arc */}
          <View style={styles.bottomArcWrapper}>
            <View style={styles.bottomArc} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // VIEW: FORMS (ĐĂNG NHẬP / ĐĂNG KÝ / QUÊN MẬT KHẨU / OTP)
  // Giao diện nâng cấp hiện đại chuẩn Y tế số
  // =========================================================================
  return (
    <SafeAreaView style={styles.safeAreaForm}>
      {/* Mobbin Ambient Medical Background Glows */}
      <View style={styles.ambientGlowTopRight} pointerEvents="none" />
      <View style={styles.ambientGlowBottomLeft} pointerEvents="none" />
      <View style={styles.ambientGlowCenter} pointerEvents="none" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={Platform.OS === 'ios'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollFormContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Bar with Back Button */}
          <View style={styles.formTopBar}>
            <TouchableOpacity
              style={styles.backCircleBtn}
              onPress={() => {
                clearMessages();
                if (step !== 'form') {
                  setStep('form');
                } else {
                  setViewMode('welcome');
                }
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={20} color="#0f172a" />
            </TouchableOpacity>
            <View style={styles.topSecurityBadge}>
              <View style={styles.livePulseDot} />
              <Ionicons name="shield-checkmark" size={13} color="#059669" />
              <Text style={styles.topSecurityText}>Cổng Y Tế Bảo Mật</Text>
            </View>
          </View>

          {/* Hospital Branding Header */}
          <View style={styles.formBrandHeader}>
            <View style={styles.formLogoBox}>
              <Image
                source={require('@/assets/images/logo.png')}
                style={styles.formLogoImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.formHospitalTitle}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
            <Text style={styles.formHospitalSubtitle}>
              Hệ thống Khám Chữa Bệnh &amp; Hồ Sơ Tim Mạch Điện Tử
            </Text>
            <View style={styles.ecgPulseBadge}>
              <Ionicons name="pulse" size={13} color="#005284" />
              <Text style={styles.ecgPulseText}>Smart Health AI 4.0 • Tiêu Chuẩn Quốc Tế</Text>
            </View>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            {/* Top Toggle Tabs (when in form step) */}
            {step === 'form' && viewMode !== 'forgot-password' && (
              <View style={styles.tabContainer}>
                <TouchableOpacity
                  style={[styles.tabButton, viewMode === 'login' && styles.tabButtonActive]}
                  onPress={() => {
                    clearMessages();
                    setViewMode('login');
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="log-in-outline"
                    size={16}
                    color={viewMode === 'login' ? '#005284' : '#64748b'}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={[styles.tabText, viewMode === 'login' && styles.tabTextActive]}>
                    ĐĂNG NHẬP
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.tabButton, viewMode === 'register' && styles.tabButtonActive]}
                  onPress={() => {
                    clearMessages();
                    setViewMode('register');
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="person-add-outline"
                    size={16}
                    color={viewMode === 'register' ? '#005284' : '#64748b'}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={[styles.tabText, viewMode === 'register' && styles.tabTextActive]}>
                    ĐĂNG KÝ
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Greeting Header inside Card */}
            {step === 'form' && (
              <View style={styles.cardGreetingBox}>
                <Text style={styles.cardGreetingTitle}>
                  {viewMode === 'login'
                    ? 'Chào mừng trở lại! 👋'
                    : viewMode === 'register'
                    ? 'Tạo tài khoản bệnh nhân 🩺'
                    : 'Khôi phục mật khẩu 🔐'}
                </Text>
                <Text style={styles.cardGreetingSubtitle}>
                  {viewMode === 'login'
                    ? 'Đăng nhập để theo dõi hồ sơ tim mạch & lịch tái khám'
                    : viewMode === 'register'
                    ? 'Chỉ mất 1 phút để kết nối trực tiếp với bác sĩ chuyên khoa'
                    : 'Nhập email đã đăng ký để nhận mã OTP xác thực'}
                </Text>
              </View>
            )}

            {/* Error Message Box */}
            {errorMessage ? (
              <View style={styles.alertError}>
                <Ionicons name="alert-circle" size={18} color="#e11d48" style={styles.alertIcon} />
                <Text style={styles.alertErrorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Success Message Box */}
            {successMessage ? (
              <View style={styles.alertSuccess}>
                <Ionicons name="checkmark-circle" size={18} color="#059669" style={styles.alertIcon} />
                <Text style={styles.alertSuccessText}>{successMessage}</Text>
              </View>
            ) : null}

            {/* FORM 1: ĐĂNG NHẬP (SIGN IN) */}
            {step === 'form' && viewMode === 'login' && (
              <View style={styles.formInputsContainer}>
                {/* Input Email */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email hoặc Số điện thoại *</Text>
                  <Pressable
                    style={[
                      styles.inputWrapper,
                      focusedInput === 'email' && styles.inputWrapperFocused,
                    ]}
                    onPress={() => loginEmailRef.current?.focus()}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={18}
                      color={focusedInput === 'email' ? '#005284' : '#64748b'}
                      style={styles.fieldIcon}
                    />
                    <TextInput
                      ref={loginEmailRef}
                      style={styles.textInput}
                      placeholder="vd: patient@gmail.com"
                      placeholderTextColor="#94a3b8"
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => setFocusedInput('email')}
                      onBlur={() => setFocusedInput(null)}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </Pressable>
                </View>

                {/* Input Password */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Mật khẩu *</Text>
                  <Pressable
                    style={[
                      styles.inputWrapper,
                      focusedInput === 'password' && styles.inputWrapperFocused,
                    ]}
                    onPress={() => loginPasswordRef.current?.focus()}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={18}
                      color={focusedInput === 'password' ? '#005284' : '#64748b'}
                      style={styles.fieldIcon}
                    />
                    <TextInput
                      ref={loginPasswordRef}
                      style={styles.textInput}
                      placeholder="Nhập mật khẩu"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setFocusedInput('password')}
                      onBlur={() => setFocusedInput(null)}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.eyeButton}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#64748b"
                      />
                    </TouchableOpacity>
                  </Pressable>
                </View>

                {/* Remember Me & Forgot Password */}
                <View style={styles.rememberRow}>
                  <TouchableOpacity
                    style={styles.checkboxRow}
                    onPress={() => setRememberMe(!rememberMe)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={rememberMe ? 'checkbox' : 'square-outline'}
                      size={19}
                      color={rememberMe ? '#005284' : '#94a3b8'}
                    />
                    <Text style={styles.rememberText}>Ghi nhớ đăng nhập</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => {
                      clearMessages();
                      setViewMode('forgot-password');
                    }}
                  >
                    <Text style={styles.forgotPasswordText}>Quên mật khẩu?</Text>
                  </TouchableOpacity>
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  style={styles.formSubmitButton}
                  onPress={handleLogin}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <View style={styles.submitBtnContent}>
                      <Text style={styles.formSubmitButtonText}>ĐĂNG NHẬP VÀO HỆ THỐNG</Text>
                      <Ionicons name="arrow-forward" size={16} color="#ffffff" />
                    </View>
                  )}
                </TouchableOpacity>

                {/* Switch to Register */}
                <View style={styles.switchModeRow}>
                  <Text style={styles.switchModeText}>Chưa có tài khoản bệnh nhân? </Text>
                  <TouchableOpacity
                    onPress={() => {
                      clearMessages();
                      setViewMode('register');
                    }}
                  >
                    <Text style={styles.switchModeHighlight}>Đăng ký ngay</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* FORM 2: ĐĂNG KÝ (SIGN UP) */}
            {step === 'form' && viewMode === 'register' && (
              <View style={styles.formInputsContainer}>
                {/* Họ và tên */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Họ và tên bệnh nhân *</Text>
                  <Pressable
                    style={[
                      styles.inputWrapper,
                      focusedInput === 'fullName' && styles.inputWrapperFocused,
                    ]}
                    onPress={() => regFullNameRef.current?.focus()}
                  >
                    <Ionicons
                      name="person-outline"
                      size={18}
                      color={focusedInput === 'fullName' ? '#005284' : '#64748b'}
                      style={styles.fieldIcon}
                    />
                    <TextInput
                      ref={regFullNameRef}
                      style={styles.textInput}
                      placeholder="vd: Nguyễn Văn A"
                      placeholderTextColor="#94a3b8"
                      value={fullName}
                      onChangeText={setFullName}
                      onFocus={() => setFocusedInput('fullName')}
                      onBlur={() => setFocusedInput(null)}
                    />
                  </Pressable>
                </View>

                {/* Email */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email liên hệ *</Text>
                  <Pressable
                    style={[
                      styles.inputWrapper,
                      focusedInput === 'regEmail' && styles.inputWrapperFocused,
                    ]}
                    onPress={() => regEmailRef.current?.focus()}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={18}
                      color={focusedInput === 'regEmail' ? '#005284' : '#64748b'}
                      style={styles.fieldIcon}
                    />
                    <TextInput
                      ref={regEmailRef}
                      style={styles.textInput}
                      placeholder="vd: patient@gmail.com"
                      placeholderTextColor="#94a3b8"
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => setFocusedInput('regEmail')}
                      onBlur={() => setFocusedInput(null)}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </Pressable>
                </View>

                {/* SĐT */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Số điện thoại</Text>
                  <Pressable
                    style={[
                      styles.inputWrapper,
                      focusedInput === 'phone' && styles.inputWrapperFocused,
                    ]}
                    onPress={() => regPhoneRef.current?.focus()}
                  >
                    <Ionicons
                      name="call-outline"
                      size={18}
                      color={focusedInput === 'phone' ? '#005284' : '#64748b'}
                      style={styles.fieldIcon}
                    />
                    <TextInput
                      ref={regPhoneRef}
                      style={styles.textInput}
                      placeholder="vd: 0912345678"
                      placeholderTextColor="#94a3b8"
                      value={phoneNumber}
                      onChangeText={(v) => setPhoneNumber(v.replace(/\D/g, '').slice(0, 10))}
                      onFocus={() => setFocusedInput('phone')}
                      onBlur={() => setFocusedInput(null)}
                      keyboardType="phone-pad"
                      maxLength={10}
                    />
                  </Pressable>
                </View>

                {/* Mật khẩu */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Mật khẩu (tối thiểu 6 ký tự) *</Text>
                  <Pressable
                    style={[
                      styles.inputWrapper,
                      focusedInput === 'regPass' && styles.inputWrapperFocused,
                    ]}
                    onPress={() => regPasswordRef.current?.focus()}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={18}
                      color={focusedInput === 'regPass' ? '#005284' : '#64748b'}
                      style={styles.fieldIcon}
                    />
                    <TextInput
                      ref={regPasswordRef}
                      style={styles.textInput}
                      placeholder="Tạo mật khẩu"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setFocusedInput('regPass')}
                      onBlur={() => setFocusedInput(null)}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.eyeButton}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#64748b"
                      />
                    </TouchableOpacity>
                  </Pressable>

                  {/* Password Strength Meter */}
                  {password.length > 0 && (
                    <View style={styles.strengthMeterRow}>
                      <View style={styles.strengthBarsRow}>
                        <View
                          style={[
                            styles.strengthBar,
                            { backgroundColor: passwordStrength.score >= 1 ? passwordStrength.color : '#e2e8f0' },
                          ]}
                        />
                        <View
                          style={[
                            styles.strengthBar,
                            { backgroundColor: passwordStrength.score >= 2 ? passwordStrength.color : '#e2e8f0' },
                          ]}
                        />
                        <View
                          style={[
                            styles.strengthBar,
                            { backgroundColor: passwordStrength.score >= 3 ? passwordStrength.color : '#e2e8f0' },
                          ]}
                        />
                      </View>
                      <Text style={[styles.strengthText, { color: passwordStrength.color }]}>
                        {passwordStrength.text}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Xác nhận mật khẩu */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Xác nhận mật khẩu *</Text>
                  <Pressable
                    style={[
                      styles.inputWrapper,
                      focusedInput === 'confirmPass' && styles.inputWrapperFocused,
                    ]}
                    onPress={() => regConfirmPasswordRef.current?.focus()}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={18}
                      color={focusedInput === 'confirmPass' ? '#005284' : '#64748b'}
                      style={styles.fieldIcon}
                    />
                    <TextInput
                      ref={regConfirmPasswordRef}
                      style={styles.textInput}
                      placeholder="Nhập lại mật khẩu"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showConfirmPassword}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      onFocus={() => setFocusedInput('confirmPass')}
                      onBlur={() => setFocusedInput(null)}
                    />
                    <TouchableOpacity
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={styles.eyeButton}
                    >
                      <Ionicons
                        name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#64748b"
                      />
                    </TouchableOpacity>
                  </Pressable>
                </View>

                {/* Submit Register Button */}
                <TouchableOpacity
                  style={styles.cyanSubmitButton}
                  onPress={handleRegister}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.formSubmitButtonText}>TIẾP TỤC &amp; NHẬN MÃ OTP</Text>
                  )}
                </TouchableOpacity>

                {/* Switch to Login */}
                <View style={styles.switchModeRow}>
                  <Text style={styles.switchModeText}>Đã có tài khoản? </Text>
                  <TouchableOpacity
                    onPress={() => {
                      clearMessages();
                      setViewMode('login');
                    }}
                  >
                    <Text style={styles.switchModeHighlight}>Đăng nhập</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* FORM 3: QUÊN MẬT KHẨU */}
            {step === 'form' && viewMode === 'forgot-password' && (
              <View style={styles.formInputsContainer}>
                <View style={styles.forgotHeaderBox}>
                  <View style={styles.forgotIconCircle}>
                    <Ionicons name="key-outline" size={28} color="#005284" />
                  </View>
                  <Text style={styles.stepTitle}>Khôi Phục Mật Khẩu</Text>
                  <Text style={styles.stepSubtitle}>
                    Nhập email đã đăng ký để nhận mã OTP xác thực đặt lại mật khẩu mới an toàn.
                  </Text>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email của bạn *</Text>
                  <Pressable
                    style={styles.inputWrapper}
                    onPress={() => forgotEmailRef.current?.focus()}
                  >
                    <Ionicons name="mail-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      ref={forgotEmailRef}
                      style={styles.textInput}
                      placeholder="vd: patient@gmail.com"
                      placeholderTextColor="#94a3b8"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </Pressable>
                </View>

                <TouchableOpacity
                  style={styles.formSubmitButton}
                  onPress={handleForgotPassword}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.formSubmitButtonText}>GỬI MÃ OTP XÁC THỰC</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => {
                    clearMessages();
                    setViewMode('login');
                  }}
                >
                  <Text style={styles.secondaryButtonText}>Quay lại Đăng nhập</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 2: NHẬP MÃ OTP 6 SỐ RIÊNG BIỆT (HIGH-END PIN BOXES) */}
            {step === 'otp' && (
              <View style={styles.formInputsContainer}>
                <View style={styles.otpHeader}>
                  <View style={styles.otpIconBadge}>
                    <Ionicons name="shield-checkmark" size={28} color="#005284" />
                  </View>
                  <Text style={styles.stepTitle}>Xác Thực Mã OTP</Text>
                  <Text style={styles.stepSubtitle}>
                    Mã xác thực gồm 6 chữ số đã được gửi tới email:{'\n'}
                    <Text style={styles.boldEmail}>{email}</Text>
                  </Text>
                </View>

                {/* 6 Discrete PIN Boxes Visualizer */}
                <Pressable
                  style={styles.pinBoxesContainer}
                  onPress={() => otpInputRef.current?.focus()}
                >
                  {Array.from({ length: 6 }).map((_, idx) => {
                    const digit = otpCode[idx] || '';
                    const isCurrent = otpCode.length === idx;
                    return (
                      <View
                        key={`pin-${idx}`}
                        style={[
                          styles.pinDigitBox,
                          digit ? styles.pinDigitBoxFilled : null,
                          isCurrent ? styles.pinDigitBoxCurrent : null,
                        ]}
                      >
                        <Text style={styles.pinDigitText}>{digit || ''}</Text>
                      </View>
                    );
                  })}
                </Pressable>

                {/* Real TextInput */}
                <Pressable
                  style={styles.hiddenInputWrapper}
                  onPress={() => otpInputRef.current?.focus()}
                >
                  <TextInput
                    key="otp-code-input"
                    ref={otpInputRef}
                    style={styles.hiddenTextInput}
                    placeholder="Nhập 6 số OTP"
                    placeholderTextColor="#cbd5e1"
                    value={otpCode}
                    onChangeText={setOtpCode}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                  />
                </Pressable>

                <TouchableOpacity
                  style={styles.formSubmitButton}
                  onPress={viewMode === 'register' ? handleVerifyOtp : handleVerifyResetOtp}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.formSubmitButtonText}>XÁC THỰC MÃ OTP</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={viewMode === 'register' ? handleRegister : handleForgotPassword}
                  disabled={isSubmitting}
                >
                  <Text style={styles.secondaryButtonText}>Gửi lại mã OTP</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => setStep('form')}
                >
                  <Text style={styles.secondaryButtonText}>Quay lại chỉnh sửa email</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 3: TẠO MẬT KHẨU MỚI (YÊU CẦU NHẬP 2 LẦN ĐỐI CHIẾU) */}
            {step === 'reset-password' && (
              <View key="step-reset-password" style={styles.formInputsContainer}>
                <View style={styles.forgotHeaderBox}>
                  <View
                    style={[
                      styles.forgotIconCircle,
                      { backgroundColor: '#dcfce7', borderColor: '#bbf7d0' },
                    ]}
                  >
                    <Ionicons name="shield-checkmark" size={26} color="#15803d" />
                  </View>
                  <Text style={styles.stepTitle}>Tạo Mật Khẩu Mới</Text>
                  <Text style={styles.stepSubtitle}>
                    Vui lòng nhập mật khẩu mới và xác nhận lại để hoàn tất khôi phục tài khoản.
                  </Text>
                </View>

                {/* Input 1: Mật khẩu mới */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Mật khẩu mới (tối thiểu 8 ký tự) *</Text>
                  <Pressable
                    style={[
                      styles.inputWrapper,
                      focusedInput === 'newPass' && styles.inputWrapperFocused,
                    ]}
                    onPress={() => resetPasswordRef.current?.focus()}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={18}
                      color={focusedInput === 'newPass' ? '#005284' : '#64748b'}
                      style={styles.fieldIcon}
                    />
                    <TextInput
                      key="reset-new-password"
                      ref={resetPasswordRef}
                      style={[styles.textInput, { letterSpacing: 0 }]}
                      placeholder="Nhập mật khẩu mới"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showNewPassword}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      onFocus={() => setFocusedInput('newPass')}
                      onBlur={() => setFocusedInput(null)}
                    />
                    <TouchableOpacity
                      onPress={() => setShowNewPassword(!showNewPassword)}
                      style={styles.eyeButton}
                    >
                      <Ionicons
                        name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#64748b"
                      />
                    </TouchableOpacity>
                  </Pressable>
                </View>

                {/* Input 2: Xác nhận mật khẩu mới (Lần 2) */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Xác nhận mật khẩu mới *</Text>
                  <Pressable
                    style={[
                      styles.inputWrapper,
                      focusedInput === 'confirmNewPass' && styles.inputWrapperFocused,
                    ]}
                    onPress={() => confirmResetPasswordRef.current?.focus()}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={18}
                      color={focusedInput === 'confirmNewPass' ? '#005284' : '#64748b'}
                      style={styles.fieldIcon}
                    />
                    <TextInput
                      key="reset-confirm-password"
                      ref={confirmResetPasswordRef}
                      style={[styles.textInput, { letterSpacing: 0 }]}
                      placeholder="Nhập lại mật khẩu mới"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showConfirmNewPassword}
                      value={confirmNewPassword}
                      onChangeText={setConfirmNewPassword}
                      onFocus={() => setFocusedInput('confirmNewPass')}
                      onBlur={() => setFocusedInput(null)}
                    />
                    <TouchableOpacity
                      onPress={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                      style={styles.eyeButton}
                    >
                      <Ionicons
                        name={showConfirmNewPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#64748b"
                      />
                    </TouchableOpacity>
                  </Pressable>
                </View>

                <TouchableOpacity
                  style={styles.formSubmitButton}
                  onPress={handleResetPassword}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.formSubmitButtonText}>LƯU MẬT KHẨU MỚI</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => {
                    clearMessages();
                    setViewMode('login');
                    setStep('form');
                  }}
                  disabled={isSubmitting}
                >
                  <Text style={styles.secondaryButtonText}>Quay lại đăng nhập</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Emergency 24/7 Helpline Banner */}
          <View style={styles.emergencyHelplineCard}>
            <View style={styles.emergencyIconWrap}>
              <Ionicons name="call" size={16} color="#005284" />
            </View>
            <View style={styles.emergencyTextWrap}>
              <Text style={styles.emergencyTitle}>Cần hỗ trợ y tế hoặc tư vấn?</Text>
              <Text style={styles.emergencySubtitle}>
                Hotline 24/7: <Text style={styles.emergencyNumber}>1900 1999</Text> (Miễn phí)
              </Text>
            </View>
            <View style={styles.emergencyBadge}>
              <Text style={styles.emergencyBadgeText}>24/7</Text>
            </View>
          </View>

          {/* HIPAA & Security Footer Badge */}
          <View style={styles.securityFooterBadge}>
            <Ionicons name="shield-checkmark" size={13} color="#059669" style={{ marginRight: 6 }} />
            <Text style={styles.securityFooterText}>
              Bảo mật y tế điện tử theo chuẩn mã hóa AES-256 &amp; HIPAA
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// =========================================================================
// STYLES
// =========================================================================
const styles = StyleSheet.create({
  safeAreaWhite: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  ambientGlowWelcome1: {
    position: 'absolute',
    top: -50,
    right: -40,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
  },
  ambientGlowWelcome2: {
    position: 'absolute',
    bottom: 80,
    left: -50,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(37, 99, 235, 0.09)',
  },
  welcomeContainer: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  welcomeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  topBrandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  brandLogoImage: {
    width: 52,
    height: 52,
  },
  brandTextGroup: {
    flex: 1,
  },
  brandTitleLine1: {
    fontSize: 13,
    fontWeight: '800',
    color: '#005284',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  brandTitleLine2: {
    fontSize: 12,
    fontWeight: '800',
    color: '#005284',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  brandTitleEn: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#0284c7',
    marginTop: 1,
  },
  brandSlogan: {
    fontSize: 9.5,
    fontStyle: 'italic',
    color: '#0284c7',
    marginTop: 1,
  },
  topRightDots: {
    position: 'absolute',
    right: 18,
    top: 6,
    opacity: 0.85,
  },
  dotGridContainer: {
    gap: 7,
  },
  dotGridRow: {
    flexDirection: 'row',
    gap: 7,
  },
  gridDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
  },

  // Carousel
  carouselWrapper: {
    flex: 1,
    justifyContent: 'center',
    marginVertical: 10,
  },
  slideItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  imageOuterFrame: {
    width: 290,
    height: 290,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  imageCardContainer: {
    width: 270,
    height: 270,
    borderRadius: 36,
    overflow: 'hidden',
    backgroundColor: '#ffffff',
    borderWidth: 3,
    borderColor: '#7dd3fc',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 5,
  },
  slideDoctorImage: {
    width: '100%',
    height: '100%',
  },
  slide1Accents: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  slide1BackgroundCurve: {
    position: 'absolute',
    top: -12,
    left: -12,
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#e0f2fe',
    opacity: 0.6,
  },
  slide1DotGrid: {
    position: 'absolute',
    right: -16,
    top: 20,
    opacity: 0.7,
  },
  slide2Accents: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  slide2LeftWave: {
    position: 'absolute',
    left: -20,
    bottom: 20,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#e0f2fe',
    opacity: 0.7,
  },
  slide2CrossTop: {
    position: 'absolute',
    right: 4,
    top: -10,
  },
  slide2CrossBottom: {
    position: 'absolute',
    left: -14,
    bottom: 12,
  },
  slide2DotGrid: {
    position: 'absolute',
    right: -18,
    bottom: 20,
    opacity: 0.8,
  },
  slideTextContainer: {
    marginTop: 24,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  slideMainTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 8,
  },
  slideSubDescription: {
    fontSize: 14,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 290,
  },

  // Pagination Indicators
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 18,
  },
  paginationDot: {
    height: 5,
    borderRadius: 2.5,
  },
  paginationDotActive: {
    width: 26,
    backgroundColor: '#005284',
  },
  paginationDotInactive: {
    width: 6,
    backgroundColor: '#cbd5e1',
  },

  // Bottom Buttons: Đăng nhập & Đăng ký
  bottomButtonsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 14,
    marginTop: 20,
    marginBottom: 16,
    width: '100%',
  },
  primaryLoginButton: {
    flex: 1,
    backgroundColor: '#005284',
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryLoginButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  primaryRegisterButton: {
    flex: 1,
    backgroundColor: '#00b4d8',
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00b4d8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryRegisterButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },

  // Bottom subtle arc decoration
  bottomArcWrapper: {
    alignItems: 'center',
    overflow: 'hidden',
    height: 22,
    width: '100%',
  },
  bottomArc: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 8,
    borderColor: '#7dd3fc',
    marginTop: -38,
  },

  // Profile View
  authenticatedContainer: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#f8fafc',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 30,
  },
  profileAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#bfdbfe',
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  roleBadge: {
    backgroundColor: '#005284',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 6,
  },
  roleBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  profileEmail: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 24,
  },
  profileActions: {
    width: '100%',
    gap: 12,
  },
  homeActionButton: {
    backgroundColor: '#005284',
    borderRadius: 12,
    height: 46,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeActionText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  logoutActionButton: {
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 12,
    height: 46,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutActionText: {
    color: '#e11d48',
    fontWeight: '700',
    fontSize: 14,
  },

  // =========================================================================
  // MODERN FORM STYLES
  // =========================================================================
  safeAreaForm: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  // Ambient glow background orbs for modern Mobbin look
  ambientGlowTopRight: {
    position: 'absolute',
    top: -60,
    right: -50,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
  },
  ambientGlowBottomLeft: {
    position: 'absolute',
    bottom: -60,
    left: -60,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(37, 99, 235, 0.12)',
  },
  ambientGlowCenter: {
    position: 'absolute',
    top: '35%',
    left: '20%',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(99, 102, 241, 0.07)',
  },
  livePulseDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
    backgroundColor: '#10b981',
    marginRight: 4,
  },
  keyboardView: {
    flex: 1,
  },
  scrollFormContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
  },
  formTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  backCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  topSecurityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  topSecurityText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  formBrandHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  formLogoBox: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  formLogoImage: {
    width: 52,
    height: 52,
  },
  formHospitalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#005284',
    letterSpacing: 0.5,
  },
  formHospitalSubtitle: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 3,
    textAlign: 'center',
  },
  ecgPulseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  ecgPulseText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#005284',
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 22,
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.8)',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  cardGreetingBox: {
    marginBottom: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cardGreetingTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  cardGreetingSubtitle: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 4,
    lineHeight: 18,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  tabTextActive: {
    color: '#005284',
    fontWeight: '900',
  },
  formInputsContainer: {
    gap: 14,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    height: 48,
  },
  inputWrapperFocused: {
    borderColor: '#005284',
    backgroundColor: '#ffffff',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },
  fieldIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0f172a',
    alignSelf: 'stretch',
    paddingVertical: 0,
  },
  eyeButton: {
    padding: 6,
  },

  // Password strength meter
  strengthMeterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  strengthBarsRow: {
    flexDirection: 'row',
    gap: 4,
    flex: 1,
    marginRight: 12,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  strengthText: {
    fontSize: 10.5,
    fontWeight: '700',
  },

  // Remember row
  rememberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 2,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rememberText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  forgotPasswordText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005284',
  },

  // Submit buttons
  formSubmitButton: {
    backgroundColor: '#005284',
    borderRadius: 14,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  formSubmitButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cyanSubmitButton: {
    backgroundColor: '#00b4d8',
    borderRadius: 14,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#00b4d8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },

  // Switch Mode
  switchModeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  switchModeText: {
    fontSize: 12,
    color: '#64748b',
  },
  switchModeHighlight: {
    fontSize: 12,
    fontWeight: '800',
    color: '#005284',
  },

  // Alert boxes
  alertError: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  alertErrorText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#e11d48',
  },
  alertSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  alertSuccessText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#059669',
  },
  alertIcon: {
    marginRight: 8,
  },

  // Forgot password header
  forgotHeaderBox: {
    alignItems: 'center',
    marginBottom: 6,
  },
  forgotIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
  },
  stepSubtitle: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginVertical: 4,
  },
  secondaryButton: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },

  // OTP Step with discrete PIN boxes
  otpHeader: {
    alignItems: 'center',
    marginBottom: 8,
  },
  otpIconBadge: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
  },
  boldEmail: {
    fontWeight: '800',
    color: '#005284',
  },
  pinBoxesContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 12,
  },
  pinDigitBox: {
    width: 44,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pinDigitBoxFilled: {
    borderColor: '#005284',
    backgroundColor: '#eff6ff',
  },
  pinDigitBoxCurrent: {
    borderColor: '#0284c7',
    borderWidth: 2,
  },
  pinDigitText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#005284',
  },
  hiddenInputWrapper: {
    height: 44,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  hiddenTextInput: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 6,
    color: '#0f172a',
  },

  // Emergency 24/7 Helpline Card
  emergencyHelplineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    gap: 12,
  },
  emergencyIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  emergencyTextWrap: {
    flex: 1,
  },
  emergencyTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  emergencySubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  emergencyNumber: {
    fontWeight: '800',
    color: '#005284',
  },
  emergencyBadge: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  emergencyBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },

  // Security footer
  securityFooterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  securityFooterText: {
    fontSize: 11,
    color: '#64748b',
  },
});
