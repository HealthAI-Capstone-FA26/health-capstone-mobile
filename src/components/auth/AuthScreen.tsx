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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { authService } from '../../services/auth.service';
import { useAuth } from '../../context/auth-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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
  const { user, isAuthenticated, login: contextLogin, verifyRegisterOtp: contextVerifyOtp, logout } = useAuth();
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
  const [resetToken, setResetToken] = useState('');

  // UI states
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const sliderRef = useRef<FlatList>(null);

  // Slider Slides definition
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

  // 1. Xử lý Đăng Nhập
  const handleLogin = async () => {
    clearMessages();
    if (!email.trim()) {
      setErrorMessage('Vui lòng nhập địa chỉ Email.');
      return;
    }
    if (!password) {
      setErrorMessage('Vui lòng nhập Mật khẩu.');
      return;
    }

    setIsSubmitting(true);
    try {
      await contextLogin({
        email: email.trim().toLowerCase(),
        password,
      });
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
    if (password.length < 6) {
      setErrorMessage('Mật khẩu phải có ít nhất 6 ký tự.');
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
      Alert.alert('Thành công', 'Tài khoản đã được kích hoạt thành công!');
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

  // 4. Xử lý Quên Mật Khẩu: Gửi Email nhận OTP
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

  // 6. Đặt lại Mật Khẩu Mới
  const handleResetPassword = async () => {
    clearMessages();
    if (newPassword.length < 6) {
      setErrorMessage('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.resetPassword(resetToken, newPassword);
      Alert.alert('Thành công', res?.message || 'Đổi mật khẩu thành công! Vui lòng đăng nhập lại.');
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
          {/* Header branding */}
          <View style={styles.topBrandHeader}>
            <Image
              source={require('@/assets/images/logo.png')}
              style={styles.brandLogoImage}
              resizeMode="contain"
            />
            <View style={styles.brandTextGroup}>
              <Text style={styles.brandTitleLine1}>PHÒNG KHÁM TIM MẠCH 4AM</Text>
              <Text style={styles.brandTitleLine2}>THÀNH PHỐ HỒ CHÍ MINH ®</Text>
              <Text style={styles.brandSlogan}>Chăm sóc tận tâm - Nâng tầm sự sống</Text>
            </View>
          </View>

          <View style={styles.profileCard}>
            <View style={styles.profileAvatar}>
              <Ionicons name="person" size={40} color="#0052cc" />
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
  // VIEW: ONBOARDING / LANDING SCREEN (WHEN FIRST OPENING THE APP)
  // Matching the exact screenshot with Logo, Carousel, and 2 CTA Buttons
  // =========================================================================
  if (viewMode === 'welcome') {
    return (
      <SafeAreaView style={styles.safeAreaWhite}>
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
                <Text style={styles.brandTitleLine2}>THÀNH PHỐ HỒ CHÍ MINH </Text>
                <Text style={styles.brandTitleEn}>UNIVERSITY MEDICAL CENTER HCMC</Text>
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
  // =========================================================================
  return (
    <SafeAreaView style={styles.safeAreaForm}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollFormContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Bar with Back Button */}
          <View style={styles.formTopBar}>
            <TouchableOpacity
              style={styles.backIconButton}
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
              <Ionicons name="arrow-back" size={22} color="#0f172a" />
              <Text style={styles.backButtonText}>Quay lại</Text>
            </TouchableOpacity>
          </View>

          {/* Hospital Branding Header with Logo */}
          <View style={styles.formBrandHeader}>
            <View style={styles.formLogoBox}>
              <Image
                source={require('@/assets/images/logo.png')}
                style={styles.formLogoImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.formHospitalTitle}>BỆNH VIỆN ĐA KHOA 4AM</Text>
            <Text style={styles.formHospitalSubtitle}>
              Hệ thống Y tế &amp; Cổng Khám Chữa Bệnh Thông Minh
            </Text>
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
                  <Text style={[styles.tabText, viewMode === 'register' && styles.tabTextActive]}>
                    ĐĂNG KÝ
                  </Text>
                </TouchableOpacity>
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

            {/* FORM 1: ĐĂNG NHẬP */}
            {step === 'form' && viewMode === 'login' && (
              <View style={styles.formInputsContainer}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email hoặc Tên đăng nhập *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="mail-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="vd: patient@gmail.com"
                      placeholderTextColor="#94a3b8"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <View style={styles.labelRow}>
                    <Text style={styles.inputLabel}>Mật khẩu *</Text>
                    <TouchableOpacity
                      onPress={() => {
                        clearMessages();
                        setViewMode('forgot-password');
                      }}
                    >
                      <Text style={styles.forgotPasswordText}>Quên mật khẩu?</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="lock-closed-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Nhập mật khẩu"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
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
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.formSubmitButton}
                  onPress={handleLogin}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.formSubmitButtonText}>ĐĂNG NHẬP VÀO HỆ THỐNG</Text>
                  )}
                </TouchableOpacity>

                <View style={styles.switchModeRow}>
                  <Text style={styles.switchModeText}>Chưa có tài khoản? </Text>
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

            {/* FORM 2: ĐĂNG KÝ */}
            {step === 'form' && viewMode === 'register' && (
              <View style={styles.formInputsContainer}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Họ và tên bệnh nhân *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="person-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="vd: Nguyễn Văn A"
                      placeholderTextColor="#94a3b8"
                      value={fullName}
                      onChangeText={setFullName}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email liên hệ *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="mail-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="vd: patient@gmail.com"
                      placeholderTextColor="#94a3b8"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Số điện thoại</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="call-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="vd: 0912345678"
                      placeholderTextColor="#94a3b8"
                      value={phoneNumber}
                      onChangeText={setPhoneNumber}
                      keyboardType="phone-pad"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Mật khẩu (tối thiểu 6 ký tự) *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="lock-closed-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Tạo mật khẩu"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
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
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Xác nhận mật khẩu *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="lock-closed-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Nhập lại mật khẩu"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showConfirmPassword}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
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
                  </View>
                </View>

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
                <Text style={styles.stepTitle}>Khôi Phục Mật Khẩu</Text>
                <Text style={styles.stepSubtitle}>
                  Nhập địa chỉ email đăng ký để nhận mã OTP xác thực đặt lại mật khẩu mới.
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email của bạn *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="mail-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="vd: patient@gmail.com"
                      placeholderTextColor="#94a3b8"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>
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

            {/* STEP 2: NHẬP MÃ OTP */}
            {step === 'otp' && (
              <View style={styles.formInputsContainer}>
                <View style={styles.otpHeader}>
                  <View style={styles.otpIconBadge}>
                    <Ionicons name="shield-checkmark-outline" size={26} color="#0052cc" />
                  </View>
                  <Text style={styles.stepTitle}>Xác Thực Mã OTP</Text>
                  <Text style={styles.stepSubtitle}>
                    Mã xác thực gồm 6 chữ số đã được gửi tới email:{'\n'}
                    <Text style={styles.boldEmail}>{email}</Text>
                  </Text>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Nhập mã OTP 6 số *</Text>
                  <View style={[styles.inputWrapper, styles.otpInputWrapper]}>
                    <TextInput
                      style={[styles.textInput, styles.otpTextInput]}
                      placeholder="------"
                      placeholderTextColor="#cbd5e1"
                      value={otpCode}
                      onChangeText={setOtpCode}
                      keyboardType="number-pad"
                      maxLength={6}
                      autoFocus
                    />
                  </View>
                </View>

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
                  onPress={() => setStep('form')}
                >
                  <Text style={styles.secondaryButtonText}>Quay lại chỉnh sửa email</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 3: ĐẶT LẠI MẬT KHẨU MỚI */}
            {step === 'reset-password' && (
              <View style={styles.formInputsContainer}>
                <Text style={styles.stepTitle}>Tạo Mật Khẩu Mới</Text>
                <Text style={styles.stepSubtitle}>
                  Vui lòng nhập mật khẩu mới để hoàn tất khôi phục tài khoản.
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Mật khẩu mới (tối thiểu 6 ký tự) *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="lock-closed-outline" size={18} color="#64748b" style={styles.fieldIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Nhập mật khẩu mới"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showNewPassword}
                      value={newPassword}
                      onChangeText={setNewPassword}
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
                  </View>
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
              </View>
            )}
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
  welcomeContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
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
    color: '#0052cc',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  brandTitleLine2: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0052cc',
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
    backgroundColor: '#0052cc',
  },
  paginationDotInactive: {
    width: 6,
    backgroundColor: '#cbd5e1',
  },

  // Bottom Buttons: Đăng nhập (Dark blue) & Đăng ký (Cyan blue)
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
    backgroundColor: '#0052cc',
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0052cc',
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

  // =========================================================================
  // AUTHENTICATED PROFILE VIEW
  // =========================================================================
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
    backgroundColor: '#0052cc',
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
    backgroundColor: '#0052cc',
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
  // FORM STYLES
  // =========================================================================
  safeAreaForm: {
    flex: 1,
    backgroundColor: '#f8fafc',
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
    marginBottom: 12,
  },
  backIconButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 6,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  formBrandHeader: {
    alignItems: 'center',
    marginBottom: 18,
  },
  formLogoBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  formLogoImage: {
    width: 52,
    height: 52,
  },
  formHospitalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0052cc',
    letterSpacing: 0.6,
  },
  formHospitalSubtitle: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 3,
    textAlign: 'center',
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  tabTextActive: {
    color: '#0052cc',
    fontWeight: '900',
  },
  formInputsContainer: {
    gap: 14,
  },
  inputGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  forgotPasswordText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0052cc',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    height: 48,
  },
  fieldIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    height: '100%',
  },
  eyeButton: {
    padding: 6,
  },
  formSubmitButton: {
    backgroundColor: '#0052cc',
    borderRadius: 14,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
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
    elevation: 3,
  },
  formSubmitButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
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
  switchModeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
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
    color: '#0052cc',
  },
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
  boldEmail: {
    fontWeight: '800',
    color: '#0052cc',
  },
  otpHeader: {
    alignItems: 'center',
    marginBottom: 8,
  },
  otpIconBadge: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  otpInputWrapper: {
    justifyContent: 'center',
    borderColor: '#0052cc',
    borderWidth: 1.5,
    backgroundColor: '#f8fafc',
  },
  otpTextInput: {
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 10,
    color: '#0052cc',
  },
});
