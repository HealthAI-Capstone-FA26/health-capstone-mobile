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
    PatientResponse,
    PatientGender,
    CreatePatientData,
} from '@/services/patient.service';
import {
    PatientFormValues,
    GENDER_OPTIONS,
    validatePatientForm,
    extractFriendlyPatientError,
} from './patient-utils';

interface PatientFormModalProps {
    visible: boolean;
    mode: 'create' | 'edit';
    patientId?: string;
    initialValues: PatientFormValues;
    onClose: () => void;
    onSaved: (patient: PatientResponse) => void;
}

export const PatientFormModal = React.memo(function PatientFormModal({
    visible,
    mode,
    patientId,
    initialValues,
    onClose,
    onSaved,
}: PatientFormModalProps) {
    const { showSuccessModal } = useAuth();
    const [form, setForm] = useState<PatientFormValues>(initialValues);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
        if (visible) {
            setForm(initialValues);
            setErrorMessage(null);
            setIsSubmitting(false);
        }
    }, [visible, initialValues]);

    const updateField = useCallback(
        <K extends keyof PatientFormValues>(key: K, value: PatientFormValues[K]) => {
            setForm((prev) => ({ ...prev, [key]: value }));
            setErrorMessage(null);
        },
        []
    );

    const handleSubmit = useCallback(async () => {
        if (isSubmitting) return;

        const { error: validationError, payload } = validatePatientForm(form);
        if (validationError || !payload) {
            setErrorMessage(validationError || 'Thông tin hồ sơ chưa hợp lệ.');
            return;
        }

        setIsSubmitting(true);
        setErrorMessage(null);

        try {
            let saved: PatientResponse;
            if (mode === 'edit' && patientId) {
                saved = await patientService.updatePatient(patientId, payload);
            } else {
                saved = await patientService.createPatient(payload);
            }

            onSaved(saved);
            onClose();
            setTimeout(() => {
                showSuccessModal({
                    title: mode === 'edit' ? 'Cập nhật thành công' : 'Tạo hồ sơ thành công',
                    message:
                        mode === 'edit'
                            ? 'Thông tin hồ sơ bệnh nhân đã được cập nhật.'
                            : `Hồ sơ bệnh nhân ${saved.fullName} (${saved.patientCode}) đã sẵn sàng.`,
                    buttonLabel: 'Hoàn tất',
                });
            }, 220);
        } catch (err) {
            setErrorMessage(
                extractFriendlyPatientError(err, 'Không thể lưu hồ sơ bệnh nhân lúc này.')
            );
        } finally {
            setIsSubmitting(false);
        }
    }, [isSubmitting, form, mode, patientId, onSaved, onClose, showSuccessModal]);

    const isEdit = mode === 'edit';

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
                    {/* Compact Header */}
                    <View style={styles.header}>
                        <View style={styles.headerLeft}>
                            <View style={styles.headerIconBox}>
                                <Ionicons
                                    name={isEdit ? 'create-outline' : 'person-add-outline'}
                                    size={17}
                                    color="#005284"
                                />
                            </View>
                            <View style={styles.headerTitleWrap}>
                                <Text style={styles.headerTitle}>
                                    {isEdit ? 'Cập nhật hồ sơ bệnh nhân' : 'Tạo hồ sơ bệnh nhân mới'}
                                </Text>
                                <Text style={styles.headerSubtitle}>
                                    {isEdit
                                        ? 'Chỉnh sửa thông tin hành chính'
                                        : 'Các trường (*) là bắt buộc'}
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

                    {/* Compact Scrollable Form */}
                    <ScrollView
                        style={styles.scrollView}
                        contentContainerStyle={styles.scrollContent}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        <Text style={styles.sectionTitle}>THÔNG TIN BẮT BUỘC</Text>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>
                                Họ và tên <Text style={styles.required}>*</Text>
                            </Text>
                            <TextInput
                                style={styles.input}
                                value={form.fullName}
                                onChangeText={(v) => updateField('fullName', v)}
                                placeholder="Ví dụ: Nguyễn Văn A"
                                placeholderTextColor="#94a3b8"
                                maxLength={255}
                            />
                        </View>

                        <View style={styles.row2Col}>
                            <View style={styles.colHalf}>
                                <Text style={styles.label}>
                                    Ngày sinh <Text style={styles.required}>*</Text>
                                </Text>
                                <TextInput
                                    style={styles.input}
                                    value={form.dateOfBirth}
                                    onChangeText={(v) => updateField('dateOfBirth', v)}
                                    placeholder="DD-MM-YYYY"
                                    placeholderTextColor="#94a3b8"
                                    maxLength={10}
                                    keyboardType="numbers-and-punctuation"
                                />
                            </View>
                            <View style={styles.colHalf}>
                                <Text style={styles.label}>
                                    Số điện thoại <Text style={styles.required}>*</Text>
                                </Text>
                                <TextInput
                                    style={styles.input}
                                    value={form.phoneNumber}
                                    onChangeText={(v) => updateField('phoneNumber', v)}
                                    placeholder="0901234567"
                                    placeholderTextColor="#94a3b8"
                                    keyboardType="phone-pad"
                                    maxLength={20}
                                />
                            </View>
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>
                                Giới tính <Text style={styles.required}>*</Text>
                            </Text>
                            <View style={styles.genderRow}>
                                {GENDER_OPTIONS.map((option) => {
                                    const active = form.gender === option.value;
                                    return (
                                        <Pressable
                                            key={option.value}
                                            onPress={() =>
                                                updateField('gender', option.value as PatientGender)
                                            }
                                            style={({ pressed }) => [
                                                styles.genderChip,
                                                active && styles.genderChipActive,
                                                pressed && styles.pressed,
                                            ]}
                                            accessibilityRole="button"
                                        >
                                            <Text
                                                style={[
                                                    styles.genderChipText,
                                                    active && styles.genderChipTextActive,
                                                ]}
                                            >
                                                {option.label}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>
                                Số CCCD / CMND <Text style={styles.required}>*</Text>
                            </Text>
                            <TextInput
                                style={styles.input}
                                value={form.identityNumber}
                                onChangeText={(v) => updateField('identityNumber', v)}
                                placeholder="Ví dụ: 079090001234"
                                placeholderTextColor="#94a3b8"
                                keyboardType="number-pad"
                                maxLength={20}
                            />
                        </View>

                        <View style={styles.sectionDivider} />
                        <Text style={styles.sectionTitle}>THÔNG TIN BỔ SUNG (TUỲ CHỌN)</Text>

                        <View style={styles.row2Col}>
                            <View style={styles.colHalf}>
                                <Text style={styles.label}>Số thẻ BHYT</Text>
                                <TextInput
                                    style={styles.input}
                                    value={form.insuranceNumber}
                                    onChangeText={(v) => updateField('insuranceNumber', v)}
                                    placeholder="HS4010..."
                                    placeholderTextColor="#94a3b8"
                                    autoCapitalize="characters"
                                    maxLength={30}
                                />
                            </View>
                            <View style={styles.colHalf}>
                                <Text style={styles.label}>Dân tộc</Text>
                                <TextInput
                                    style={styles.input}
                                    value={form.ethnicity}
                                    onChangeText={(v) => updateField('ethnicity', v)}
                                    placeholder="Kinh"
                                    placeholderTextColor="#94a3b8"
                                    maxLength={50}
                                />
                            </View>
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Email</Text>
                            <TextInput
                                style={styles.input}
                                value={form.email}
                                onChangeText={(v) => updateField('email', v)}
                                placeholder="benhnhan@gmail.com"
                                placeholderTextColor="#94a3b8"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                maxLength={255}
                            />
                        </View>

                        <View style={[styles.fieldGroup, { marginBottom: 4 }]}>
                            <Text style={styles.label}>Địa chỉ thường trú</Text>
                            <TextInput
                                style={[styles.input, styles.multilineInput]}
                                value={form.address}
                                onChangeText={(v) => updateField('address', v)}
                                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
                                placeholderTextColor="#94a3b8"
                                multiline
                                numberOfLines={2}
                                textAlignVertical="top"
                            />
                        </View>

                        {errorMessage ? (
                            <View style={styles.errorBox}>
                                <Ionicons name="alert-circle" size={16} color="#dc2626" />
                                <Text style={styles.errorText}>{errorMessage}</Text>
                            </View>
                        ) : null}
                    </ScrollView>

                    {/* Pinned Compact Footer */}
                    <View style={styles.footerActions}>
                        <Pressable
                            onPress={onClose}
                            disabled={isSubmitting}
                            style={({ pressed }) => [
                                styles.cancelBtn,
                                pressed && styles.pressed,
                            ]}
                            accessibilityRole="button"
                        >
                            <Text style={styles.cancelBtnText}>Huỷ</Text>
                        </Pressable>

                        <Pressable
                            onPress={handleSubmit}
                            disabled={isSubmitting}
                            style={({ pressed }) => [
                                styles.submitBtn,
                                isSubmitting && styles.disabledBtn,
                                pressed && styles.pressed,
                            ]}
                            accessibilityRole="button"
                        >
                            {isSubmitting ? (
                                <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                                <>
                                    <Ionicons
                                        name={isEdit ? 'save-outline' : 'checkmark-circle-outline'}
                                        size={16}
                                        color="#ffffff"
                                    />
                                    <Text style={styles.submitBtnText}>
                                        {isEdit ? 'Lưu thay đổi' : 'Tạo hồ sơ'}
                                    </Text>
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
    },
    sectionTitle: {
        fontSize: 11,
        fontWeight: '800',
        color: '#005284',
        letterSpacing: 0.6,
        marginBottom: 10,
    },
    sectionDivider: {
        height: 1,
        backgroundColor: '#f1f5f9',
        marginVertical: 10,
    },
    fieldGroup: {
        marginBottom: 10,
    },
    row2Col: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 10,
    },
    colHalf: {
        flex: 1,
    },
    label: {
        fontSize: 12,
        fontWeight: '600',
        color: '#475569',
        marginBottom: 4,
    },
    required: {
        color: '#dc2626',
    },
    input: {
        height: 40,
        borderRadius: 10,
        backgroundColor: '#F7F9FF',
        borderWidth: 1,
        borderColor: '#dce3ee',
        paddingHorizontal: 11,
        fontSize: 13.5,
        color: '#0f172a',
    },
    multilineInput: {
        height: 62,
        paddingTop: 9,
        paddingBottom: 9,
    },
    genderRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    genderChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#dce3ee',
        backgroundColor: '#F7F9FF',
    },
    genderChipActive: {
        backgroundColor: '#005284',
        borderColor: '#005284',
    },
    genderChipText: {
        fontSize: 12.5,
        fontWeight: '600',
        color: '#334155',
    },
    genderChipTextActive: {
        color: '#ffffff',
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
        marginTop: 8,
    },
    errorText: {
        flex: 1,
        fontSize: 12,
        lineHeight: 17,
        color: '#b91c1c',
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
    submitBtnText: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#ffffff',
    },
    disabledBtn: {
        opacity: 0.6,
    },
});
