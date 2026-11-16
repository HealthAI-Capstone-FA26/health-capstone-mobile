import React, { memo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HospitalGlassCard } from '@/components/patient/HospitalGlassCard';
import type {
    DiagnosticResultRow,
    EcgAiAnalysisData,
    EcgRecordingData,
    PrescriptionRecord,
} from '@/services/results.service';
import {
    formatDateTimeVi,
    getPrescriptionStatusMeta,
    getSeverityMeta,
    openMedicalDocument,
} from './results-utils';

export const DiagnosticResultCard = memo(function DiagnosticResultCard({
    row,
    category,
}: {
    row: DiagnosticResultRow;
    category: 'ecg' | 'lab' | 'echo';
}) {
    const { result } = row;
    const isEcg = category === 'ecg';
    const isEcho = category === 'echo';

    const badgeBg = isEcg ? '#ffe4e6' : isEcho ? '#f3e8ff' : '#ffedd5';
    const badgeColor = isEcg ? '#be123c' : isEcho ? '#6d28d9' : '#c2410c';
    const iconName: keyof typeof Ionicons.glyphMap = isEcg
        ? 'pulse'
        : isEcho
          ? 'analytics'
          : 'flask';
    const badgeLabel = isEcg
        ? 'ĐIỆN TÂM ĐỒ ECG'
        : isEcho
          ? 'SIÊU ÂM & CHẨN ĐOÁN HÌNH ẢNH'
          : 'XÉT NGHIỆM CẬN LÂM SÀNG';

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
                    <Ionicons name={iconName} size={13} color={badgeColor} />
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
                        const valueText =
                            val.numericValue !== null && val.numericValue !== undefined
                                ? `${val.numericValue}${unit ? ` ${unit}` : ''}`
                                : val.textValue || '—';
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
                                                {val.abnormalFlag || 'Bất thường'}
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
                        <Ionicons name="document-text-outline" size={15} color="#0052cc" />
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
                    <Ionicons name="document-attach-outline" size={16} color="#0052cc" />
                    <Text style={styles.docBtnText}>Mở Tệp Kết Quả Đính Kèm</Text>
                </Pressable>
            ) : null}
        </HospitalGlassCard>
    );
});

export const EcgAiCard = memo(function EcgAiCard({
    recording,
    analysis,
}: {
    recording?: EcgRecordingData | null;
    analysis: EcgAiAnalysisData;
}) {
    const events = analysis.events || [];

    return (
        <HospitalGlassCard style={styles.card}>
            <View style={styles.cardTopRow}>
                <View style={[styles.typeBadge, { backgroundColor: '#ffe4e6' }]}>
                    <Ionicons name="pulse" size={13} color="#be123c" />
                    <Text style={[styles.typeBadgeText, { color: '#be123c' }]}>
                        PHÂN TÍCH ECG AI
                    </Text>
                </View>
                <Text style={styles.dateText}>
                    {formatDateTimeVi(analysis.completedAt || recording?.startedAt)}
                </Text>
            </View>

            <Text style={styles.cardTitle}>
                Bản ghi Điện tâm đồ {recording?.numLeads ? `${recording.numLeads} chuyển đạo` : ''}
            </Text>

            {recording ? (
                <View style={styles.ecgSpecRow}>
                    {recording.recordingType ? (
                        <View style={styles.specChip}>
                            <Text style={styles.specText}>{recording.recordingType}</Text>
                        </View>
                    ) : null}
                    {recording.sampleRateHz ? (
                        <View style={styles.specChip}>
                            <Text style={styles.specText}>{recording.sampleRateHz} Hz</Text>
                        </View>
                    ) : null}
                    {analysis.modelVersion?.modelName ? (
                        <View style={styles.specChip}>
                            <Text style={styles.specText}>
                                {analysis.modelVersion.modelName} {analysis.modelVersion.version || ''}
                            </Text>
                        </View>
                    ) : null}
                </View>
            ) : null}

            <View style={styles.conclusionBox}>
                <View style={styles.conclusionHeader}>
                    <Ionicons name="sparkles" size={15} color="#0052cc" />
                    <Text style={styles.conclusionTitle}>Kết quả phân tích tự động</Text>
                </View>
                <Text style={styles.conclusionHighlight}>
                    {analysis.overallResult || 'Đã hoàn tất phân tích'}
                </Text>
                {analysis.summaryText ? (
                    <Text style={styles.conclusionText}>{analysis.summaryText}</Text>
                ) : null}
            </View>

            {events.length > 0 ? (
                <View style={styles.anomalyList}>
                    <Text style={styles.anomalyHeading}>
                        Phát hiện {events.length} đoạn bất thường:
                    </Text>
                    {events.slice(0, 5).map((ev, idx) => {
                        const sev = getSeverityMeta(ev.severity);
                        return (
                            <View key={ev.eventId || idx} style={styles.anomalyRow}>
                                <View style={[styles.sevPill, { backgroundColor: sev.bg }]}>
                                    <Text style={[styles.sevPillText, { color: sev.color }]}>
                                        {sev.label}
                                    </Text>
                                </View>
                                <Text style={styles.anomalyText} numberOfLines={2}>
                                    {ev.eventType || 'Bất thường nhịp'}
                                    {ev.description ? ` — ${ev.description}` : ''}
                                </Text>
                            </View>
                        );
                    })}
                </View>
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
                    <Ionicons name="medkit" size={13} color="#15803d" />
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

            <Pressable
                onPress={() =>
                    openMedicalDocument(
                        prescription.pdfFileUrl,
                        `Đơn thuốc ${prescription.prescriptionCode}`
                    )
                }
                style={({ pressed }) => [
                    prescription.pdfFileUrl ? styles.pdfPrimaryBtn : styles.docBtn,
                    pressed ? styles.pressed : null,
                ]}
                accessibilityRole="button"
            >
                <Ionicons
                    name="document-text-outline"
                    size={16}
                    color={prescription.pdfFileUrl ? '#ffffff' : '#0052cc'}
                />
                <Text
                    style={
                        prescription.pdfFileUrl ? styles.pdfPrimaryBtnText : styles.docBtnText
                    }
                >
                    {prescription.pdfFileUrl
                        ? 'Tải Đơn Thuốc PDF (Đã Ký Số)'
                        : 'Kiểm Tra File PDF Đơn Thuốc'}
                </Text>
            </Pressable>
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
        marginTop: 4,
        borderRadius: 12,
        backgroundColor: 'rgba(248, 250, 252, 0.9)',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        paddingHorizontal: 12,
    },
    labRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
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
        backgroundColor: 'rgba(0, 82, 204, 0.06)',
        borderWidth: 1,
        borderColor: 'rgba(0, 82, 204, 0.14)',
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
        color: '#0052cc',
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
        marginTop: 4,
        borderRadius: 12,
        backgroundColor: 'rgba(248, 250, 252, 0.9)',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        paddingHorizontal: 12,
    },
    drugRow: {
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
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
        color: '#0052cc',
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
        borderColor: '#0052cc',
        backgroundColor: '#ffffff',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    docBtnText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#0052cc',
    },
    pdfPrimaryBtn: {
        marginTop: 12,
        height: 44,
        borderRadius: 12,
        backgroundColor: '#0052cc',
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
