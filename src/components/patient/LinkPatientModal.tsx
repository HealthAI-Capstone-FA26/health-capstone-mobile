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

    const matchedInitial = matchedPatient?.fullName?.trim()?.charAt(0)?.toUpperCase() || 'B';

    return (
        <Modal
            visible={visible}
            transparent
            statusBarTranslucent
            animationType="fade"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                style={styles.overlay}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                <Pressable style={styles.backdrop} onPress={onClose} />

                <View style={styles.dialogCard}>
                    {/* Compact Header đồng bộ hệ thống */}
                    <View style={styles.header}>
                        <View style={styles.headerLeft}>
                            <View style={styles.headerIconBox}>
                                <Ionicons name="link" size={17} color="#005284" />
                            </View>
                            <View style={styles.headerTitleWrap}>
                                <Text style={styles.headerTitle}>Liên kết hồ sơ y tế</Text>
                                <Text style={styles.headerSubtitle}>
                                    Nhập CCCD và SĐT đã hoàn thành khám tại quầy
                                </Text>
                            </View>
                        </View>
                        <Pressable
                            onPress={onClose}
                            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
                            accessibilityRole="button"
                            accessibilityLabel="Đóng"
                        >
                            <Ionicons name="close" size={18} color="#475569" />
                        </Pressable>
                    </View>

                    <ScrollView
                        style={styles.scrollView}
                        contentContainerStyle={styles.scrollContent}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>
                                Số CCCD / CMND <Text style={styles.required}>*</Text>
                            </Text>
                            <View style={styles.inputWrap}>
                                <Ionicons name="card-outline" size={16} color="#005284" />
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
                                        <Ionicons name="close-circle" size={16} color="#94a3b8" />
                                    </Pressable>
                                ) : null}
                            </View>
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>
                                Số điện thoại <Text style={styles.required}>*</Text>
                            </Text>
                            <View style={styles.inputWrap}>
                                <Ionicons name="call-outline" size={16} color="#005284" />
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
                                        <Ionicons name="close-circle" size={16} color="#94a3b8" />
                                    </Pressable>
                                ) : null}
                            </View>
                        </View>

                        <View style={[styles.fieldGroup, { marginBottom: 4 }]}>
                            <Text style={styles.label}>Số thẻ BHYT (Tuỳ chọn)</Text>
                            <View style={styles.inputWrap}>
                                <Ionicons name="medkit-outline" size={16} color="#005284" />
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
                                        <Ionicons name="close-circle" size={16} color="#94a3b8" />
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

                        {/* Kết quả tìm thấy */}
                        {hasSearched && matchedPatient ? (
                            <View style={styles.resultBox}>
                                <View style={styles.matchBadge}>
                                    <Ionicons name="checkmark-circle" size={14} color="#059669" />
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
                                            <Ionicons name="link" size={16} color="#ffffff" />
                                            <Text style={styles.primaryBtnText}>Xác nhận liên kết</Text>
                                        </>
                                    )}
                                </Pressable>
                            </View>
                        ) : null}

                        {/* Không tìm thấy */}
                        {hasSearched && !matchedPatient && !errorMessage ? (
                            <View style={styles.emptyBox}>
                                <Text style={styles.emptyTitle}>Không tìm thấy hồ sơ tại quầy</Text>
                                <Text style={styles.emptyDesc}>
                                    Chưa có hồ sơ đã hoàn thành khám nào khớp CCCD và SĐT vừa nhập.
                                </Text>
                                <Pressable
                                    onPress={handleCreateInstead}
                                    style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                                    accessibilityRole="button"
                                >
                                    <Ionicons name="person-add-outline" size={15} color="#005284" />
                                    <Text style={styles.secondaryBtnText}>Tạo hồ sơ bệnh nhân mới</Text>
                                </Pressable>
                            </View>
                        ) : null}
                    </ScrollView>

                    {/* Pinned Compact Footer đồng bộ PatientFormModal */}
                    <View style={styles.footerActions}>
                        <Pressable
                            onPress={onClose}
                            disabled={isSearching || isLinking}
                            style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
                            accessibilityRole="button"
                        >
                            <Text style={styles.cancelBtnText}>Huỷ</Text>
                        </Pressable>
                        <Pressable
                            onPress={handleSearch}
                            disabled={isSearching || isLinking}
                            style={({ pressed }) => [
                                styles.submitBtn,
                                (isSearching || isLinking) && styles.disabledBtn,
                                pressed && styles.pressed,
                            ]}
                            accessibilityRole="button"
                        >
                            {isSearching ? (
                                <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                                <>
                                    <Ionicons name="search" size={16} color="#ffffff" />
                                    <Text style={styles.primaryBtnText}>Tìm kiếm hồ sơ</Text>
                                </>
                            )}
                        </Pressable>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
});

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 18,
        paddingVertical: 24,
        backgroundColor: 'rgba(15, 23, 42, 0.48)',
    },
    backdrop: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
    },
    dialogCard: {
        width: '100%',
        maxWidth: 400,
        maxHeight: '84%',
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
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 13,
        backgroundColor: '#ffffff',
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    headerLeft: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingRight: 8,
    },
    headerIconBox: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: '#E6F1FC',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitleWrap: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 15.5,
        fontWeight: '800',
        color: '#0f172a',
    },
    headerSubtitle: {
        fontSize: 11.5,
        color: '#64748b',
        marginTop: 1,
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#f1f5f9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    pressed: {
        opacity: 0.78,
    },
    scrollView: {
        flexGrow: 0,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 14,
        gap: 10,
    },
    fieldGroup: {
        gap: 4,
    },
    label: {
        fontSize: 12,
        fontWeight: '600',
        color: '#475569',
    },
    required: {
        color: '#dc2626',
    },
    inputWrap: {
        height: 40,
        borderRadius: 10,
        backgroundColor: '#F7F9FF',
        borderWidth: 1,
        borderColor: '#dce3ee',
        paddingHorizontal: 11,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
    },
    input: {
        flex: 1,
        fontSize: 13.5,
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
        padding: 10,
        borderRadius: 10,
    },
    errorText: {
        flex: 1,
        fontSize: 12,
        lineHeight: 17,
        color: '#b91c1c',
    },
    resultBox: {
        backgroundColor: '#F7F9FF',
        borderRadius: 14,
        padding: 12,
        borderWidth: 1,
        borderColor: '#a7f3d0',
        marginTop: 2,
    },
    matchBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        alignSelf: 'flex-start',
        backgroundColor: '#ecfdf5',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        marginBottom: 8,
    },
    matchBadgeText: {
        fontSize: 11,
        fontWeight: '700',
        color: '#047857',
    },
    patientRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 8,
    },
    patientAvatar: {
        width: 38,
        height: 38,
        borderRadius: 11,
        backgroundColor: '#E6F1FC',
        alignItems: 'center',
        justifyContent: 'center',
    },
    patientAvatarText: {
        fontSize: 15,
        fontWeight: '800',
        color: '#005284',
    },
    patientInfo: {
        flex: 1,
    },
    patientName: {
        fontSize: 14.5,
        fontWeight: '800',
        color: '#0f172a',
    },
    patientCode: {
        fontSize: 11.5,
        fontWeight: '700',
        color: '#005284',
        marginTop: 1,
    },
    detailInset: {
        backgroundColor: '#ffffff',
        borderRadius: 10,
        paddingHorizontal: 10,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 6,
    },
    detailDivider: {
        height: 1,
        backgroundColor: '#f1f5f9',
    },
    detailLabel: {
        fontSize: 12,
        color: '#64748b',
    },
    detailValue: {
        fontSize: 12.5,
        fontWeight: '700',
        color: '#0f172a',
    },
    confirmLinkBtn: {
        height: 40,
        borderRadius: 10,
        backgroundColor: '#059669',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        marginTop: 10,
    },
    emptyBox: {
        backgroundColor: '#F7F9FF',
        borderRadius: 14,
        padding: 12,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        alignItems: 'center',
        marginTop: 2,
    },
    emptyTitle: {
        fontSize: 13.5,
        fontWeight: '800',
        color: '#0f172a',
        marginBottom: 4,
    },
    emptyDesc: {
        fontSize: 12,
        lineHeight: 17,
        color: '#475569',
        textAlign: 'center',
        marginBottom: 10,
    },
    secondaryBtn: {
        height: 38,
        paddingHorizontal: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#005284',
        backgroundColor: '#ffffff',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    secondaryBtnText: {
        fontSize: 12.5,
        fontWeight: '700',
        color: '#005284',
    },
    footerActions: {
        flexDirection: 'row',
        gap: 10,
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: '#ffffff',
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9',
    },
    cancelBtn: {
        flex: 1,
        height: 42,
        borderRadius: 12,
        backgroundColor: '#f1f5f9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelBtnText: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#475569',
    },
    submitBtn: {
        flex: 1.8,
        height: 42,
        borderRadius: 12,
        backgroundColor: '#005284',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    primaryBtnText: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#ffffff',
    },
    disabledBtn: {
        opacity: 0.6,
    },
});
