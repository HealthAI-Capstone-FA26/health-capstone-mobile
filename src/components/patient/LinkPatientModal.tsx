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
    StatusBar,
    Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
    patientService,
    MatchedPatientSummary,
    PatientResponse,
} from '@/services/patient.service';
import { HospitalGlassCard } from './HospitalGlassCard';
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

        if (!cccd && !bhyt && !phone) {
            setErrorMessage('Vui lòng nhập ít nhất 1 thông tin: CCCD/CMND, Số thẻ BHYT hoặc Số điện thoại.');
            return;
        }

        setIsSearching(true);
        setErrorMessage(null);
        setMatchedPatient(null);
        setHasSearched(false);

        try {
            const res = await patientService.findMatchSuggestion({
                identityNumber: cccd || undefined,
                insuranceNumber: bhyt || undefined,
                phoneNumber: phone || undefined,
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
        setIsLinking(true);
        setErrorMessage(null);

        try {
            const linked = await patientService.linkUser(matchedPatient.patientId);
            onLinked(linked);
            onClose();
            Alert.alert(
                'Liên kết thành công',
                `Hồ sơ ${linked.fullName} (${linked.patientCode}) đã được liên kết với tài khoản của bạn.`
            );
        } catch (err) {
            setErrorMessage(
                extractFriendlyPatientError(err, 'Không thể tìm kiếm hồ sơ lúc này.')
            );
        } finally {
            setIsLinking(false);
        }
    }, [matchedPatient, isLinking, onLinked, onClose]);

    const handleCreateInstead = useCallback(() => {
        onClose();
        onSwitchToCreate({
            identityNumber: identityNumber.trim(),
            insuranceNumber: insuranceNumber.trim(),
            phoneNumber: phoneNumber.trim(),
        });
    }, [onClose, onSwitchToCreate, identityNumber, insuranceNumber, phoneNumber]);

    return (
        <Modal
            visible={visible}
            presentationStyle="pageSheet"
            animationType="slide"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                style={styles.root}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View style={styles.header}>
                    <View style={styles.headerTitleWrap}>
                        <Text style={styles.headerTitle}>Liên kết hồ sơ y tế</Text>
                        <Text style={styles.headerSubtitle}>
                            Tìm hồ sơ khám tại quầy bằng CCCD, BHYT hoặc SĐT
                        </Text>
                    </View>
                    <Pressable
                        onPress={onClose}
                        style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel="Đóng"
                    >
                        <Ionicons name="close" size={22} color="#1e293b" />
                    </Pressable>
                </View>

                <ScrollView
                    contentInsetAdjustmentBehavior="automatic"
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <HospitalGlassCard style={styles.card}>
                        <View style={styles.infoBanner}>
                            <Ionicons name="information-circle-outline" size={18} color="#0052cc" />
                            <Text style={styles.infoBannerText}>
                                Nhập ít nhất 1 thông tin bạn từng đăng ký khi đi khám để hệ thống tìm kiếm và ghép nối hồ sơ.
                            </Text>
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Số CCCD / CMND</Text>
                            <TextInput
                                style={styles.input}
                                value={identityNumber}
                                onChangeText={setIdentityNumber}
                                placeholder="Ví dụ: 079090001234"
                                placeholderTextColor="#94a3b8"
                                keyboardType="number-pad"
                                maxLength={20}
                            />
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Số thẻ BHYT</Text>
                            <TextInput
                                style={styles.input}
                                value={insuranceNumber}
                                onChangeText={setInsuranceNumber}
                                placeholder="Ví dụ: HS4010123456789"
                                placeholderTextColor="#94a3b8"
                                autoCapitalize="characters"
                                maxLength={30}
                            />
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Số điện thoại</Text>
                            <TextInput
                                style={styles.input}
                                value={phoneNumber}
                                onChangeText={setPhoneNumber}
                                placeholder="Ví dụ: 0901234567"
                                placeholderTextColor="#94a3b8"
                                keyboardType="phone-pad"
                                maxLength={20}
                            />
                        </View>

                        {errorMessage ? (
                            <View style={styles.errorBox}>
                                <Ionicons name="alert-circle" size={18} color="#dc2626" />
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
                                    <Ionicons name="search" size={18} color="#ffffff" />
                                    <Text style={styles.primaryBtnText}>Tìm kiếm hồ sơ</Text>
                                </>
                            )}
                        </Pressable>
                    </HospitalGlassCard>

                    {hasSearched && matchedPatient ? (
                        <HospitalGlassCard style={styles.resultCard}>
                            <View style={styles.matchBadge}>
                                <Ionicons name="checkmark-circle" size={18} color="#059669" />
                                <Text style={styles.matchBadgeText}>Tìm thấy hồ sơ phù hợp</Text>
                            </View>

                            <Text style={styles.patientName}>{matchedPatient.fullName}</Text>
                            <Text style={styles.patientCode}>Mã BN: {matchedPatient.patientCode}</Text>

                            <View style={styles.divider} />

                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Ngày sinh</Text>
                                <Text style={styles.detailValue}>
                                    {formatDateForDisplay(matchedPatient.dateOfBirth)}
                                </Text>
                            </View>
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Số CCCD / CMND</Text>
                                <Text style={styles.detailValue}>
                                    {matchedPatient.maskedIdentityNumber || 'Chưa cập nhật'}
                                </Text>
                            </View>
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Số điện thoại</Text>
                                <Text style={styles.detailValue}>
                                    {matchedPatient.maskedPhoneNumber || 'Chưa cập nhật'}
                                </Text>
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
                                        <Ionicons name="link" size={18} color="#ffffff" />
                                        <Text style={styles.primaryBtnText}>Xác nhận liên kết hồ sơ này</Text>
                                    </>
                                )}
                            </Pressable>
                        </HospitalGlassCard>
                    ) : null}

                    {hasSearched && !matchedPatient && !errorMessage ? (
                        <HospitalGlassCard style={styles.emptyCard}>
                            <View style={styles.emptyIconWrap}>
                                <Ionicons name="document-text-outline" size={28} color="#0052cc" />
                            </View>
                            <Text style={styles.emptyTitle}>Không tìm thấy hồ sơ vãng lai</Text>
                            <Text style={styles.emptyDesc}>
                                Chưa có hồ sơ chưa liên kết nào khớp với thông tin bạn vừa nhập. Bạn có thể tự tạo hồ sơ bệnh nhân mới ngay bây giờ.
                            </Text>
                            <Pressable
                                onPress={handleCreateInstead}
                                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                                accessibilityRole="button"
                            >
                                <Ionicons name="person-add-outline" size={18} color="#0052cc" />
                                <Text style={styles.secondaryBtnText}>Tạo hồ sơ bệnh nhân mới</Text>
                            </Pressable>
                        </HospitalGlassCard>
                    ) : null}
                </ScrollView>
            </KeyboardAvoidingView>
        </Modal>
    );
});

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: '#f1f5f9',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 14 : 18,
        paddingBottom: 14,
        backgroundColor: '#ffffff',
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
    },
    headerTitleWrap: {
        flex: 1,
        paddingRight: 12,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#0f172a',
    },
    headerSubtitle: {
        fontSize: 13,
        color: '#64748b',
        marginTop: 2,
    },
    closeBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#f1f5f9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    pressed: {
        opacity: 0.78,
    },
    scrollContent: {
        padding: 16,
        paddingBottom: 40,
        gap: 16,
    },
    card: {
        padding: 16,
    },
    infoBanner: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        backgroundColor: 'rgba(0, 82, 204, 0.08)',
        padding: 12,
        borderRadius: 12,
        marginBottom: 16,
    },
    infoBannerText: {
        flex: 1,
        fontSize: 13,
        lineHeight: 18,
        color: '#1e3a8a',
    },
    fieldGroup: {
        marginBottom: 14,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: '#334155',
        marginBottom: 6,
    },
    input: {
        height: 46,
        borderRadius: 12,
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        paddingHorizontal: 14,
        fontSize: 15,
        color: '#0f172a',
    },
    errorBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fecaca',
        padding: 12,
        borderRadius: 12,
        marginBottom: 14,
    },
    errorText: {
        flex: 1,
        fontSize: 13,
        lineHeight: 18,
        color: '#b91c1c',
    },
    primaryBtn: {
        height: 48,
        borderRadius: 14,
        backgroundColor: '#0052cc',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginTop: 4,
    },
    confirmLinkBtn: {
        height: 48,
        borderRadius: 14,
        backgroundColor: '#059669',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginTop: 16,
    },
    disabledBtn: {
        opacity: 0.6,
    },
    primaryBtnText: {
        fontSize: 15,
        fontWeight: '700',
        color: '#ffffff',
    },
    resultCard: {
        padding: 16,
    },
    matchBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        backgroundColor: '#ecfdf5',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        marginBottom: 10,
    },
    matchBadgeText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#047857',
    },
    patientName: {
        fontSize: 18,
        fontWeight: '700',
        color: '#0f172a',
    },
    patientCode: {
        fontSize: 13,
        fontWeight: '600',
        color: '#0052cc',
        marginTop: 2,
    },
    divider: {
        height: 1,
        backgroundColor: '#e2e8f0',
        marginVertical: 14,
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 6,
    },
    detailLabel: {
        fontSize: 13,
        color: '#64748b',
    },
    detailValue: {
        fontSize: 14,
        fontWeight: '600',
        color: '#0f172a',
    },
    emptyCard: {
        padding: 20,
        alignItems: 'center',
    },
    emptyIconWrap: {
        width: 54,
        height: 54,
        borderRadius: 27,
        backgroundColor: 'rgba(0, 82, 204, 0.1)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#0f172a',
        marginBottom: 6,
    },
    emptyDesc: {
        fontSize: 13,
        lineHeight: 19,
        color: '#475569',
        textAlign: 'center',
        marginBottom: 16,
    },
    secondaryBtn: {
        height: 46,
        paddingHorizontal: 18,
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: '#0052cc',
        backgroundColor: '#ffffff',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    secondaryBtnText: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0052cc',
    },
});
