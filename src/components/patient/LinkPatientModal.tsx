import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    ScrollView,
    TextInput,
    Pressable,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';
import {
    patientService,
    MatchedPatientSummary,
    PatientResponse,
} from '@/services/patient.service';
import {
    extractFriendlyPatientError,
    formatDateForDisplay,
} from './patient-utils';

interface LinkPatientModalProps {
    visible: boolean;
    defaultPhoneNumber?: string;
    onClose: () => void;
    onLinked: (patient: PatientResponse) => void;
    onSwitchToCreate: (prefill: {
        identityNumber: string;
        insuranceNumber: string;
        phoneNumber: string;
    }) => void;
}

export const LinkPatientModal = React.memo(function LinkPatientModal({
    visible,
    defaultPhoneNumber = '',
    onClose,
    onLinked,
    onSwitchToCreate,
}: LinkPatientModalProps) {
    const insets = useSafeAreaInsets();
    const { showSuccessModal } = useAuth();

    const [identityNumber, setIdentityNumber] = useState('');
    const [insuranceNumber, setInsuranceNumber] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');

    const [isSearching, setIsSearching] = useState(false);
    const [isLinking, setIsLinking] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [matchedPatient, setMatchedPatient] = useState<MatchedPatientSummary | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
        if (visible) {
            setIdentityNumber('');
            setInsuranceNumber('');
            setPhoneNumber(defaultPhoneNumber);
            setHasSearched(false);
            setMatchedPatient(null);
            setErrorMessage(null);
            setIsSearching(false);
            setIsLinking(false);
        }
    }, [visible, defaultPhoneNumber]);

    const handleSearch = useCallback(async () => {
        const cccd = identityNumber.trim();
        const bhyt = insuranceNumber.trim();
        const phone = phoneNumber.trim();

        if (!cccd || !phone) {
            setErrorMessage('Vui lòng nhập đầy đủ cả Số CCCD/CMND và Số điện thoại để xác thực đúng hồ sơ.');
            return;
        }

        setIsSearching(true);
        setErrorMessage(null);
        setMatchedPatient(null);
        setHasSearched(false);

        try {
            const res = await patientService.findMatchSuggestion({
                identityNumber: cccd,
                insuranceNumber: bhyt || undefined,
                phoneNumber: phone,
            });
            setHasSearched(true);
            if (res.matched && res.patient) {
                setMatchedPatient(res.patient);
            } else {
                setMatchedPatient(null);
            }
        } catch (err) {
            setErrorMessage(
                extractFriendlyPatientError(err, 'Không thể tìm kiếm hồ sơ lúc này.')
            );
        } finally {
            setIsSearching(false);
        }
    }, [identityNumber, insuranceNumber, phoneNumber]);

    const handleConfirmLink = useCallback(async () => {
        if (!matchedPatient || isLinking) return;
        const cccd = identityNumber.trim();
        const phone = phoneNumber.trim();
        if (!cccd || !phone) {
            setErrorMessage('Vui lòng nhập đầy đủ cả Số CCCD/CMND và Số điện thoại để liên kết hồ sơ.');
            return;
        }
        setIsLinking(true);
        setErrorMessage(null);

        try {
            const linked = await patientService.linkUser(matchedPatient.patientId, {
                identityNumber: cccd,
                phoneNumber: phone,
            });
            onLinked(linked);
            onClose();
            setTimeout(() => {
                showSuccessModal({
                    title: 'Liên kết thành công',
                    message: `Hồ sơ ${linked.fullName} (${linked.patientCode}) đã được liên kết với tài khoản của bạn.`,
                    buttonLabel: 'Hoàn tất',
                });
            }, 220);
        } catch (err) {
            setErrorMessage(
                extractFriendlyPatientError(err, 'Không thể liên kết hồ sơ lúc này.')
            );
        } finally {
            setIsLinking(false);
        }
    }, [matchedPatient, isLinking, identityNumber, phoneNumber, onLinked, onClose, showSuccessModal]);

    const handleCreateInstead = useCallback(() => {
        onClose();
        onSwitchToCreate({
            identityNumber: identityNumber.trim(),
            insuranceNumber: insuranceNumber.trim(),
            phoneNumber: phoneNumber.trim(),
        });
    }, [onClose, onSwitchToCreate, identityNumber, insuranceNumber, phoneNumber]);

    const headerTopPadding =
        Platform.OS === 'ios' ? Math.max(insets.top, 14) : 12;

    const matchedInitial = matchedPatient?.fullName?.trim()?.charAt(0)?.toUpperCase() || 'B';

    return (
        <Modal
            visible={visible}
            presentationStyle="fullScreen"
            animationType="slide"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                style={styles.root}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                {/* Thanh tiêu đề tách biệt hoàn toàn, không bị đè nền phía sau */}
                <View style={[styles.header, { paddingTop: headerTopPadding }]}>
                    <Pressable
                        onPress={onClose}
                        style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel="Quay lại"
                    >
                        <Ionicons name="arrow-back" size={20} color="#1d4ed8" />
                    </Pressable>
                    <Text style={styles.headerTitle}>Liên Kết Hồ Sơ Y Tế</Text>
                    <View style={styles.headerSpacer} />
                </View>

                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={[
                        styles.scrollContent,
                        { paddingBottom: Math.max(insets.bottom, 24) + 120 },
                    ]}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {/* Card tra cứu bo vuông tròn gọn gàng */}
                    <View style={styles.card}>
                        <View style={styles.cardHeaderRow}>
                            <View style={styles.cardIconBox}>
                                <Ionicons name="link" size={18} color="#1d4ed8" />
                            </View>
                            <View style={styles.cardHeaderText}>
                                <Text style={styles.cardTitle}>Tra cứu hồ sơ khám cũ</Text>
                                <Text style={styles.cardSubtitle}>
                                    Nhập Số CCCD/CMND và Số điện thoại đã hoàn thành khám tại quầy
                                </Text>
                            </View>
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Số CCCD / CMND *</Text>
                            <View style={styles.inputWrap}>
                                <Ionicons name="card-outline" size={17} color="#1d4ed8" />
                                <TextInput
                                    style={styles.input}
                                    value={identityNumber}
                                    onChangeText={setIdentityNumber}
                                    placeholder="Ví dụ: 079090001234"
                                    placeholderTextColor="#94a3b8"
                                    keyboardType="number-pad"
                                    maxLength={20}
                                />
                                {identityNumber ? (
                                    <Pressable
                                        onPress={() => setIdentityNumber('')}
                                        hitSlop={8}
                                        accessibilityLabel="Xóa CCCD"
                                    >
                                        <Ionicons name="close-circle" size={17} color="#94a3b8" />
                                    </Pressable>
                                ) : null}
                            </View>
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Số thẻ BHYT</Text>
                            <View style={styles.inputWrap}>
                                <Ionicons name="medkit-outline" size={17} color="#1d4ed8" />
                                <TextInput
                                    style={styles.input}
                                    value={insuranceNumber}
                                    onChangeText={setInsuranceNumber}
                                    placeholder="Ví dụ: HS4010123456789"
                                    placeholderTextColor="#94a3b8"
                                    autoCapitalize="characters"
                                    maxLength={30}
                                />
                                {insuranceNumber ? (
                                    <Pressable
                                        onPress={() => setInsuranceNumber('')}
                                        hitSlop={8}
                                        accessibilityLabel="Xóa số thẻ BHYT"
                                    >
                                        <Ionicons name="close-circle" size={17} color="#94a3b8" />
                                    </Pressable>
                                ) : null}
                            </View>
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Số điện thoại *</Text>
                            <View style={styles.inputWrap}>
                                <Ionicons name="call-outline" size={17} color="#1d4ed8" />
                                <TextInput
                                    style={styles.input}
                                    value={phoneNumber}
                                    onChangeText={setPhoneNumber}
                                    placeholder="Ví dụ: 0901234567"
                                    placeholderTextColor="#94a3b8"
                                    keyboardType="phone-pad"
                                    maxLength={20}
                                />
                                {phoneNumber ? (
                                    <Pressable
                                        onPress={() => setPhoneNumber('')}
                                        hitSlop={8}
                                        accessibilityLabel="Xóa số điện thoại"
                                    >
                                        <Ionicons name="close-circle" size={17} color="#94a3b8" />
                                    </Pressable>
                                ) : null}
                            </View>
                        </View>

                        {errorMessage ? (
                            <View style={styles.errorBox}>
                                <Ionicons name="alert-circle" size={16} color="#dc2626" />
                                <Text style={styles.errorText}>{errorMessage}</Text>
                            </View>
                        ) : null}

                        <Pressable
                            onPress={handleSearch}
                            disabled={isSearching || isLinking}
                            style={({ pressed }) => [
                                styles.primaryBtn,
                                (isSearching || isLinking) && styles.disabledBtn,
                                pressed && styles.pressed,
                            ]}
                            accessibilityRole="button"
                        >
                            {isSearching ? (
                                <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                                <>
                                    <Ionicons name="search" size={17} color="#ffffff" />
                                    <Text style={styles.primaryBtnText}>Tìm kiếm hồ sơ</Text>
                                </>
                            )}
                        </Pressable>
                    </View>

                    {/* Kết quả tìm thấy */}
                    {hasSearched && matchedPatient ? (
                        <View style={styles.resultCard}>
                            <View style={styles.matchBadge}>
                                <Ionicons name="checkmark-circle" size={15} color="#059669" />
                                <Text style={styles.matchBadgeText}>Tìm thấy hồ sơ phù hợp</Text>
                            </View>

                            <View style={styles.patientRow}>
                                <View style={styles.patientAvatar}>
                                    <Text style={styles.patientAvatarText}>{matchedInitial}</Text>
                                </View>
                                <View style={styles.patientInfo}>
                                    <Text style={styles.patientName}>{matchedPatient.fullName}</Text>
                                    <Text style={styles.patientCode}>Mã BN: {matchedPatient.patientCode}</Text>
                                </View>
                            </View>

                            <View style={styles.detailInset}>
                                <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>Ngày sinh</Text>
                                    <Text style={styles.detailValue}>
                                        {formatDateForDisplay(matchedPatient.dateOfBirth)}
                                    </Text>
                                </View>
                                <View style={styles.detailDivider} />
                                <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>CCCD / CMND</Text>
                                    <Text style={styles.detailValue}>
                                        {matchedPatient.maskedIdentityNumber || 'Chưa cập nhật'}
                                    </Text>
                                </View>
                                <View style={styles.detailDivider} />
                                <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>Số điện thoại</Text>
                                    <Text style={styles.detailValue}>
                                        {matchedPatient.maskedPhoneNumber || 'Chưa cập nhật'}
                                    </Text>
                                </View>
                            </View>

                            <Pressable
                                onPress={handleConfirmLink}
                                disabled={isLinking}
                                style={({ pressed }) => [
                                    styles.confirmLinkBtn,
                                    isLinking && styles.disabledBtn,
                                    pressed && styles.pressed,
                                ]}
                                accessibilityRole="button"
                            >
                                {isLinking ? (
                                    <ActivityIndicator size="small" color="#ffffff" />
                                ) : (
                                    <>
                                        <Ionicons name="link" size={17} color="#ffffff" />
                                        <Text style={styles.primaryBtnText}>Xác nhận liên kết hồ sơ này</Text>
                                    </>
                                )}
                            </Pressable>
                        </View>
                    ) : null}

                    {/* Không tìm thấy */}
                    {hasSearched && !matchedPatient && !errorMessage ? (
                        <View style={styles.emptyCard}>
                            <View style={styles.emptyIconBox}>
                                <Ionicons name="document-text-outline" size={24} color="#1d4ed8" />
                            </View>
                            <Text style={styles.emptyTitle}>Không tìm thấy hồ sơ tại quầy</Text>
                            <Text style={styles.emptyDesc}>
                                Chưa có hồ sơ chưa liên kết nào khớp thông tin vừa nhập. Bạn có thể tạo hồ sơ bệnh nhân mới ngay bây giờ.
                            </Text>
                            <Pressable
                                onPress={handleCreateInstead}
                                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                                accessibilityRole="button"
                            >
                                <Ionicons name="person-add-outline" size={16} color="#1d4ed8" />
                                <Text style={styles.secondaryBtnText}>Tạo hồ sơ bệnh nhân mới</Text>
                            </Pressable>
                        </View>
                    ) : null}
                </ScrollView>
            </KeyboardAvoidingView>
        </Modal>
    );
});

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: '#f8fafc',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingBottom: 12,
        backgroundColor: '#ffffff',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(15, 23, 42, 0.08)',
    },
    backBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: '#eff6ff',
        borderWidth: 1,
        borderColor: '#bfdbfe',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: 17,
        fontWeight: '800',
        color: '#0f172a',
    },
    headerSpacer: {
        width: 38,
    },
    pressed: {
        opacity: 0.78,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        padding: 14,
        gap: 12,
    },
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 18,
        padding: 14,
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.12)',
        gap: 10,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(15, 23, 42, 0.07)',
    },
    cardIconBox: {
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: '#eff6ff',
        borderWidth: 1,
        borderColor: '#bfdbfe',
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardHeaderText: {
        flex: 1,
    },
    cardTitle: {
        fontSize: 15.5,
        fontWeight: '800',
        color: '#0f172a',
    },
    cardSubtitle: {
        fontSize: 12.5,
        color: '#64748b',
        marginTop: 2,
    },
    fieldGroup: {
        gap: 6,
    },
    label: {
        fontSize: 13,
        fontWeight: '700',
        color: '#334155',
    },
    inputWrap: {
        height: 44,
        borderRadius: 12,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.14)',
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    input: {
        flex: 1,
        fontSize: 14.5,
        color: '#0f172a',
        paddingVertical: 0,
    },
    errorBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 7,
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fecaca',
        padding: 11,
        borderRadius: 12,
    },
    errorText: {
        flex: 1,
        fontSize: 12.5,
        lineHeight: 18,
        color: '#b91c1c',
    },
    primaryBtn: {
        height: 46,
        borderRadius: 12,
        backgroundColor: '#1d4ed8',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        marginTop: 4,
    },
    confirmLinkBtn: {
        height: 46,
        borderRadius: 12,
        backgroundColor: '#059669',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        marginTop: 12,
    },
    disabledBtn: {
        opacity: 0.55,
    },
    primaryBtnText: {
        fontSize: 14.5,
        fontWeight: '700',
        color: '#ffffff',
    },
    resultCard: {
        backgroundColor: '#ffffff',
        borderRadius: 20,
        padding: 16,
        borderWidth: 1,
        borderColor: 'rgba(5, 150, 105, 0.32)',
    },
    matchBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        alignSelf: 'flex-start',
        backgroundColor: '#ecfdf5',
        borderWidth: 1,
        borderColor: '#a7f3d0',
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 8,
        marginBottom: 12,
    },
    matchBadgeText: {
        fontSize: 11.5,
        fontWeight: '700',
        color: '#047857',
    },
    patientRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 12,
    },
    patientAvatar: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: '#eff6ff',
        borderWidth: 1,
        borderColor: '#bfdbfe',
        alignItems: 'center',
        justifyContent: 'center',
    },
    patientAvatarText: {
        fontSize: 17,
        fontWeight: '800',
        color: '#1d4ed8',
    },
    patientInfo: {
        flex: 1,
    },
    patientName: {
        fontSize: 16,
        fontWeight: '800',
        color: '#0f172a',
    },
    patientCode: {
        fontSize: 12.5,
        fontWeight: '700',
        color: '#1d4ed8',
        marginTop: 2,
    },
    detailInset: {
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.08)',
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 8,
    },
    detailDivider: {
        height: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.06)',
    },
    detailLabel: {
        fontSize: 12.5,
        color: '#64748b',
    },
    detailValue: {
        fontSize: 13,
        fontWeight: '700',
        color: '#0f172a',
    },
    emptyCard: {
        backgroundColor: '#ffffff',
        borderRadius: 20,
        padding: 18,
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.12)',
        alignItems: 'center',
    },
    emptyIconBox: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: '#eff6ff',
        borderWidth: 1,
        borderColor: '#bfdbfe',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    emptyTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: '#0f172a',
        marginBottom: 4,
    },
    emptyDesc: {
        fontSize: 13,
        lineHeight: 19,
        color: '#475569',
        textAlign: 'center',
        marginBottom: 14,
    },
    secondaryBtn: {
        height: 44,
        paddingHorizontal: 18,
        borderRadius: 12,
        borderWidth: 1.2,
        borderColor: '#1d4ed8',
        backgroundColor: '#ffffff',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    secondaryBtnText: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#1d4ed8',
    },
});
