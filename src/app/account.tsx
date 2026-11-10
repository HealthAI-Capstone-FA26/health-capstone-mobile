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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  type PatientGender,
  type MatchSuggestionResult,
} from '@/services/patient.service';

interface ProfileItem {
  id: string;
  patientCode?: string;
  relationship: string;
  fullName: string;
  dob: string; // YYYY-MM-DD
  gender: 'Nam' | 'Nữ' | 'Khác';
  identityCard: string;
  insuranceCard: string;
  phone: string;
  email: string;
  address: string;
  isBackendRecord?: boolean;
}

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
            color={isDanger ? '#e11d48' : '#0052cc'}
          />
        </View>
        <Text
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

const mapRelationshipToFE = (rel?: string): string => {
  if (!rel) return 'Bản thân';
  const lower = rel.toLowerCase();
  if (lower === 'self' || lower === 'bản thân') return 'Bản thân';
  if (lower === 'child' || lower === 'con cái' || lower === 'con') return 'Con cái';
  if (
    lower === 'parent' ||
    lower === 'bố/mẹ' ||
    lower === 'cha mẹ' ||
    lower === 'cha / mẹ' ||
    lower === 'bố' ||
    lower === 'mẹ'
  )
    return 'Bố/Mẹ';
  if (lower === 'spouse' || lower === 'vợ/chồng' || lower === 'vợ' || lower === 'chồng')
    return 'Vợ/Chồng';
  if (lower === 'guardian' || lower === 'người giám hộ') return 'Người giám hộ';
  return 'Người thân';
};

const mapGenderToFE = (g?: string): 'Nam' | 'Nữ' | 'Khác' => {
  if (g === 'male' || g === 'Nam') return 'Nam';
  if (g === 'female' || g === 'Nữ') return 'Nữ';
  return 'Khác';
};

const mapGenderToBE = (g: string): PatientGender => {
  if (g === 'Nam') return 'male';
  if (g === 'Nữ') return 'female';
  return 'other';
};

const formatDateForDisplay = (dobStr?: string): string => {
  if (!dobStr) return 'Chưa cập nhật';
  const clean = dobStr.split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
  }
  return dobStr;
};

export default function AccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated, setUser, logout } = useAuth();

  const [subScreen, setSubScreen] = useState<ActiveSubScreen>('hub');

  // --- Patient Profile State ---
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Match suggestion state
  const [suggestedProfile, setSuggestedProfile] = useState<
    MatchSuggestionResult['patient'] | null
  >(null);

  // Modals State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState<boolean>(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState<boolean>(false);
  const [infoModal, setInfoModal] = useState<{
    title: string;
    content: string;
  } | null>(null);

  // Create / Edit Patient Form State
  const [patientForm, setPatientForm] = useState<ProfileItem>({
    id: '',
    relationship: 'Bản thân',
    fullName: '',
    dob: '',
    gender: 'Nam',
    identityCard: '',
    insuranceCard: '',
    phone: '',
    email: '',
    address: '',
    isBackendRecord: false,
  });
  const [isSubmittingPatient, setIsSubmittingPatient] = useState<boolean>(false);
  const [patientFormError, setPatientFormError] = useState<string | null>(null);

  // Link Patient Modal State
  const [linkCccd, setLinkCccd] = useState<string>('');
  const [linkBhyt, setLinkBhyt] = useState<string>('');
  const [linkPhone, setLinkPhone] = useState<string>('');
  const [isSearchingMatch, setIsSearchingMatch] = useState<boolean>(false);
  const [matchedProfile, setMatchedProfile] = useState<
    MatchSuggestionResult['patient'] | null
  >(null);
  const [hasSearchedMatch, setHasSearchedMatch] = useState<boolean>(false);
  const [isLinkingProfile, setIsLinkingProfile] = useState<boolean>(false);
  const [linkError, setLinkError] = useState<string | null>(null);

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
          const mapped: ProfileItem[] = myPatients.map((p) => ({
            id: p.patientId,
            patientCode: p.patientCode,
            relationship: mapRelationshipToFE(p.relationship),
            fullName: p.fullName || '',
            dob: p.dateOfBirth ? p.dateOfBirth.split('T')[0] : '',
            gender: mapGenderToFE(p.gender),
            identityCard: p.identityNumber || '',
            insuranceCard: p.insuranceNumber || '',
            phone: p.phoneNumber || '',
            email: p.email || '',
            address: p.address || '',
            isBackendRecord: true,
          }));
          setProfiles(mapped);
        } else {
          setProfiles([]);
          try {
            const cleanPhone = (
              freshUser?.phoneNumber ||
              user?.phoneNumber ||
              ''
            ).replace(/\D/g, '');
            const suggestion = await patientService.findMatchSuggestion({
              phoneNumber: cleanPhone || undefined,
            });
            if (suggestion?.matched && suggestion.patient?.patientId) {
              setSuggestedProfile(suggestion.patient);
            }
          } catch {
            // ignore suggestion error
          }
        }
      } catch (err: any) {
        setProfileError(
          err?.message || 'Không thể tải danh sách hồ sơ bệnh nhân'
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

  if (!isAuthenticated) {
    return <AuthScreen onSuccess={() => { }} />;
  }

  const activeProfile = profiles[0] || null;
  const hasSelfProfile = profiles.length > 0;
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

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setPatientForm({
      id: '',
      relationship: 'Bản thân',
      fullName: user?.fullName || '',
      dob: '',
      gender: 'Nam',
      identityCard: '',
      insuranceCard: '',
      phone: user?.phoneNumber || '',
      email: user?.email || '',
      address: '',
      isBackendRecord: false,
    });
    setPatientFormError(null);
    setIsCreateModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (profile: ProfileItem) => {
    setPatientForm({ ...profile });
    setPatientFormError(null);
    setIsEditModalOpen(true);
  };

  // Open Link Modal
  const handleOpenLinkModal = () => {
    setLinkError(null);
    setLinkCccd('');
    setLinkBhyt('');
    setLinkPhone(user?.phoneNumber || '');
    if (suggestedProfile) {
      setMatchedProfile(suggestedProfile);
      setHasSearchedMatch(true);
    } else {
      setMatchedProfile(null);
      setHasSearchedMatch(false);
    }
    setIsLinkModalOpen(true);
  };

  // Open Change Password Modal
  const handleOpenPasswordModal = () => {
    setPassErrorMsg('');
    setPassSuccessMsg('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setIsPasswordModalOpen(true);
  };

  // Submit Create Patient Profile
  const handleCreatePatientSubmit = async () => {
    if (!patientForm.fullName.trim()) {
      setPatientFormError('Vui lòng nhập họ và tên bệnh nhân');
      return;
    }
    if (!patientForm.identityCard.trim()) {
      setPatientFormError('Vui lòng nhập số CCCD / CMND');
      return;
    }
    if (!patientForm.dob.trim()) {
      setPatientFormError('Vui lòng nhập ngày sinh (YYYY-MM-DD)');
      return;
    }
    if (!patientForm.phone.trim()) {
      setPatientFormError('Vui lòng nhập số điện thoại liên hệ');
      return;
    }

    setIsSubmittingPatient(true);
    setPatientFormError(null);

    try {
      const payload = {
        fullName: patientForm.fullName.trim(),
        dateOfBirth: patientForm.dob.trim(),
        gender: mapGenderToBE(patientForm.gender),
        phoneNumber: patientForm.phone.trim(),
        identityNumber: patientForm.identityCard.trim() || undefined,
        insuranceNumber: patientForm.insuranceCard.trim() || undefined,
        email: patientForm.email.trim() || undefined,
        address: patientForm.address.trim() || undefined,
        relationship: 'self',
      };

      try {
        await patientService.createPatient(payload);
      } catch (createErr: any) {
        if (
          createErr?.message?.includes('đã có hồ sơ') ||
          createErr?.status === 409
        ) {
          const cleanPhone = payload.phoneNumber.replace(/\D/g, '');
          const suggestion = await patientService.findMatchSuggestion({
            phoneNumber: cleanPhone || undefined,
            identityNumber: payload.identityNumber,
          });
          if (suggestion?.matched && suggestion.patient?.patientId) {
            await patientService.linkUser(suggestion.patient.patientId);
          } else {
            throw createErr;
          }
        } else {
          throw createErr;
        }
      }

      setIsCreateModalOpen(false);
      setSuggestedProfile(null);
      showToast(`Đã tạo thành công hồ sơ bệnh nhân ${patientForm.fullName}!`);
      loadData(true);
    } catch (err: any) {
      setPatientFormError(
        err?.message || 'Tạo hồ sơ bệnh nhân thất bại. Vui lòng kiểm tra lại.'
      );
    } finally {
      setIsSubmittingPatient(false);
    }
  };

  // Submit Edit Patient Profile
  const handleEditPatientSubmit = async () => {
    if (!patientForm.fullName.trim()) {
      setPatientFormError('Vui lòng nhập họ và tên bệnh nhân');
      return;
    }
    if (!patientForm.identityCard.trim()) {
      setPatientFormError('Vui lòng nhập số CCCD / CMND');
      return;
    }

    setIsSubmittingPatient(true);
    setPatientFormError(null);

    try {
      const payload = {
        fullName: patientForm.fullName.trim(),
        dateOfBirth: patientForm.dob.trim(),
        gender: mapGenderToBE(patientForm.gender),
        phoneNumber: patientForm.phone.trim(),
        identityNumber: patientForm.identityCard.trim() || undefined,
        insuranceNumber: patientForm.insuranceCard.trim() || undefined,
        email: patientForm.email.trim() || undefined,
        address: patientForm.address.trim() || undefined,
        relationship: patientForm.relationship,
      };

      if (patientForm.id) {
        await patientService.updatePatient(patientForm.id, payload);
      }

      setIsEditModalOpen(false);
      showToast(
        `Đã cập nhật thành công hồ sơ bệnh nhân ${patientForm.fullName}!`
      );
      loadData(true);
    } catch (err: any) {
      setPatientFormError(
        err?.message || 'Cập nhật hồ sơ bệnh nhân thất bại. Vui lòng kiểm tra lại.'
      );
    } finally {
      setIsSubmittingPatient(false);
    }
  };

  // Search Match Suggestion
  const handleSearchMatch = async () => {
    setLinkError(null);
    const cleanCccd = linkCccd.trim();
    const cleanBhyt = linkBhyt.trim();
    const cleanPhone = linkPhone.trim().replace(/\D/g, '');

    if (!cleanCccd && !cleanBhyt && !cleanPhone) {
      setLinkError(
        'Vui lòng nhập ít nhất Số CCCD/CMND, Số thẻ BHYT hoặc Số điện thoại để tra cứu'
      );
      return;
    }

    setIsSearchingMatch(true);
    setHasSearchedMatch(true);
    try {
      const res = await patientService.findMatchSuggestion({
        identityNumber: cleanCccd || undefined,
        insuranceNumber: cleanBhyt || undefined,
        phoneNumber: cleanPhone || undefined,
      });
      if (res?.matched && res.patient) {
        setMatchedProfile(res.patient);
      } else {
        setMatchedProfile(null);
      }
    } catch (err: any) {
      setLinkError(err?.message || 'Lỗi khi tra cứu hồ sơ tại bệnh viện');
      setMatchedProfile(null);
    } finally {
      setIsSearchingMatch(false);
    }
  };

  // Confirm Link Patient Profile
  const handleConfirmLinkProfile = async () => {
    if (!matchedProfile?.patientId) return;
    setIsLinkingProfile(true);
    setLinkError(null);
    try {
      await patientService.linkUser(matchedProfile.patientId);
      setIsLinkModalOpen(false);
      setSuggestedProfile(null);
      showToast(
        `Liên kết hồ sơ ${matchedProfile.fullName || ''} thành công!`
      );
      loadData(true);
    } catch (err: any) {
      setLinkError(
        err?.message || 'Không thể liên kết hồ sơ này. Vui lòng kiểm tra lại.'
      );
    } finally {
      setIsLinkingProfile(false);
    }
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
          phoneNumber: user?.phoneNumber || activeProfile?.phone || undefined,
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
    Alert.alert(
      'Đăng xuất',
      'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: () => logout(),
        },
      ]
    );
  };

  return (
    <View style={styles.screenRoot}>
      <StatusBar barStyle="dark-content" />

      {/* =========================================================================
          GLOBAL WALLPAPER BACKGROUND (HỖ TRỢ HIỆU ỨNG KÍNH MỜ GLASSMORPHISM)
         ========================================================================= */}
      <AppBackground />

      {/* =========================================================================
          FLOATING FROSTED TOP BAR (CHỈ HIỆN KHI Ở SUB-SCREEN CHI TIẾT)
         ========================================================================= */}
      {subScreen !== 'hub' ? (
        <View style={[styles.floatingTopBar, { paddingTop: insets.top + 8 }]}>
          <Pressable
            onPress={() => setSubScreen('hub')}
            style={({ pressed }) => [
              styles.glassBackCircle,
              pressed ? styles.glassButtonPressed : null,
            ]}
          >
            <Ionicons name="arrow-back" size={20} color="#0052cc" />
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
          { paddingTop: subScreen !== 'hub' ? insets.top + 68 : insets.top + 14 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            tintColor="#0052cc"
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
                    <Ionicons name="sparkles" size={18} color="#0052cc" />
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
                  <Ionicons name="chevron-forward" size={18} color="#0052cc" />
                </Pressable>
              </GlassCard>
            ) : null}

            {/* KHỐI KÍNH 2: CÁC DỊCH VỤ HỒ SƠ & TÀI KHOẢN BỆNH VIỆN */}
            <GlassCard>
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
                    handleOpenEditModal(activeProfile);
                  } else {
                    handleOpenCreateModal();
                  }
                }}
              />

              <GlassMenuRow
                icon="calendar-outline"
                label="Lịch hẹn & Đặt khám"
                onPress={() => router.push('/appointments' as any)}
              />

              <GlassMenuRow
                icon="checkmark-done-circle-outline"
                label="Tra cứu & Liên kết hồ sơ cũ"
                onPress={handleOpenLinkModal}
              />

              <GlassMenuRow
                icon="book-outline"
                label="Kết quả khám & Cận lâm sàng"
                onPress={() => router.push('/results' as any)}
              />

              <GlassMenuRow
                icon="extension-puzzle-outline"
                label="Đồng bộ dữ liệu y tế"
                rightText={isRefreshing ? 'Đang tải...' : 'Làm mới'}
                onPress={() => loadData(true)}
              />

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
            </GlassCard>

            {/* KHỐI KÍNH 3: VỀ CHÚNG TÔI & ĐĂNG XUẤT */}
            <GlassCard>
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
              SUB-SCREEN 1: CHI TIẾT HỒ SƠ Y TẾ CÁ NHÂN (LIGHT GLASSMORPHISM)
             ========================================================================= */
          <View style={styles.hubContainer}>
            <GlassCard style={styles.glassPaddingCard}>
              <View style={styles.subHeaderRow}>
                <View style={styles.glassIconSquare}>
                  <Ionicons name="id-card-outline" size={22} color="#0052cc" />
                </View>
                <View style={styles.profileTextCol}>
                  <Text style={styles.subCardTitle}>Hồ Sơ Y Tế Cá Nhân</Text>
                  <Text style={styles.subCardDesc}>
                    Quản lý thông tin định danh và hồ sơ hành chính gắn với tài
                    khoản của bạn tại Phòng Khám Tim Mạch.
                  </Text>
                </View>
              </View>

              {!hasSelfProfile ? (
                <View style={styles.actionStack}>
                  <Pressable
                    onPress={handleOpenLinkModal}
                    style={({ pressed }) => [
                      styles.glassSecondaryActionBtn,
                      pressed ? styles.glassButtonPressed : null,
                    ]}
                  >
                    <Ionicons name="link-outline" size={16} color="#0052cc" />
                    <Text style={styles.glassSecondaryActionText}>
                      Tra Cứu & Liên Kết Hồ Sơ Cũ
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleOpenCreateModal}
                    style={({ pressed }) => [
                      styles.glassPrimaryActionBtn,
                      pressed ? styles.glassButtonPressed : null,
                    ]}
                  >
                    <Ionicons name="add" size={18} color="#ffffff" />
                    <Text style={styles.glassPrimaryActionText}>
                      Khai Báo Hồ Sơ Bản Thân
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() =>
                    activeProfile ? handleOpenEditModal(activeProfile) : null
                  }
                  style={({ pressed }) => [
                    styles.glassPrimaryActionBtn,
                    pressed ? styles.glassButtonPressed : null,
                  ]}
                >
                  <Ionicons name="create-outline" size={16} color="#ffffff" />
                  <Text style={styles.glassPrimaryActionText}>
                    Chỉnh Sửa Thông Tin Hồ Sơ
                  </Text>
                </Pressable>
              )}
            </GlassCard>

            {profileError ? (
              <GlassCard style={styles.errorGlassBanner}>
                <Ionicons name="alert-circle" size={18} color="#dc2626" />
                <Text style={styles.errorBannerText}>{profileError}</Text>
              </GlassCard>
            ) : null}

            {isInitialLoading && profiles.length === 0 ? (
              <GlassCard style={styles.loadingGlassCard}>
                <ActivityIndicator size="large" color="#0052cc" />
                <Text style={styles.loadingGlassText}>
                  Đang tải thông tin hồ sơ bệnh nhân...
                </Text>
              </GlassCard>
            ) : !activeProfile ? (
              <GlassCard style={styles.emptyGlassCard}>
                <Ionicons name="person-outline" size={34} color="#0052cc" />
                <Text style={styles.emptyGlassTitle}>
                  Bạn chưa có hồ sơ bệnh nhân liên kết
                </Text>
                <Text style={styles.emptyGlassDesc}>
                  Vui lòng liên kết hồ sơ đã từng khám tại Phòng Khám Tim Mạch
                  hoặc khai báo hồ sơ bệnh nhân để đặt lịch khám.
                </Text>
              </GlassCard>
            ) : (
              <GlassCard style={styles.glassPaddingCard}>
                {/* Patient Identity Header */}
                <View style={styles.patientIdentityHeader}>
                  <View style={styles.glassAvatarContainer}>
                    <View style={styles.glassAvatarFallback}>
                      <Text style={styles.glassAvatarInitial}>
                        {activeProfile.fullName
                          ? activeProfile.fullName.charAt(0).toUpperCase()
                          : 'B'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.profileTextCol}>
                    <View style={styles.badgeInlineWrap}>
                      <Text style={styles.patientTitleName}>
                        {activeProfile.fullName}
                      </Text>
                      <View style={styles.emeraldGlassBadge}>
                        <Ionicons
                          name="shield-checkmark"
                          size={12}
                          color="#059669"
                        />
                        <Text style={styles.emeraldGlassBadgeText}>
                          Hồ sơ chính chủ
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.patientCodeSubtitle}>
                      Mã Bệnh Nhân:{' '}
                      <Text style={styles.patientCodeHighlight}>
                        {activeProfile.patientCode || 'Chưa cấp mã'}
                      </Text>
                    </Text>
                  </View>
                </View>

                {/* Group 1: Nhân khẩu học */}
                <View style={styles.glassFieldSection}>
                  <Text style={styles.glassSectionHeading}>
                    THÔNG TIN CÁ NHÂN & NHÂN KHẨU HỌC
                  </Text>
                  <View style={styles.glassGrid2Col}>
                    <View style={styles.glassFieldCellHalf}>
                      <Text style={styles.glassFieldLabel}>HỌ VÀ TÊN</Text>
                      <Text style={styles.glassFieldValue}>
                        {activeProfile.fullName || 'Chưa cập nhật'}
                      </Text>
                    </View>
                    <View style={styles.glassFieldCellHalf}>
                      <Text style={styles.glassFieldLabel}>TRẠNG THÁI</Text>
                      <Text style={styles.glassFieldValueEmerald}>
                        Đã liên kết tài khoản
                      </Text>
                    </View>
                    <View style={styles.glassFieldCellHalf}>
                      <Text style={styles.glassFieldLabel}>NGÀY SINH</Text>
                      <Text style={styles.glassFieldValue}>
                        {formatDateForDisplay(activeProfile.dob)}
                      </Text>
                    </View>
                    <View style={styles.glassFieldCellHalf}>
                      <Text style={styles.glassFieldLabel}>GIỚI TÍNH</Text>
                      <Text style={styles.glassFieldValue}>
                        {activeProfile.gender}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Group 2: Định danh & BHYT */}
                <View style={styles.glassFieldSection}>
                  <Text style={styles.glassSectionHeading}>
                    GIẤY TỜ ĐỊNH DANH & BẢO HIỂM Y TẾ
                  </Text>
                  <View style={styles.glassGrid2Col}>
                    <View style={styles.glassFieldCellHalf}>
                      <Text style={styles.glassFieldLabel}>SỐ CCCD / CMND</Text>
                      <Text style={styles.glassFieldValue}>
                        {activeProfile.identityCard || 'Chưa cập nhật'}
                      </Text>
                    </View>
                    <View style={styles.glassFieldCellHalf}>
                      <Text style={styles.glassFieldLabel}>MÃ THẺ BHYT</Text>
                      <Text style={styles.glassFieldValue}>
                        {activeProfile.insuranceCard || 'Chưa cập nhật'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Group 3: Liên hệ & Nơi cư trú */}
                <View style={styles.glassFieldSection}>
                  <Text style={styles.glassSectionHeading}>
                    THÔNG TIN LIÊN HỆ & NƠI CƯ TRÚ
                  </Text>
                  <View style={styles.glassGrid2Col}>
                    <View style={styles.glassFieldCellHalf}>
                      <Text style={styles.glassFieldLabel}>SỐ ĐIỆN THOẠI</Text>
                      <Text style={styles.glassFieldValue}>
                        {activeProfile.phone || 'Chưa cập nhật'}
                      </Text>
                    </View>
                    <View style={styles.glassFieldCellHalf}>
                      <Text style={styles.glassFieldLabel}>EMAIL</Text>
                      <Text style={styles.glassFieldValue} numberOfLines={1}>
                        {activeProfile.email || 'Chưa cập nhật'}
                      </Text>
                    </View>
                    <View style={styles.glassFieldCellFull}>
                      <Text style={styles.glassFieldLabel}>
                        ĐỊA CHỈ THƯỜNG TRÚ
                      </Text>
                      <Text style={styles.glassFieldValue}>
                        {activeProfile.address || 'Chưa cập nhật'}
                      </Text>
                    </View>
                  </View>
                </View>
              </GlassCard>
            )}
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
                      color="#0052cc"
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
                          activeProfile?.phone ||
                          'Chưa cập nhật'}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      setAccFullName(user?.fullName || '');
                      setAccPhone(
                        user?.phoneNumber || activeProfile?.phone || ''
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
                        color="#0052cc"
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
          MODAL 1 & 2: KHAI BÁO / CHỈNH SỬA HỒ SƠ BỆNH NHÂN (LIGHT GLASS SHEET)
         ========================================================================= */}
      <Modal
        visible={isCreateModalOpen || isEditModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setIsCreateModalOpen(false);
          setIsEditModalOpen(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.glassModalSheet}>
            <View style={styles.glassSpecularRim} pointerEvents="none" />
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderTitle}>
                {isEditModalOpen
                  ? 'Chỉnh Sửa Hồ Sơ Bệnh Nhân'
                  : 'Khai Báo Hồ Sơ Bệnh Nhân'}
              </Text>
              <Pressable
                onPress={() => {
                  setIsCreateModalOpen(false);
                  setIsEditModalOpen(false);
                }}
                style={styles.glassCloseSmallCircle}
              >
                <Ionicons name="close" size={18} color="#475569" />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollBody}
            >
              {patientFormError ? (
                <View style={styles.errorGlassBanner}>
                  <Ionicons name="alert-circle" size={16} color="#dc2626" />
                  <Text style={styles.errorBannerText}>{patientFormError}</Text>
                </View>
              ) : null}

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>
                  Họ và tên bệnh nhân (*)
                </Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={patientForm.fullName}
                  onChangeText={(v) =>
                    setPatientForm((p) => ({ ...p, fullName: v }))
                  }
                  placeholder="Nhập họ và tên đầy đủ"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>Số CCCD / CMND (*)</Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={patientForm.identityCard}
                  onChangeText={(v) =>
                    setPatientForm((p) => ({ ...p, identityCard: v }))
                  }
                  placeholder="Nhập số CCCD/CMND"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>
                  Mã số thẻ BHYT / Bảo hiểm
                </Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={patientForm.insuranceCard}
                  onChangeText={(v) =>
                    setPatientForm((p) => ({ ...p, insuranceCard: v }))
                  }
                  placeholder="Nhập mã thẻ BHYT (nếu có)"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>
                  Ngày sinh (*) (YYYY-MM-DD)
                </Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={patientForm.dob}
                  onChangeText={(v) =>
                    setPatientForm((p) => ({ ...p, dob: v }))
                  }
                  placeholder="Ví dụ: 2004-02-23"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>Giới tính (*)</Text>
                <View style={styles.genderRow}>
                  {(['Nam', 'Nữ', 'Khác'] as const).map((g) => {
                    const active = patientForm.gender === g;
                    return (
                      <Pressable
                        key={g}
                        style={[
                          styles.genderGlassBtn,
                          active ? styles.genderGlassBtnActive : null,
                        ]}
                        onPress={() =>
                          setPatientForm((p) => ({ ...p, gender: g }))
                        }
                      >
                        <Text
                          style={[
                            styles.genderGlassText,
                            active ? styles.genderGlassTextActive : null,
                          ]}
                        >
                          {g}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>
                  Số điện thoại liên hệ (*)
                </Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={patientForm.phone}
                  onChangeText={(v) =>
                    setPatientForm((p) => ({ ...p, phone: v }))
                  }
                  keyboardType="phone-pad"
                  placeholder="Nhập số điện thoại"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>Email nhận thông báo</Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={patientForm.email}
                  onChangeText={(v) =>
                    setPatientForm((p) => ({ ...p, email: v }))
                  }
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="nhapemail@example.com"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>Địa chỉ thường trú</Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={patientForm.address}
                  onChangeText={(v) =>
                    setPatientForm((p) => ({ ...p, address: v }))
                  }
                  placeholder="Nhập địa chỉ thường trú"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.modalFooterRow}>
                <Pressable
                  style={styles.glassCancelBtn}
                  onPress={() => {
                    setIsCreateModalOpen(false);
                    setIsEditModalOpen(false);
                  }}
                >
                  <Text style={styles.glassCancelBtnText}>Hủy</Text>
                </Pressable>

                <Pressable
                  style={styles.glassPrimaryActionBtn}
                  onPress={
                    isEditModalOpen
                      ? handleEditPatientSubmit
                      : handleCreatePatientSubmit
                  }
                  disabled={isSubmittingPatient}
                >
                  {isSubmittingPatient ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.glassPrimaryActionText}>
                      {isEditModalOpen
                        ? 'Lưu Thay Đổi'
                        : 'Tạo Hồ Sơ Bệnh Nhân'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* =========================================================================
          MODAL 3: TRA CỨU & LIÊN KẾT HỒ SƠ BỆNH NHÂN CŨ (LIGHT GLASS SHEET)
         ========================================================================= */}
      <Modal
        visible={isLinkModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsLinkModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.glassModalSheet}>
            <View style={styles.glassSpecularRim} pointerEvents="none" />
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderTitle}>
                Tra Cứu & Liên Kết Hồ Sơ
              </Text>
              <Pressable
                onPress={() => setIsLinkModalOpen(false)}
                style={styles.glassCloseSmallCircle}
              >
                <Ionicons name="close" size={18} color="#475569" />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollBody}
            >
              {linkError ? (
                <View style={styles.errorGlassBanner}>
                  <Ionicons name="alert-circle" size={16} color="#dc2626" />
                  <Text style={styles.errorBannerText}>{linkError}</Text>
                </View>
              ) : null}

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>Số CCCD / CMND</Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={linkCccd}
                  onChangeText={setLinkCccd}
                  placeholder="Ví dụ: 079204012699"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>
                  Số Thẻ BHYT (tùy chọn)
                </Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={linkBhyt}
                  onChangeText={setLinkBhyt}
                  placeholder="Ví dụ: DN4791234567890"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>
                  Số Điện Thoại Khai Báo Tại Viện
                </Text>
                <TextInput
                  style={styles.glassTextInput}
                  value={linkPhone}
                  onChangeText={setLinkPhone}
                  keyboardType="phone-pad"
                  placeholder="Ví dụ: 0901234567"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <Pressable
                style={styles.glassPrimaryActionBtn}
                onPress={handleSearchMatch}
                disabled={isSearchingMatch}
              >
                {isSearchingMatch ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons name="search-outline" size={16} color="#ffffff" />
                    <Text style={styles.glassPrimaryActionText}>
                      Tìm Kiếm Hồ Sơ
                    </Text>
                  </>
                )}
              </Pressable>

              {hasSearchedMatch ? (
                matchedProfile ? (
                  <View style={styles.matchedGlassBox}>
                    <View style={styles.matchedTopRow}>
                      <Text style={styles.matchedBadgeText}>
                        Đã tìm thấy hồ sơ tại bệnh viện
                      </Text>
                      <Text style={styles.matchedCodeText}>
                        Mã BN: {matchedProfile.patientCode}
                      </Text>
                    </View>
                    <Text style={styles.matchedPatientName}>
                      {matchedProfile.fullName}
                    </Text>
                    <Text style={styles.matchedSubMeta}>
                      {matchedProfile.dateOfBirth
                        ? `Ngày sinh: ${new Date(
                          matchedProfile.dateOfBirth
                        ).toLocaleDateString('vi-VN')}  `
                        : ''}
                      {matchedProfile.maskedIdentityNumber
                        ? `• CCCD: ${matchedProfile.maskedIdentityNumber}  `
                        : ''}
                      {matchedProfile.maskedPhoneNumber
                        ? `• SĐT: ${matchedProfile.maskedPhoneNumber}`
                        : ''}
                    </Text>

                    <Pressable
                      style={styles.glassPrimaryActionBtn}
                      onPress={handleConfirmLinkProfile}
                      disabled={isLinkingProfile}
                    >
                      {isLinkingProfile ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={styles.glassPrimaryActionText}>
                          Xác Nhận Liên Kết Hồ Sơ
                        </Text>
                      )}
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.emptyGlassCard}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={24}
                      color="#64748b"
                    />
                    <Text style={styles.emptyGlassTitle}>
                      Không tìm thấy hồ sơ khớp
                    </Text>
                    <Text style={styles.emptyGlassDesc}>
                      Vui lòng kiểm tra lại số CCCD/SĐT hoặc khai báo hồ sơ mới.
                    </Text>
                  </View>
                )
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* =========================================================================
          MODAL 4: ĐỔI MẬT KHẨU (LIGHT GLASS SHEET)
         ========================================================================= */}
      <Modal
        visible={isPasswordModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsPasswordModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.glassModalSheet}>
            <View style={styles.glassSpecularRim} pointerEvents="none" />
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderTitle}>
                Bảo Mật & Đổi Mật Khẩu
              </Text>
              <Pressable
                onPress={() => setIsPasswordModalOpen(false)}
                style={styles.glassCloseSmallCircle}
              >
                <Ionicons name="close" size={18} color="#475569" />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollBody}
            >
              {passSuccessMsg ? (
                <View style={styles.toastGlassCard}>
                  <Ionicons name="checkmark-circle" size={18} color="#059669" />
                  <Text style={styles.toastText}>{passSuccessMsg}</Text>
                </View>
              ) : null}

              {passErrorMsg ? (
                <View style={styles.errorGlassBanner}>
                  <Ionicons name="warning" size={18} color="#dc2626" />
                  <Text style={styles.errorBannerText}>{passErrorMsg}</Text>
                </View>
              ) : null}

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>Mật khẩu hiện tại *</Text>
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

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>Mật khẩu mới *</Text>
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

              <View style={styles.formFieldGroup}>
                <Text style={styles.glassInputLabel}>
                  Xác nhận mật khẩu mới *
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

              <Pressable
                style={styles.glassPrimaryActionBtn}
                onPress={handleChangePassword}
                disabled={isChangingPass}
              >
                {isChangingPass ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.glassPrimaryActionText}>
                    Cập Nhật Mật Khẩu Mới
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* =========================================================================
          MODAL 5: INFO SHEET (LIGHT GLASS)
         ========================================================================= */}
      <Modal
        visible={!!infoModal}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoModal(null)}
      >
        <View style={styles.modalOverlayCenter}>
          <GlassCard style={styles.infoGlassModalCard}>
            <Text style={styles.infoModalTitle}>{infoModal?.title}</Text>
            <Text style={styles.infoModalContent}>{infoModal?.content}</Text>
            <Pressable
              style={styles.glassPrimaryActionBtn}
              onPress={() => setInfoModal(null)}
            >
              <Text style={styles.glassPrimaryActionText}>Đóng</Text>
            </Pressable>
          </GlassCard>
        </View>
      </Modal>
    </View>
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
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    backgroundColor: 'rgba(238, 245, 255, 0.78)',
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
    shadowColor: '#0052cc',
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
    backgroundColor: 'rgba(255, 255, 255, 0.74)',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    paddingVertical: 8,
    overflow: 'hidden',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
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
    backgroundColor: '#0052cc',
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
    backgroundColor: '#0052cc',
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
    color: '#0052cc',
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
    color: '#0052cc',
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
    color: '#0052cc',
  },

  // Clean Light Glass Menu Rows
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    marginHorizontal: 6,
  },
  menuRowPressed: {
    backgroundColor: 'rgba(219, 234, 254, 0.45)',
  },
  menuRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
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
    color: '#0052cc',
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
    color: '#0052cc',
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
    backgroundColor: '#0052cc',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
    shadowColor: '#0052cc',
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
    color: '#0052cc',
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
    color: '#0052cc',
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
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  glassModalSheet: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: '#ffffff',
    maxHeight: '90%',
    paddingBottom: 28,
    overflow: 'hidden',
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
    borderColor: '#0052cc',
  },
  genderGlassText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  genderGlassTextActive: {
    color: '#0052cc',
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
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 14,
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

  // Info Glass Modal
  infoGlassModalCard: {
    width: '100%',
    maxWidth: 360,
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 14,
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
