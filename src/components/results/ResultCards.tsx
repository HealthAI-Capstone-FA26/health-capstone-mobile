import React, { memo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { HospitalGlassCard } from '@/components/patient/HospitalGlassCard';
import type {
    DiagnosticResultRow,
    PrescriptionRecord,
} from '@/services/results.service';
import {
    classifyDiagnosticRow,
    formatDateTimeVi,
    getPrescriptionStatusMeta,
    openMedicalDocument,
} from './results-utils';

export const DiagnosticResultCard = memo(function DiagnosticResultCard({
    row,
}: {
    row: DiagnosticResultRow;
}) {
    const { result } = row;
    const rowType = classifyDiagnosticRow(row);
    const badgeMeta: { bg: string; color: string; icon: AppIconName; label: string } =
        rowType === 'ecg'
            ? { bg: '#ffe4e6', color: '#be123c', icon: 'pulse', label: 'ĐIỆN TÂM ĐỒ (ECG)' }
            : rowType === 'xray'
              ? { bg: '#e0f2fe', color: '#0369a1', icon: 'scan', label: 'CHỤP X-QUANG (X-RAY)' }
              : rowType === 'echo'
                ? { bg: '#f3e8ff', color: '#7e22ce', icon: 'heartbeat', label: 'SIÊU ÂM TIM (ECHO)' }
                : { bg: '#ffedd5', color: '#c2410c', icon: 'flask', label: 'XÉT NGHIỆM CẬN LÂM SÀNG' };
    const badgeBg = badgeMeta.bg;
    const badgeColor = badgeMeta.color;
    const iconName = badgeMeta.icon;
    const badgeLabel = badgeMeta.label;

    const reviewerName =
        result.reviewedByUser?.profile?.fullName ||
        result.enteredByUser?.profile?.fullName ||
        null;

    const firstPdfOrImage = result.attachments?.find(
        (a) => a.accessUrl || a.fileUrl
    );

    return (
        <HospitalGlassCard style={styles.card}>
            <View style={styles.cardTopRow}>
                <View style={[styles.typeBadge, { backgroundColor: badgeBg }]}>
                    <AppIcon name={iconName} size={14} color={badgeColor} weight="duotone" />
                    <Text style={[styles.typeBadgeText, { color: badgeColor }]}>
                        {badgeLabel}
                    </Text>
                </View>
                <Text style={styles.dateText}>
                    {formatDateTimeVi(result.resultedAt || result.createdAt)}
                </Text>
            </View>

            <Text style={styles.cardTitle}>{row.serviceName}</Text>
            {reviewerName ? (
                <Text style={styles.subAuthor}>Thực hiện / Duyệt: {reviewerName}</Text>
            ) : null}

            {/* Parametric values table */}
            {result.values && result.values.length > 0 ? (
                <View style={styles.labTable}>
                    {result.values.map((val, idx) => {
                        const paramName =
                            val.parameter?.parameterName ||
                            val.parameter?.parameterCode ||
                            `Chỉ số ${idx + 1}`;
                        const unit = val.unit || val.parameter?.unit || '';
                        const numericVal = val.valueNumeric ?? val.numericValue;
                        const textVal = val.valueText ?? val.textValue;
                        const valueText =
                            numericVal !== null && numericVal !== undefined && String(numericVal) !== ''
                                ? `${numericVal}${unit ? ` ${unit}` : ''}`
                                : val.valueBoolean !== null && val.valueBoolean !== undefined
                                  ? val.valueBoolean
                                      ? 'Dương tính / Có'
                                      : 'Âm tính / Không'
                                  : textVal || '—';
                        const refText =
                            val.referenceRange ||
                            (val.parameter?.referenceMin !== null &&
                            val.parameter?.referenceMin !== undefined &&
                            val.parameter?.referenceMax !== null &&
                            val.parameter?.referenceMax !== undefined
                                ? `${val.parameter.referenceMin} - ${val.parameter.referenceMax}`
                                : null);

                        return (
                            <View
                                key={val.resultValueId || `${paramName}-${idx}`}
                                style={[
                                    styles.labRow,
                                    idx === result.values.length - 1 ? styles.labRowLast : null,
                                ]}
                            >
                                <View style={styles.labLeft}>
                                    <Text style={styles.labName}>{paramName}</Text>
                                    {refText ? (
                                        <Text style={styles.labRef}>Tham chiếu: {refText}</Text>
                                    ) : null}
                                </View>
                                <View style={styles.labRight}>
                                    <Text
                                        style={[
                                            styles.labValue,
                                            val.isAbnormal ? styles.labValueAbnormal : null,
                                        ]}
                                    >
                                        {valueText}
                                    </Text>
                                    {val.isAbnormal ? (
                                        <View style={styles.abnormalPill}>
                                            <Text style={styles.abnormalPillText}>
                                                {val.abnormalFlag || val.alerts?.[0]?.flag || 'Bất thường'}
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                            </View>
                        );
                    })}
                </View>
            ) : null}

            {/* Findings / Conclusion */}
            {result.findings || result.overallConclusion ? (
                <View style={styles.conclusionBox}>
                    <View style={styles.conclusionHeader}>
                        <AppIcon name="fileText" size={15} color="#005284" weight="duotone" />
                        <Text style={styles.conclusionTitle}>Mô tả & Kết luận</Text>
                    </View>
                    {result.findings ? (
                        <Text style={styles.conclusionText}>{result.findings}</Text>
                    ) : null}
                    {result.overallConclusion ? (
                        <Text style={styles.conclusionHighlight}>
                            Kết luận: {result.overallConclusion}
                        </Text>
                    ) : null}
                </View>
            ) : null}

            {firstPdfOrImage ? (
                <Pressable
                    onPress={() =>
                        openMedicalDocument(
                            firstPdfOrImage.accessUrl || firstPdfOrImage.fileUrl,
                            row.serviceName
                        )
                    }
                    style={({ pressed }) => [styles.docBtn, pressed ? styles.pressed : null]}
                    accessibilityRole="button"
                >
                    <AppIcon name="paperclip" size={16} color="#005284" weight="bold" />
                    <Text style={styles.docBtnText}>Mở Tệp Kết Quả Đính Kèm</Text>
                </Pressable>
            ) : null}
        </HospitalGlassCard>
    );
});

export const PrescriptionResultCard = memo(function PrescriptionResultCard({
    prescription,
}: {
    prescription: PrescriptionRecord;
}) {
    const statusMeta = getPrescriptionStatusMeta(prescription.status);
    const doctorName = prescription.doctor
        ? `${prescription.doctor.title ? `${prescription.doctor.title} ` : ''}${prescription.doctor.fullName}`
        : null;

    return (
        <HospitalGlassCard style={styles.card}>
            <View style={styles.cardTopRow}>
                <View style={[styles.typeBadge, { backgroundColor: '#dcfce7' }]}>
                    <AppIcon name="pill" size={14} color="#15803d" weight="duotone" />
                    <Text style={[styles.typeBadgeText, { color: '#15803d' }]}>
                        ĐƠN THUỐC ĐIỆN TỬ
                    </Text>
                </View>
                <View style={[styles.statusMiniBadge, { backgroundColor: statusMeta.bg }]}>
                    <Text style={[styles.statusMiniText, { color: statusMeta.color }]}>
                        {statusMeta.label}
                    </Text>
                </View>
            </View>

            <View style={styles.rxHeaderRow}>
                <Text style={styles.cardTitle}>Đơn thuốc {prescription.prescriptionCode}</Text>
                <Text style={styles.dateText}>
                    {formatDateTimeVi(prescription.signedAt || prescription.createdAt)}
                </Text>
            </View>

            {doctorName ? (
                <Text style={styles.subAuthor}>Bác sĩ kê đơn: {doctorName}</Text>
            ) : null}

            {prescription.diagnosis ? (
                <Text style={styles.rxDiagnosis}>
                    Chẩn đoán: {prescription.diagnosis.diagnosisName} (
                    {prescription.diagnosis.icd10Code})
                </Text>
            ) : null}

            <View style={styles.drugList}>
                {prescription.items.map((item, idx) => (
                    <View
                        key={item.prescriptionItemId || idx}
                        style={[
                            styles.drugRow,
                            idx === prescription.items.length - 1 ? styles.labRowLast : null,
                        ]}
                    >
                        <View style={styles.drugTop}>
                            <Text style={styles.drugName}>
                                {idx + 1}. {item.drug.drugName}
                                {item.drug.strength ? ` (${item.drug.strength})` : ''}
                            </Text>
                            <Text style={styles.drugQty}>
                                SL: {item.quantity} {item.drug.unit || ''}
                            </Text>
                        </View>
                        <Text style={styles.drugGuide}>
                            Liều dùng: {item.dosage} • {item.frequency}
                            {item.durationDays ? ` • ${item.durationDays} ngày` : ''}
                        </Text>
                        {item.instruction ? (
                            <Text style={styles.drugNote}>Lưu ý: {item.instruction}</Text>
                        ) : null}
                    </View>
                ))}
            </View>

            {prescription.pdfFileUrl ? (
                <Pressable
                    onPress={() =>
                        openMedicalDocument(
                            prescription.pdfFileUrl,
                            `Đơn thuốc ${prescription.prescriptionCode}`
                        )
                    }
                    style={({ pressed }) => [
                        styles.pdfPrimaryBtn,
                        pressed ? styles.pressed : null,
                    ]}
                    accessibilityRole="button"
                >
                    <AppIcon name="fileText" size={16} color="#ffffff" weight="bold" />
                    <Text style={styles.pdfPrimaryBtnText}>
                        Tải Đơn Thuốc PDF (Đã Ký Số)
                    </Text>
                </Pressable>
            ) : null}
        </HospitalGlassCard>
    );
});

const styles = StyleSheet.create({
    card: {
        padding: 16,
        marginBottom: 14,
    },
    cardTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
        marginBottom: 10,
    },
    typeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    typeBadgeText: {
        fontSize: 11,
        fontWeight: '700',
    },
    dateText: {
        fontSize: 11,
        color: '#64748b',
        fontWeight: '500',
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#0f172a',
        marginBottom: 4,
    },
    subAuthor: {
        fontSize: 13,
        color: '#475569',
        marginBottom: 10,
    },
    labTable: {
        marginTop: 6,
        borderRadius: 12,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.14)',
        paddingHorizontal: 12,
    },
    labRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(15, 23, 42, 0.1)',
        gap: 10,
    },
    labRowLast: {
        borderBottomWidth: 0,
    },
    labLeft: {
        flex: 1,
    },
    labName: {
        fontSize: 13,
        fontWeight: '600',
        color: '#1e293b',
    },
    labRef: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 2,
    },
    labRight: {
        alignItems: 'flex-end',
    },
    labValue: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0f172a',
    },
    labValueAbnormal: {
        color: '#dc2626',
    },
    abnormalPill: {
        marginTop: 3,
        backgroundColor: '#fee2e2',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    abnormalPillText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#b91c1c',
    },
    conclusionBox: {
        marginTop: 10,
        padding: 12,
        borderRadius: 12,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.14)',
        gap: 4,
    },
    conclusionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    conclusionTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: '#005284',
    },
    conclusionHighlight: {
        fontSize: 13,
        fontWeight: '700',
        color: '#0f172a',
        lineHeight: 19,
    },
    conclusionText: {
        fontSize: 13,
        color: '#334155',
        lineHeight: 19,
    },
    ecgSpecRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: 8,
    },
    specChip: {
        backgroundColor: '#f1f5f9',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    specText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#475569',
    },
    anomalyList: {
        marginTop: 10,
        gap: 6,
    },
    anomalyHeading: {
        fontSize: 12,
        fontWeight: '700',
        color: '#b91c1c',
    },
    anomalyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    sevPill: {
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6,
    },
    sevPillText: {
        fontSize: 11,
        fontWeight: '700',
    },
    anomalyText: {
        flex: 1,
        fontSize: 12,
        color: '#334155',
    },
    statusMiniBadge: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
    },
    statusMiniText: {
        fontSize: 11,
        fontWeight: '700',
    },
    rxHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        gap: 8,
    },
    rxDiagnosis: {
        fontSize: 13,
        fontWeight: '600',
        color: '#065f46',
        marginBottom: 8,
    },
    drugList: {
        marginTop: 6,
        borderRadius: 12,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.14)',
        paddingHorizontal: 12,
    },
    drugRow: {
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(15, 23, 42, 0.1)',
        gap: 3,
    },
    drugTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 8,
    },
    drugName: {
        flex: 1,
        fontSize: 14,
        fontWeight: '700',
        color: '#0f172a',
    },
    drugQty: {
        fontSize: 13,
        fontWeight: '700',
        color: '#005284',
    },
    drugGuide: {
        fontSize: 12,
        color: '#334155',
    },
    drugNote: {
        fontSize: 12,
        color: '#b45309',
        fontStyle: 'italic',
    },
    docBtn: {
        marginTop: 12,
        height: 42,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: '#005284',
        backgroundColor: '#ffffff',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    docBtnText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#005284',
    },
    pdfPrimaryBtn: {
        marginTop: 12,
        height: 44,
        borderRadius: 12,
        backgroundColor: '#005284',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    pdfPrimaryBtnText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#ffffff',
    },
    pressed: {
        opacity: 0.78,
    },
});
