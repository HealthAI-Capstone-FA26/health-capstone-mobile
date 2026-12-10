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
    PatientResponse,
    PatientGender,
    CreatePatientData,
} from '@/services/patient.service';
import { HospitalGlassCard } from './HospitalGlassCard';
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
            Alert.alert(
                mode === 'edit' ? 'Cập nhật thành công' : 'Tạo hồ sơ thành công',
                mode === 'edit'
                    ? 'Thông tin hồ sơ bệnh nhân đã được cập nhật.'
                    : `Hồ sơ bệnh nhân ${saved.fullName} (${saved.patientCode}) đã sẵn sàng.`
            );
        } catch (err) {
            setErrorMessage(
                extractFriendlyPatientError(err, 'Không thể lưu hồ sơ bệnh nhân lúc này.')
            );
        } finally {
            setIsSubmitting(false);
        }
    }, [isSubmitting, form, mode, patientId, onSaved, onClose]);

    const isEdit = mode === 'edit';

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
                        <Text style={styles.headerTitle}>
                            {isEdit ? 'Cập nhật hồ sơ bệnh nhân' : 'Tạo hồ sơ bệnh nhân mới'}
                        </Text>
                        <Text style={styles.headerSubtitle}>
                            {isEdit
                                ? 'Chỉnh sửa thông tin hành chính của hồ sơ'
                                : 'Các trường có dấu (*) là bắt buộc theo quy định'}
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
                        <Text style={styles.sectionTitle}>Thông tin bắt buộc</Text>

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

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>
                                Ngày sinh (YYYY-MM-DD) <Text style={styles.required}>*</Text>
                            </Text>
                            <TextInput
                                style={styles.input}
                                value={form.dateOfBirth}
                                onChangeText={(v) => updateField('dateOfBirth', v)}
                                placeholder="Ví dụ: 1995-08-20"
                                placeholderTextColor="#94a3b8"
                                maxLength={10}
                                keyboardType="numbers-and-punctuation"
                            />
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

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>
                                Số điện thoại <Text style={styles.required}>*</Text>
                            </Text>
                            <TextInput
                                style={styles.input}
                                value={form.phoneNumber}
                                onChangeText={(v) => updateField('phoneNumber', v)}
                                placeholder="Ví dụ: 0901234567"
                                placeholderTextColor="#94a3b8"
                                keyboardType="phone-pad"
                                maxLength={20}
                            />
                        </View>
                    </HospitalGlassCard>

                    <HospitalGlassCard style={styles.card}>
                        <Text style={styles.sectionTitle}>Thông tin bổ sung (Tuỳ chọn)</Text>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Số thẻ BHYT</Text>
                            <TextInput
                                style={styles.input}
                                value={form.insuranceNumber}
                                onChangeText={(v) => updateField('insuranceNumber', v)}
                                placeholder="Ví dụ: HS4010123456789"
                                placeholderTextColor="#94a3b8"
                                autoCapitalize="characters"
                                maxLength={30}
                            />
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Email</Text>
                            <TextInput
                                style={styles.input}
                                value={form.email}
                                onChangeText={(v) => updateField('email', v)}
                                placeholder="Ví dụ: benhnhan@gmail.com"
                                placeholderTextColor="#94a3b8"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                maxLength={255}
                            />
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Dân tộc</Text>
                            <TextInput
                                style={styles.input}
                                value={form.ethnicity}
                                onChangeText={(v) => updateField('ethnicity', v)}
                                placeholder="Ví dụ: Kinh"
                                placeholderTextColor="#94a3b8"
                                maxLength={50}
                            />
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Địa chỉ thường trú</Text>
                            <TextInput
                                style={[styles.input, styles.multilineInput]}
                                value={form.address}
                                onChangeText={(v) => updateField('address', v)}
                                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
                                placeholderTextColor="#94a3b8"
                                multiline
                                numberOfLines={3}
                                textAlignVertical="top"
                            />
                        </View>
                    </HospitalGlassCard>

                    {errorMessage ? (
                        <View style={styles.errorBox}>
                            <Ionicons name="alert-circle" size={18} color="#dc2626" />
                            <Text style={styles.errorText}>{errorMessage}</Text>
                        </View>
                    ) : null}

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
                                        size={18}
                                        color="#ffffff"
                                    />
                                    <Text style={styles.submitBtnText}>
                                        {isEdit ? 'Lưu thay đổi' : 'Tạo hồ sơ'}
                                    </Text>
                                </>
                            )}
                        </Pressable>
                    </View>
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
    sectionTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: '#0052cc',
        marginBottom: 14,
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
    required: {
        color: '#dc2626',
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
    multilineInput: {
        height: 88,
        paddingTop: 12,
        paddingBottom: 12,
    },
    genderRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    genderChip: {
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#cbd5e1',
        backgroundColor: '#ffffff',
    },
    genderChipActive: {
        backgroundColor: '#0052cc',
        borderColor: '#0052cc',
    },
    genderChipText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#334155',
    },
    genderChipTextActive: {
        color: '#ffffff',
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
    },
    errorText: {
        flex: 1,
        fontSize: 13,
        lineHeight: 18,
        color: '#b91c1c',
    },
    footerActions: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 4,
    },
    cancelBtn: {
        flex: 1,
        height: 48,
        borderRadius: 14,
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelBtnText: {
        fontSize: 15,
        fontWeight: '600',
        color: '#475569',
    },
    submitBtn: {
        flex: 2,
        height: 48,
        borderRadius: 14,
        backgroundColor: '#0052cc',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    submitBtnText: {
        fontSize: 15,
        fontWeight: '700',
        color: '#ffffff',
    },
    disabledBtn: {
        opacity: 0.6,
    },
});
