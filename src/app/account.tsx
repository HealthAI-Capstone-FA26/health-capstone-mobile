import React, { useState, useEffect, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { GlassView } from 'expo-glass-effect';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { AppBackground } from '@/components/app-background';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { getAvatarUrl } from '@/services/api';
import { authService } from '@/services/auth.service';
import {
  patientService,
  type PatientResponse,
  type MatchedPatientSummary,
} from '@/services/patient.service';
import { PatientProfileSection } from '@/components/patient/PatientProfileSection';
import { LinkPatientModal } from '@/components/patient/LinkPatientModal';
import { PatientFormModal } from '@/components/patient/PatientFormModal';
import {
  type PatientFormValues,
  createEmptyPatientForm,
  patientToFormValues,
  extractFriendlyPatientError,
} from '@/components/patient/patient-utils';

type ActiveSubScreen = 'hub' | 'patient-detail' | 'account-detail';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const GlassCard = memo(function GlassCard({ children, style }: GlassCardProps) {
  return (
    <GlassView
      glassEffectStyle="regular"
      colorScheme="light"
      tintColor="rgba(255, 255, 255, 0.72)"
      style={[styles.glassCard, style]}
    >
      <View style={styles.glassSpecularRim} pointerEvents="none" />
      {children}
    </GlassView>
  );
});

interface GlassMenuRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  rightText?: string;
  isDanger?: boolean;
  onPress: () => void;
}

const GlassMenuRow = memo(function GlassMenuRow({
  icon,
  label,
  rightText,
  isDanger = false,
  onPress,
}: GlassMenuRowProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.menuRow,
        pressed ? styles.menuRowPressed : null,
      ]}
    >
      <View style={styles.menuRowLeft}>
        <View
          style={[
            styles.menuIconBox,
            isDanger ? styles.menuIconBoxDanger : null,
          ]}
        >
          <Ionicons
            name={icon}
            size={20}
            color={isDanger ? '#e11d48' : '#005284'}
          />
        </View>
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[
            styles.menuRowLabel,
            isDanger ? styles.menuRowLabelDanger : null,
          ]}
        >
          {label}
        </Text>
      </View>

      <View style={styles.menuRowRight}>
        {rightText ? (
          <View style={styles.menuRightPill}>
            <Text style={styles.menuRightPillText} numberOfLines={1}>
              {rightText}
            </Text>
          </View>
        ) : null}
        <Ionicons
          name="chevron-forward"
          size={17}
          color={isDanger ? '#e11d48' : '#94a3b8'}
        />
      </View>
    </Pressable>
  );
});

export default function AccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated, setUser, logout, showSuccessModal } = useAuth();

  const [subScreen, setSubScreen] = useState<ActiveSubScreen>('hub');

  // --- Patient Profile State (WF-05) ---
  const [patientRecord, setPatientRecord] = useState<PatientResponse | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Match suggestion state
  const [suggestedProfile, setSuggestedProfile] =
    useState<MatchedPatientSummary | null>(null);
  const [isQuickLinking, setIsQuickLinking] = useState<boolean>(false);

  // Modals State
  const [patientModalMode, setPatientModalMode] = useState<'create' | 'edit' | null>(null);
  const [patientFormInitial, setPatientFormInitial] = useState<PatientFormValues>(() =>
    createEmptyPatientForm()
  );
  const [isLinkModalOpen, setIsLinkModalOpen] = useState<boolean>(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState<boolean>(false);
  const [infoModal, setInfoModal] = useState<{
    title: string;
    content: string;
  } | null>(null);

  // --- My Account Edit State ---
  const [isEditingAccount, setIsEditingAccount] = useState<boolean>(false);
  const [accFullName, setAccFullName] = useState<string>(user?.fullName || '');
  const [accPhone, setAccPhone] = useState<string>(user?.phoneNumber || '');
  const [accAvatarFile, setAccAvatarFile] = useState<{
    uri: string;
    name?: string;
    type?: string;
    base64?: string | null;
    file?: any;
  } | null>(null);
  const [accAvatarPreview, setAccAvatarPreview] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState<boolean>(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState<boolean>(false);
  const [isSavingAccount, setIsSavingAccount] = useState<boolean>(false);
  const [accSuccessMsg, setAccSuccessMsg] = useState<string>('');
  const [accErrorMsg, setAccErrorMsg] = useState<string>('');

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showCurrentPass, setShowCurrentPass] = useState<boolean>(false);
  const [showNewPass, setShowNewPass] = useState<boolean>(false);
  const [showConfirmPass, setShowConfirmPass] = useState<boolean>(false);
  const [isChangingPass, setIsChangingPass] = useState<boolean>(false);
  const [passSuccessMsg, setPassSuccessMsg] = useState<string>('');
  const [passErrorMsg, setPassErrorMsg] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg(null);
    }, 3500);
  }, []);

  // Load Patient Profiles & Account Info
  const loadData = useCallback(
    async (silent = false) => {
      if (!isAuthenticated) return;
      if (!silent) setIsInitialLoading(true);
      else setIsRefreshing(true);
      setProfileError('');

      try {
        const [myPatients, freshUser] = await Promise.all([
          patientService.getMyPatients(),
          authService.getProfile().catch(() => null),
        ]);

        if (freshUser) {
          setUser(
            user
              ? {
                ...user,
                ...freshUser,
                avatarUrl: freshUser.avatarUrl || user.avatarUrl,
                avatarPreviewUri: user.avatarPreviewUri,
              }
              : freshUser
          );
          setAccFullName(freshUser.fullName || user?.fullName || '');
          setAccPhone(freshUser.phoneNumber || user?.phoneNumber || '');
        }

        if (Array.isArray(myPatients) && myPatients.length > 0) {
          setPatientRecord(myPatients[0]);
          setSuggestedProfile(null);
        } else {
          setPatientRecord(null);
          const cleanPhone = (
            freshUser?.phoneNumber ||
            user?.phoneNumber ||
            ''
          ).replace(/\D/g, '');
          if (cleanPhone) {
            try {
              const suggestion = await patientService.findMatchSuggestion({
                phoneNumber: cleanPhone,
              });
              if (suggestion?.matched && suggestion.patient?.patientId) {
                setSuggestedProfile(suggestion.patient);
              } else {
                setSuggestedProfile(null);
              }
            } catch {
              setSuggestedProfile(null);
            }
          } else {
            setSuggestedProfile(null);
          }
        }
      } catch (err: any) {
        setProfileError(
          extractFriendlyPatientError(
            err,
            'Không thể tải danh sách hồ sơ bệnh nhân'
          )
        );
      } finally {
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [isAuthenticated, user?.phoneNumber, setUser]
  );

  useEffect(() => {
    if (isAuthenticated) {
      loadData(false);
    }
  }, [isAuthenticated, loadData]);

  // Open Create Modal (đóng các modal khác trước để tránh đè modal)
  const handleOpenCreateModal = useCallback(
    (prefill?: {
      identityNumber?: string;
      insuranceNumber?: string;
      phoneNumber?: string;
    }) => {
      setIsLinkModalOpen(false);
      setIsPasswordModalOpen(false);
      setPatientFormInitial(
        createEmptyPatientForm({
          fullName: user?.fullName || '',
          phoneNumber: prefill?.phoneNumber || user?.phoneNumber || '',
          email: user?.email || '',
          identityNumber: prefill?.identityNumber || '',
          insuranceNumber: prefill?.insuranceNumber || '',
        })
      );
      setPatientModalMode('create');
    },
    [user?.fullName, user?.phoneNumber, user?.email]
  );

  // Open Edit Modal
  const handleOpenEditModal = useCallback(() => {
    if (!patientRecord) return;
    setIsLinkModalOpen(false);
    setIsPasswordModalOpen(false);
    setPatientFormInitial(patientToFormValues(patientRecord));
    setPatientModalMode('edit');
  }, [patientRecord]);

  // Open Link Modal
  const handleOpenLinkModal = useCallback(() => {
    setPatientModalMode(null);
    setIsPasswordModalOpen(false);
    setIsLinkModalOpen(true);
  }, []);

  // Bắt buộc xác thực lại cả CCCD + SĐT qua LinkPatientModal trước khi liên kết
  const handleQuickLinkSuggested = useCallback(() => {
    handleOpenLinkModal();
  }, [handleOpenLinkModal]);

  const handlePatientSaved = useCallback(
    (saved: PatientResponse) => {
      setPatientRecord(saved);
      setSuggestedProfile(null);
      loadData(true);
    },
    [loadData]
  );

  if (!isAuthenticated) {
    return <AuthScreen onSuccess={() => { }} />;
  }

  const activeProfile = patientRecord;
  const hasSelfProfile = Boolean(patientRecord);
  const remoteAvatarUri = user?.avatarUrl ? getAvatarUrl(user.avatarUrl) : '';
  const avatarUri =
    accAvatarPreview ||
    (!avatarLoadError && remoteAvatarUri
      ? remoteAvatarUri
      : user?.avatarPreviewUri || '');
  const displayName =
    user?.fullName ||
    activeProfile?.fullName ||
    user?.email?.split('@')[0] ||
    'Bệnh nhân';

  // Open Change Password Modal
  const handleOpenPasswordModal = () => {
    setPassErrorMsg('');
    setPassSuccessMsg('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setIsPasswordModalOpen(true);
  };

  // Pick & Upload Account Avatar
  const processPickedAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    const filePayload = {
      uri: asset.uri,
      name: asset.fileName || `avatar-${Date.now()}.jpg`,
      type: asset.mimeType || 'image/jpeg',
      base64: asset.base64 || null,
      file: Platform.OS === 'web' ? (asset as any).file : undefined,
    };

    const localPreviewUri = asset.base64
      ? `data:${filePayload.type};base64,${asset.base64}`
      : asset.uri;

    setAvatarLoadError(false);
    setAccAvatarPreview(localPreviewUri);
    setAccAvatarFile(filePayload);

    // Nếu đang ở chế độ xem nhanh (chưa bật form chỉnh sửa), tự động tải lên và lưu luôn
    if (!isEditingAccount) {
      setIsUploadingAvatar(true);
      setAccErrorMsg('');
      setAccSuccessMsg('');
      try {
        const res = await authService.updateMyProfile({
          fullName: user?.fullName || displayName,
          phoneNumber:
            user?.phoneNumber || activeProfile?.phoneNumber || undefined,
          avatarFile: filePayload,
        });

        if (user) {
          setUser({
            ...user,
            fullName: res.fullName || user.fullName,
            phoneNumber: res.phoneNumber || user.phoneNumber,
            avatarUrl: res.avatarUrl || localPreviewUri,
            avatarPreviewUri: localPreviewUri,
          });
        }
        setAccAvatarFile(null);
        const successText = 'Đã cập nhật ảnh đại diện tài khoản thành công!';
        setAccSuccessMsg(successText);
        showToast(successText);
        Alert.alert('Thành công', successText);
        setTimeout(() => setAccSuccessMsg(''), 3500);
      } catch (err: any) {
        setAccAvatarPreview(null);
        setAccAvatarFile(null);
        const msg =
          err?.message || 'Cập nhật ảnh đại diện thất bại. Vui lòng thử lại.';
        setAccErrorMsg(msg);
        Alert.alert('Lỗi cập nhật ảnh đại diện', msg);
      } finally {
        setIsUploadingAvatar(false);
      }
    }
  };

  const launchLibraryPicker = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Cần quyền truy cập',
        'Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh đại diện.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      await processPickedAsset(result.assets[0]);
    }
  };

  const launchCameraPicker = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Cần quyền máy ảnh',
        'Vui lòng cấp quyền sử dụng máy ảnh để chụp ảnh đại diện.'
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      await processPickedAsset(result.assets[0]);
    }
  };

  const handlePickAvatar = () => {
    if (Platform.OS === 'web') {
      launchLibraryPicker();
      return;
    }
    Alert.alert('Cập nhật ảnh đại diện', 'Chọn nguồn ảnh đại diện của bạn', [
      { text: 'Chọn từ thư viện ảnh', onPress: () => launchLibraryPicker() },
      { text: 'Chụp ảnh mới', onPress: () => launchCameraPicker() },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  // Submit Save Account Profile (PATCH /users/me)
  const handleSaveAccountProfile = async () => {
    setAccErrorMsg('');
    setAccSuccessMsg('');

    if (!accFullName.trim()) {
      setAccErrorMsg('Vui lòng nhập Họ và tên');
      return;
    }

    setIsSavingAccount(true);
    try {
      const res = await authService.updateMyProfile({
        fullName: accFullName.trim(),
        phoneNumber: accPhone.trim() || undefined,
        avatarFile: accAvatarFile || undefined,
      });

      if (user) {
        setUser({
          ...user,
          fullName: res.fullName || accFullName.trim(),
          phoneNumber: res.phoneNumber || accPhone.trim(),
          avatarUrl: res.avatarUrl || accAvatarPreview || user.avatarUrl,
          avatarPreviewUri: accAvatarPreview || user.avatarPreviewUri,
        });
      }

      setAccAvatarFile(null);
      setIsEditingAccount(false);
      setAccSuccessMsg('Cập nhật thông tin tài khoản thành công!');
      setTimeout(() => setAccSuccessMsg(''), 3500);
    } catch (err: any) {
      setAccErrorMsg(
        err?.message || 'Cập nhật profile thất bại. Vui lòng thử lại.'
      );
    } finally {
      setIsSavingAccount(false);
    }
  };

  // Submit Change Password (POST /auth/change-password)
  const handleChangePassword = async () => {
    setPassErrorMsg('');
    setPassSuccessMsg('');

    if (!currentPassword) {
      setPassErrorMsg('Vui lòng nhập mật khẩu hiện tại');
      return;
    }
    if (newPassword.length < 8) {
      setPassErrorMsg('Mật khẩu mới phải có ít nhất 8 ký tự');
      return;
    }
    if (newPassword.length > 72) {
      setPassErrorMsg('Mật khẩu không được vượt quá 72 ký tự');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassErrorMsg('Mật khẩu xác nhận không trùng khớp');
      return;
    }

    setIsChangingPass(true);
    try {
      const res = await authService.changePassword(
        currentPassword,
        newPassword,
        confirmPassword
      );
      setPassSuccessMsg(
        res.message ||
        'Đổi mật khẩu thành công! Hãy dùng mật khẩu mới cho lần đăng nhập sau.'
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setPassSuccessMsg('');
        setIsPasswordModalOpen(false);
      }, 1500);
    } catch (err: any) {
      setPassErrorMsg(
        err?.message ||
        'Đổi mật khẩu không thành công. Vui lòng kiểm tra lại mật khẩu hiện tại.'
      );
    } finally {
      setIsChangingPass(false);
    }
  };

  const handleLogoutConfirm = () => {
    showSuccessModal({
      title: 'Đăng xuất tài khoản',
      message: 'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản hiện tại?',
      buttonLabel: 'Đăng xuất',
      cancelLabel: 'Hủy',
      variant: 'danger',
      onConfirm: logout,
    });
  };

  return (
    <SafeAreaView style={styles.screenRoot} edges={['top']}>
      <StatusBar barStyle="dark-content" />

      {/* =========================================================================
          GLOBAL WALLPAPER BACKGROUND (HỖ TRỢ HIỆU ỨNG KÍNH MỜ GLASSMORPHISM)
         ========================================================================= */}
      <AppBackground />

      {/* =========================================================================
          FLOATING FROSTED TOP BAR (CHỈ HIỆN KHI Ở SUB-SCREEN CHI TIẾT)
         ========================================================================= */}
      {subScreen !== 'hub' ? (
        <View style={[styles.floatingTopBar, { paddingTop: 10 }]}>
          <Pressable
            onPress={() => setSubScreen('hub')}
            style={({ pressed }) => [
              styles.glassBackCircle,
              pressed ? styles.glassButtonPressed : null,
            ]}
          >
            <Ionicons name="arrow-back" size={20} color="#005284" />
          </Pressable>

          <Text style={styles.floatingHeaderTitle}>
            {subScreen === 'patient-detail'
              ? 'Hồ Sơ Y Tế Cá Nhân'
              : 'Thông Tin Tài Khoản'}
          </Text>

          <View style={styles.headerSpacer} />
        </View>
      ) : null}

      {/* Toast Notification */}
      {toastMsg ? (
        <View
          style={[
            styles.floatingToastWrap,
            { top: subScreen !== 'hub' ? insets.top + 60 : insets.top + 10 },
          ]}
          pointerEvents="none"
        >
          <GlassCard style={styles.toastGlassCard}>
            <Ionicons name="checkmark-circle" size={18} color="#059669" />
            <Text style={styles.toastText}>{toastMsg}</Text>
          </GlassCard>
        </View>
      ) : null}

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: 12 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            tintColor="#005284"
            refreshing={isRefreshing}
            onRefresh={() => loadData(true)}
          />
        }
      >
        {subScreen === 'hub' ? (
          /* =========================================================================
              LIGHT MEDICAL GLASSMORPHISM HUB (3 KHỐI KÍNH MỜ SÁNG)
             ========================================================================= */
          <View style={styles.hubContainer}>
            {/* KHỐI KÍNH 1: USER IDENTITY & SECURITY */}
            <GlassCard>
              <Pressable
                onPress={() => setSubScreen('account-detail')}
                style={({ pressed }) => [
                  styles.profileGlassHeaderRow,
                  pressed ? styles.menuRowPressed : null,
                ]}
              >
                <Pressable
                  onPress={handlePickAvatar}
                  disabled={isUploadingAvatar}
                  style={styles.avatarUploadWrap}
                >
                  <View style={styles.glassAvatarContainer}>
                    {avatarUri ? (
                      <Image
                        source={{ uri: avatarUri }}
                        style={styles.glassAvatarImg}
                        contentFit="cover"
                        transition={200}
                        onError={() => setAvatarLoadError(true)}
                      />
                    ) : (
                      <View style={styles.glassAvatarFallback}>
                        <Text style={styles.glassAvatarInitial}>
                          {displayName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    {isUploadingAvatar ? (
                      <View style={styles.avatarLoadingOverlay}>
                        <ActivityIndicator size="small" color="#ffffff" />
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.avatarCameraBadge}>
                    <Ionicons name="camera" size={11} color="#ffffff" />
                  </View>
                </Pressable>

                <View style={styles.profileTextCol}>
                  <Text style={styles.profileNameText} numberOfLines={1}>
                    {displayName}
                  </Text>
                  <Text style={styles.profileEmailText} numberOfLines={1}>
                    {user?.email || 'Chưa cập nhật email'}
                  </Text>
                </View>

                <View style={styles.glassMiniPill}>
                  <Text style={styles.glassMiniPillText}>Profile</Text>
                </View>
              </Pressable>

              <GlassMenuRow
                icon="accessibility-outline"
                label="Hồ sơ y tế cá nhân"
                rightText={
                  activeProfile?.patientCode
                    ? activeProfile.patientCode
                    : 'Chưa liên kết'
                }
                onPress={() => setSubScreen('patient-detail')}
              />

              <GlassMenuRow
                icon="shield-half-outline"
                label="Bảo mật & Mật khẩu"
                onPress={handleOpenPasswordModal}
              />
            </GlassCard>

            {/* Gợi ý liên kết hồ sơ thông minh nếu phát hiện trùng SĐT/CCCD */}
            {suggestedProfile && !hasSelfProfile ? (
              <GlassCard style={styles.suggestionGlassCard}>
                <Pressable
                  onPress={handleOpenLinkModal}
                  style={styles.suggestionInnerRow}
                >
                  <View style={styles.suggestionGlassIcon}>
                    <Ionicons name="sparkles" size={18} color="#005284" />
                  </View>
                  <View style={styles.profileTextCol}>
                    <Text style={styles.suggestionGlassTitle}>
                      Tìm thấy hồ sơ cũ tại bệnh viện
                    </Text>
                    <Text style={styles.suggestionGlassSub} numberOfLines={1}>
                      {suggestedProfile.fullName} • Mã BN:{' '}
                      {suggestedProfile.patientCode}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#005284" />
                </Pressable>
              </GlassCard>
            ) : null}

            {/* MỤC 1: QUẢN LÝ HỒ SƠ & TÀI KHOẢN */}
            <GlassCard>
              <Text style={styles.menuSectionHeader}>HỒ SƠ &amp; TÀI KHOẢN</Text>
              <GlassMenuRow
                icon="briefcase-outline"
                label="Tài khoản đăng nhập"
                rightText="Đã xác thực"
                onPress={() => setSubScreen('account-detail')}
              />

              <GlassMenuRow
                icon="documents-outline"
                label={
                  hasSelfProfile
                    ? 'Chỉnh sửa hồ sơ bệnh nhân'
                    : 'Khai báo hồ sơ bệnh nhân'
                }
                onPress={() => {
                  if (activeProfile) {
                    handleOpenEditModal();
                  } else {
                    handleOpenCreateModal();
                  }
                }}
              />

              {!hasSelfProfile ? (
                <GlassMenuRow
                  icon="checkmark-done-circle-outline"
                  label="Tra cứu & Liên kết hồ sơ cũ"
                  onPress={handleOpenLinkModal}
                />
              ) : null}
            </GlassCard>

            {/* MỤC 2: DỊCH VỤ KHÁM CHỮA BỆNH */}
            <GlassCard>
              <Text style={styles.menuSectionHeader}>DỊCH VỤ KHÁM CHỮA BỆNH</Text>
              <GlassMenuRow
                icon="calendar-outline"
                label="Lịch hẹn & Đặt khám"
                onPress={() => router.push('/appointments' as any)}
              />

              <GlassMenuRow
                icon="book-outline"
                label="Kết quả khám & Cận lâm sàng"
                onPress={() => router.push('/results' as any)}
              />
            </GlassCard>

            {/* MỤC 3: HỖ TRỢ & HỆ THỐNG */}
            <GlassCard>
              <Text style={styles.menuSectionHeader}>HỖ TRỢ &amp; HỆ THỐNG</Text>
              <GlassMenuRow
                icon="globe-outline"
                label="Tổng đài cấp cứu & Tư vấn"
                rightText="1900 1999"
                onPress={() =>
                  setInfoModal({
                    title: 'Liên Hệ Phòng Khám Tim Mạch 4AM',
                    content:
                      '📍 Địa chỉ: 268 Lý Thường Kiệt, Phường 14, Quận 10, TP.HCM\n📞 Tổng đài tư vấn & cấp cứu tim mạch 24/7: 1900 1999\n✉️ Email: support@4amcardio.vn',
                  })
                }
              />

              <GlassMenuRow
                icon="information-circle-outline"
                label="Về Phòng khám Tim mạch 4AM"
                onPress={() =>
                  setInfoModal({
                    title: 'Phòng Khám Tim Mạch 4AM',
                    content:
                      'Hệ thống Quản lý Hồ sơ Bệnh án Điện tử & Chẩn đoán Tim mạch thông minh 4AM. Toàn bộ dữ liệu định danh, lịch khám và kết quả cận lâm sàng được đồng bộ trực tiếp với hệ thống bệnh viện.',
                  })
                }
              />

              <GlassMenuRow
                icon="log-out-outline"
                label="Đăng xuất"
                isDanger
                onPress={handleLogoutConfirm}
              />
            </GlassCard>

            {/* VERSION FOOTER */}
            <Text style={styles.versionFooterText}>
              Phòng Khám Tim Mạch 4AM • Version 1.0.0
            </Text>
          </View>
        ) : subScreen === 'patient-detail' ? (
          /* =========================================================================
              SUB-SCREEN 1: CHI TIẾT HỒ SƠ Y TẾ CÁ NHÂN (WF-05)
             ========================================================================= */
          <View style={styles.hubContainer}>
            <PatientProfileSection
              patient={patientRecord}
              suggestedProfile={suggestedProfile}
              isLoading={isInitialLoading}
              isQuickLinking={isQuickLinking}
              errorMessage={profileError}
              onPressOpenLinkModal={handleOpenLinkModal}
              onPressOpenCreateModal={() => handleOpenCreateModal()}
              onPressOpenEditModal={() => handleOpenEditModal()}
              onPressQuickLinkSuggested={() => handleQuickLinkSuggested()}
              onPressRetryLoad={() => loadData(false)}
            />
          </View>
        ) : (
          /* =========================================================================
              SUB-SCREEN 2: THÔNG TIN TÀI KHOẢN ĐĂNG NHẬP (LIGHT GLASSMORPHISM)
             ========================================================================= */
          <View style={styles.hubContainer}>
            {accSuccessMsg ? (
              <GlassCard style={styles.toastGlassCard}>
                <Ionicons name="checkmark-circle" size={18} color="#059669" />
                <Text style={styles.toastText}>{accSuccessMsg}</Text>
              </GlassCard>
            ) : null}

            {accErrorMsg ? (
              <GlassCard style={styles.errorGlassBanner}>
                <Ionicons name="warning" size={18} color="#dc2626" />
                <Text style={styles.errorBannerText}>{accErrorMsg}</Text>
              </GlassCard>
            ) : null}

            <GlassCard style={styles.glassPaddingCard}>
              <View style={styles.patientIdentityHeader}>
                <Pressable
                  onPress={handlePickAvatar}
                  disabled={isUploadingAvatar}
                  style={styles.avatarUploadWrap}
                >
                  <View style={styles.glassAvatarContainer}>
                    {avatarUri ? (
                      <Image
                        source={{ uri: avatarUri }}
                        style={styles.glassAvatarImg}
                        contentFit="cover"
                        transition={200}
                        onError={() => setAvatarLoadError(true)}
                      />
                    ) : (
                      <View style={styles.glassAvatarFallback}>
                        <Text style={styles.glassAvatarInitial}>
                          {displayName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    {isUploadingAvatar ? (
                      <View style={styles.avatarLoadingOverlay}>
                        <ActivityIndicator size="small" color="#ffffff" />
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.avatarCameraBadge}>
                    <Ionicons name="camera" size={11} color="#ffffff" />
                  </View>
                </Pressable>

                <View style={styles.profileTextCol}>
                  <View style={styles.badgeInlineWrap}>
                    <Text style={styles.patientTitleName}>{displayName}</Text>
                    <View style={styles.emeraldGlassBadge}>
                      <Ionicons
                        name="checkmark-circle"
                        size={12}
                        color="#059669"
                      />
                      <Text style={styles.emeraldGlassBadgeText}>
                        Đã xác thực Online
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.profileEmailText}>{user?.email}</Text>
                  <Pressable
                    onPress={handlePickAvatar}
                    disabled={isUploadingAvatar}
                    style={styles.changeAvatarLinkBtn}
                  >
                    <Ionicons
                      name="camera-outline"
                      size={14}
                      color="#005284"
                    />
                    <Text style={styles.changeAvatarLinkText}>
                      {isUploadingAvatar
                        ? 'Đang tải ảnh lên...'
                        : 'Đổi ảnh đại diện'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {!isEditingAccount ? (
                <>
                  <View style={styles.glassGrid2Col}>
                    <View style={styles.glassFieldCellFull}>
                      <Text style={styles.glassFieldLabel}>
                        EMAIL LIÊN HỆ ĐĂNG NHẬP
                      </Text>
                      <Text style={styles.glassFieldValue}>{user?.email}</Text>
                    </View>
                    <View style={styles.glassFieldCellFull}>
                      <Text style={styles.glassFieldLabel}>
                        SỐ ĐIỆN THOẠI XÁC THỰC
                      </Text>
                      <Text style={styles.glassFieldValue}>
                        {user?.phoneNumber ||
                          activeProfile?.phoneNumber ||
                          'Chưa cập nhật'}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      setAccFullName(user?.fullName || '');
                      setAccPhone(
                        user?.phoneNumber || activeProfile?.phoneNumber || ''
                      );
                      setAccAvatarFile(null);
                      setIsEditingAccount(true);
                    }}
                    style={({ pressed }) => [
                      styles.glassPrimaryActionBtn,
                      pressed ? styles.glassButtonPressed : null,
                    ]}
                  >
                    <Ionicons name="create-outline" size={16} color="#ffffff" />
                    <Text style={styles.glassPrimaryActionText}>
                      Chỉnh sửa Profile
                    </Text>
                  </Pressable>
                </>
              ) : (
                <View style={styles.formStack}>
                  <View style={styles.formFieldGroup}>
                    <Text style={styles.glassInputLabel}>
                      Ảnh đại diện tài khoản
                    </Text>
                    <Pressable
                      onPress={handlePickAvatar}
                      style={({ pressed }) => [
                        styles.avatarPickerRowBtn,
                        pressed ? styles.glassButtonPressed : null,
                      ]}
                    >
                      <Ionicons
                        name="cloud-upload-outline"
                        size={18}
                        color="#005284"
                      />
                      <Text style={styles.avatarPickerRowText}>
                        {accAvatarFile
                          ? `Đã chọn: ${accAvatarFile.name || 'Ảnh mới'}`
                          : 'Chọn ảnh mới từ thư viện hoặc máy ảnh'}
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.formFieldGroup}>
                    <Text style={styles.glassInputLabel}>
                      Họ và tên tài khoản *
                    </Text>
                    <TextInput
                      style={styles.glassTextInput}
                      value={accFullName}
                      onChangeText={setAccFullName}
                      placeholder="Nhập họ và tên đầy đủ"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>

                  <View style={styles.formFieldGroup}>
                    <Text style={styles.glassInputLabel}>
                      Số điện thoại liên hệ *
                    </Text>
                    <TextInput
                      style={styles.glassTextInput}
                      value={accPhone}
                      onChangeText={setAccPhone}
                      keyboardType="phone-pad"
                      placeholder="Nhập số điện thoại"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>

                  <View style={styles.formFieldGroup}>
                    <Text style={styles.glassInputLabel}>
                      Email đăng nhập (Cố định)
                    </Text>
                    <TextInput
                      style={[
                        styles.glassTextInput,
                        styles.glassTextInputDisabled,
                      ]}
                      value={user?.email || ''}
                      editable={false}
                    />
                  </View>

                  <View style={styles.modalFooterRow}>
                    <Pressable
                      onPress={() => {
                        setAccAvatarFile(null);
                        setAccAvatarPreview(null);
                        setIsEditingAccount(false);
                      }}
                      style={styles.glassCancelBtn}
                    >
                      <Text style={styles.glassCancelBtnText}>Hủy</Text>
                    </Pressable>

                    <Pressable
                      onPress={handleSaveAccountProfile}
                      disabled={isSavingAccount}
                      style={styles.glassPrimaryActionBtn}
                    >
                      {isSavingAccount ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={styles.glassPrimaryActionText}>
                          Lưu Cập Nhật
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              )}
            </GlassCard>
          </View>
        )}
      </ScrollView>

      {/* =========================================================================
          MODAL 1 & 2: KHAI BÁO / CHỈNH SỬA HỒ SƠ BỆNH NHÂN (WF-05)
         ========================================================================= */}
      <PatientFormModal
        visible={patientModalMode !== null}
        mode={patientModalMode === 'edit' ? 'edit' : 'create'}
        patientId={patientRecord?.patientId}
        initialValues={patientFormInitial}
        onClose={() => setPatientModalMode(null)}
        onSaved={handlePatientSaved}
      />

      {/* =========================================================================
          MODAL 3: TRA CỨU & LIÊN KẾT HỒ SƠ BỆNH NHÂN CŨ (WF-05)
         ========================================================================= */}
      <LinkPatientModal
        visible={isLinkModalOpen}
        defaultPhoneNumber={user?.phoneNumber || ''}
        onClose={() => setIsLinkModalOpen(false)}
        onLinked={handlePatientSaved}
        onSwitchToCreate={(prefill) => {
          setIsLinkModalOpen(false);
          setTimeout(() => handleOpenCreateModal(prefill), 220);
        }}
      />

      {/* =========================================================================
          MODAL 4: ĐỔI MẬT KHẨU (COMPACT WHITE DIALOG ĐỒNG BỘ HỆ THỐNG)
         ========================================================================= */}
      <Modal
        visible={isPasswordModalOpen}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setIsPasswordModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={styles.modalBackdropHit}
            onPress={() => setIsPasswordModalOpen(false)}
          />
          <View style={styles.glassModalSheet}>
            <View style={styles.passHeader}>
              <View style={styles.passHeaderLeft}>
                <View style={styles.passHeaderIconBox}>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#005284" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.passHeaderTitle}>Bảo mật &amp; Đổi mật khẩu</Text>
                  <Text style={styles.passHeaderSub}>
                    Nhập mật khẩu hiện tại và mật khẩu mới
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setIsPasswordModalOpen(false)}
                style={styles.glassCloseSmallCircle}
                accessibilityRole="button"
                accessibilityLabel="Đóng"
              >
                <Ionicons name="close" size={18} color="#475569" />
              </Pressable>
            </View>

            <ScrollView
              style={styles.passScrollView}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.passScrollBody}
            >
              {passSuccessMsg ? (
                <View style={styles.toastGlassCard}>
                  <Ionicons name="checkmark-circle" size={17} color="#059669" />
                  <Text style={styles.toastText}>{passSuccessMsg}</Text>
                </View>
              ) : null}

              {passErrorMsg ? (
                <View style={styles.errorGlassBanner}>
                  <Ionicons name="alert-circle" size={17} color="#dc2626" />
                  <Text style={styles.errorBannerText}>{passErrorMsg}</Text>
                </View>
              ) : null}

              <View style={styles.passFieldGroup}>
                <Text style={styles.passFieldLabel}>
                  Mật khẩu hiện tại <Text style={{ color: '#dc2626' }}>*</Text>
                </Text>
                <View style={styles.passwordInputWrap}>
                  <TextInput
                    style={styles.passwordInput}
                    secureTextEntry={!showCurrentPass}
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    placeholder="Nhập mật khẩu hiện tại"
                    placeholderTextColor="#94a3b8"
                  />
                  <Pressable
                    style={styles.eyeIconBtn}
                    onPress={() => setShowCurrentPass(!showCurrentPass)}
                  >
                    <Ionicons
                      name={showCurrentPass ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color="#64748b"
                    />
                  </Pressable>
                </View>
              </View>

              <View style={styles.passFieldGroup}>
                <Text style={styles.passFieldLabel}>
                  Mật khẩu mới <Text style={{ color: '#dc2626' }}>*</Text>
                </Text>
                <View style={styles.passwordInputWrap}>
                  <TextInput
                    style={styles.passwordInput}
                    secureTextEntry={!showNewPass}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="Ít nhất 8 ký tự"
                    placeholderTextColor="#94a3b8"
                  />
                  <Pressable
                    style={styles.eyeIconBtn}
                    onPress={() => setShowNewPass(!showNewPass)}
                  >
                    <Ionicons
                      name={showNewPass ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color="#64748b"
                    />
                  </Pressable>
                </View>
              </View>

              <View style={[styles.passFieldGroup, { marginBottom: 4 }]}>
                <Text style={styles.passFieldLabel}>
                  Xác nhận mật khẩu mới <Text style={{ color: '#dc2626' }}>*</Text>
                </Text>
                <View style={styles.passwordInputWrap}>
                  <TextInput
                    style={styles.passwordInput}
                    secureTextEntry={!showConfirmPass}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Nhập lại mật khẩu mới"
                    placeholderTextColor="#94a3b8"
                  />
                  <Pressable
                    style={styles.eyeIconBtn}
                    onPress={() => setShowConfirmPass(!showConfirmPass)}
                  >
                    <Ionicons
                      name={showConfirmPass ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color="#64748b"
                    />
                  </Pressable>
                </View>
              </View>
            </ScrollView>

            <View style={styles.passFooterRow}>
              <Pressable
                style={styles.passCancelBtn}
                onPress={() => setIsPasswordModalOpen(false)}
                disabled={isChangingPass}
              >
                <Text style={styles.passCancelText}>Huỷ</Text>
              </Pressable>
              <Pressable
                style={[styles.passSubmitBtn, isChangingPass && { opacity: 0.6 }]}
                onPress={handleChangePassword}
                disabled={isChangingPass}
              >
                {isChangingPass ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.passSubmitText}>Cập nhật mật khẩu</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* =========================================================================
          MODAL 5: INFO SHEET (LIGHT GLASS)
         ========================================================================= */}
      <Modal
        visible={!!infoModal}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setInfoModal(null)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={styles.infoGlassModalCard}>
            <Text style={styles.infoModalTitle}>{infoModal?.title}</Text>
            <Text style={styles.infoModalContent}>{infoModal?.content}</Text>
            <Pressable
              style={styles.glassPrimaryActionBtn}
              onPress={() => setInfoModal(null)}
            >
              <Text style={styles.glassPrimaryActionText}>Đóng</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#eef5ff',
  },

  // Ambient Medical Light Glows Behind Frosted Glass
  ambientOrbTopLeft: {
    position: 'absolute',
    top: -60,
    left: -50,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(59, 130, 246, 0.16)',
  },
  ambientOrbCenterRight: {
    position: 'absolute',
    top: '32%',
    right: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
  },
  ambientOrbBottomLeft: {
    position: 'absolute',
    bottom: 60,
    left: -60,
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(37, 99, 235, 0.1)',
  },

  // Floating Frosted Top Header (When in sub-screen)
  floatingTopBar: {
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    backgroundColor: 'rgba(238, 245, 255, 0.85)',
  },
  glassBackCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: '#dbeafe',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  headerSpacer: {
    width: 42,
    height: 42,
  },
  glassCloseSmallCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glassButtonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }],
  },
  floatingHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: 0.2,
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: BottomTabInset + Spacing.five,
  },
  hubContainer: {
    gap: 14,
  },

  // Core Hospital Light Glassmorphism Card
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.14)',
    paddingVertical: 10,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  glassSpecularRim: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1.5,
    backgroundColor: '#ffffff',
  },
  glassPaddingCard: {
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 16,
  },

  // Profile Header Row inside Top Glass Card
  profileGlassHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15, 23, 42, 0.08)',
    marginBottom: 6,
  },
  glassAvatarContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    padding: 2,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    backgroundColor: '#eff6ff',
  },
  glassAvatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  glassAvatarFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    backgroundColor: '#005284',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glassAvatarInitial: {
    fontSize: 19,
    fontWeight: '800',
    color: '#ffffff',
  },
  avatarUploadWrap: {
    position: 'relative',
  },
  avatarCameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#005284',
    borderWidth: 2,
    borderColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  changeAvatarLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  changeAvatarLinkText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#005284',
  },
  avatarPickerRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#93c5fd',
    borderStyle: 'dashed',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  avatarPickerRowText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#005284',
    flex: 1,
  },
  profileTextCol: {
    flex: 1,
    gap: 2,
  },
  profileNameText: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  profileEmailText: {
    fontSize: 12.5,
    color: '#64748b',
  },
  glassMiniPill: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  glassMiniPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#005284',
  },

  // Clean Light Glass Menu Rows
  menuSectionHeader: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.7,
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 6,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    marginHorizontal: 10,
    marginVertical: 4,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.13)',
  },
  menuRowPressed: {
    backgroundColor: 'rgba(219, 234, 254, 0.45)',
  },
  menuRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIconBoxDanger: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
  },
  menuRowLabel: {
    flex: 1,
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#1e293b',
  },
  menuRowLabelDanger: {
    color: '#e11d48',
    fontWeight: '700',
  },
  menuRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
  },
  menuRightPill: {
    backgroundColor: '#f0f7ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    maxWidth: 140,
  },
  menuRightPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#005284',
  },

  // Version Footer Text
  versionFooterText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 6,
    marginBottom: 8,
  },

  // Suggestion Glass Card
  suggestionGlassCard: {
    borderColor: '#93c5fd',
    backgroundColor: 'rgba(239, 246, 255, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  suggestionInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  suggestionGlassIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#dbeafe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  suggestionGlassTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  suggestionGlassSub: {
    fontSize: 12,
    color: '#005284',
    fontWeight: '600',
  },

  // Sub-screens Glass Elements
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  glassIconSquare: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  subCardTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  subCardDesc: {
    fontSize: 12.5,
    color: '#64748b',
    lineHeight: 18,
    marginTop: 2,
  },
  actionStack: {
    gap: 10,
  },
  glassPrimaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#005284',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
    shadowColor: '#005284',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  glassPrimaryActionText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
  },
  glassSecondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
  },
  glassSecondaryActionText: {
    color: '#005284',
    fontSize: 13.5,
    fontWeight: '700',
  },

  // Patient Detail Fields inside Glass Card
  patientIdentityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  badgeInlineWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  patientTitleName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  emeraldGlassBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  emeraldGlassBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#047857',
  },
  patientCodeSubtitle: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 4,
  },
  patientCodeHighlight: {
    fontWeight: '800',
    color: '#005284',
  },
  glassFieldSection: {
    gap: 10,
  },
  glassSectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.6,
  },
  glassGrid2Col: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  glassFieldCellHalf: {
    minWidth: '47%',
    flex: 1,
    backgroundColor: 'rgba(241, 245, 249, 0.75)',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  glassFieldCellFull: {
    width: '100%',
    backgroundColor: 'rgba(241, 245, 249, 0.75)',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  glassFieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.4,
  },
  glassFieldValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  glassFieldValueEmerald: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },

  // Loading & Empty Glass Cards
  loadingGlassCard: {
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingGlassText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  emptyGlassCard: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyGlassTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  emptyGlassDesc: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
  },

  // Toast & Error Glass Banners
  floatingToastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 100,
  },
  toastGlassCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(236, 253, 245, 0.96)',
    borderColor: '#6ee7b7',
  },
  toastText: {
    color: '#065f46',
    fontSize: 12.5,
    fontWeight: '700',
    flex: 1,
  },
  errorGlassBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#fef2f2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorBannerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#b91c1c',
    flex: 1,
  },

  // Frosted Light Glass Modals & Inputs
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
  modalBackdropHit: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  glassModalSheet: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '82%',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 22,
    elevation: 14,
  },
  passHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  passHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingRight: 8,
  },
  passHeaderIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E6F1FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  passHeaderTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  passHeaderSub: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 1,
  },
  passScrollView: {
    flexGrow: 0,
  },
  passScrollBody: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
  },
  passFieldGroup: {
    marginBottom: 2,
  },
  passFieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 4,
  },
  passFooterRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  passCancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  passCancelText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  passSubmitBtn: {
    flex: 1.8,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#005284',
    alignItems: 'center',
    justifyContent: 'center',
  },
  passSubmitText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalScrollBody: {
    padding: 20,
    gap: 14,
  },
  formStack: {
    gap: 14,
  },
  formFieldGroup: {
    gap: 6,
  },
  glassInputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  glassTextInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0f172a',
  },
  glassTextInputDisabled: {
    backgroundColor: '#f1f5f9',
    color: '#64748b',
  },
  genderRow: {
    flexDirection: 'row',
    gap: 10,
  },
  genderGlassBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  genderGlassBtnActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#005284',
  },
  genderGlassText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  genderGlassTextActive: {
    color: '#005284',
    fontWeight: '800',
  },
  modalFooterRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 8,
  },
  glassCancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassCancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  passwordInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    backgroundColor: '#F7F9FF',
    borderWidth: 1,
    borderColor: '#dce3ee',
    borderRadius: 10,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0f172a',
  },
  eyeIconBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  // Matched Profile Box
  matchedGlassBox: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  matchedTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  matchedBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
  },
  matchedCodeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  matchedPatientName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  matchedSubMeta: {
    fontSize: 12,
    color: '#475569',
  },

  // Info Solid Modal
  infoGlassModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 22,
    gap: 14,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  infoModalTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  infoModalContent: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
  },
});
