import React, { memo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HospitalGlassCard } from '@/components/patient/HospitalGlassCard';
import type {
    EncounterSummary,
    EncounterTimelineResponse,
    DiagnosisTimelineData,
    TreatmentConsultationData,
} from '@/services/results.service';
import { formatShortDateVi, getEncounterStatusMeta } from './results-utils';

interface EncounterSelectorBarProps {
    encounters: EncounterSummary[];
    selectedEncounterId: string | null;
    onSelectEncounter: (encounterId: string) => void;
    timeline: EncounterTimelineResponse | null;
    diagnoses: DiagnosisTimelineData[];
    treatment: TreatmentConsultationData | null;
}

export const EncounterSelectorBar = memo(function EncounterSelectorBar({
    encounters,
    selectedEncounterId,
    onSelectEncounter,
    timeline,
    diagnoses,
    treatment,
}: EncounterSelectorBarProps) {
    if (encounters.length === 0) return null;

    const selectedEncounter =
        encounters.find((e) => e.encounterId === selectedEncounterId) || encounters[0];
    const statusMeta = getEncounterStatusMeta(selectedEncounter?.status);

    const finalDiagnosis =
        diagnoses.find((d) => d.diagnosisType === 'final') || diagnoses[diagnoses.length - 1];
    const doctor = timeline?.encounter?.doctor || selectedEncounter?.doctor;
    const progress = timeline?.diagnosticProgress;

    return (
        <View style={styles.container}>
            <View style={styles.sectionHeader}>
                <Text style={styles.sectionLabel}>LỊCH SỬ LƯỢT KHÁM ({encounters.length})</Text>
                <Text style={styles.sectionHint}>Chọn lượt khám để xem chi tiết</Text>
            </View>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
            >
                {encounters.map((enc) => {
                    const active = enc.encounterId === selectedEncounter?.encounterId;
                    const encMeta = getEncounterStatusMeta(enc.status);
                    return (
                        <Pressable
                            key={enc.encounterId}
                            onPress={() => onSelectEncounter(enc.encounterId)}
                            style={({ pressed }) => [
                                styles.encounterChip,
                                active ? styles.encounterChipActive : null,
                                pressed ? styles.pressed : null,
                            ]}
                            accessibilityRole="button"
                        >
                            <View style={styles.chipTopRow}>
                                <Text
                                    style={[
                                        styles.chipCode,
                                        active ? styles.chipCodeActive : null,
                                    ]}
                                >
                                    {enc.encounterCode}
                                </Text>
                                <View
                                    style={[
                                        styles.chipDot,
                                        { backgroundColor: active ? '#93c5fd' : encMeta.color },
                                    ]}
                                />
                            </View>
                            <Text
                                style={[
                                    styles.chipDate,
                                    active ? styles.chipDateActive : null,
                                ]}
                            >
                                {formatShortDateVi(enc.arrivedAt)}
                            </Text>
                        </Pressable>
                    );
                })}
            </ScrollView>

            {/* Selected Encounter Summary Card */}
            <HospitalGlassCard style={styles.summaryCard}>
                <View style={styles.summaryTopRow}>
                    <View style={styles.summaryTitleWrap}>
                        <Text style={styles.encounterTitle}>
                            Lượt khám {selectedEncounter.encounterCode}
                        </Text>
                        <Text style={styles.encounterSub}>
                            Ngày khám: {formatShortDateVi(selectedEncounter.arrivedAt)}
                        </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: statusMeta.color }]}>
                            {statusMeta.label}
                        </Text>
                    </View>
                </View>

                <View style={styles.metaGrid}>
                    <View style={styles.metaRow}>
                        <Ionicons name="medkit-outline" size={15} color="#0052cc" />
                        <Text style={styles.metaLabel}>Bác sĩ:</Text>
                        <Text style={styles.metaValue} numberOfLines={1}>
                            {doctor
                                ? `${doctor.title ? `${doctor.title} ` : ''}${doctor.fullName}`
                                : 'Đang phân công'}
                        </Text>
                    </View>

                    {selectedEncounter.chiefComplaint?.reasonForVisit ? (
                        <View style={styles.metaRow}>
                            <Ionicons name="chatbubble-ellipses-outline" size={15} color="#0052cc" />
                            <Text style={styles.metaLabel}>Lý do:</Text>
                            <Text style={styles.metaValue} numberOfLines={2}>
                                {selectedEncounter.chiefComplaint.reasonForVisit}
                            </Text>
                        </View>
                    ) : null}

                    {finalDiagnosis ? (
                        <View style={styles.metaRow}>
                            <Ionicons name="clipboard-outline" size={15} color="#059669" />
                            <Text style={styles.metaLabel}>Chẩn đoán:</Text>
                            <Text style={styles.metaValueBold} numberOfLines={2}>
                                {finalDiagnosis.diagnosisName} ({finalDiagnosis.icd10Code})
                            </Text>
                        </View>
                    ) : null}

                    {progress && progress.total > 0 ? (
                        <View style={styles.metaRow}>
                            <Ionicons name="flask-outline" size={15} color="#7c3aed" />
                            <Text style={styles.metaLabel}>Cận lâm sàng:</Text>
                            <Text style={styles.metaValue}>
                                Hoàn thành {progress.completed}/{progress.total} chỉ định
                            </Text>
                        </View>
                    ) : null}
                </View>

                {treatment?.treatmentPlan || treatment?.lifestyleAdvice ? (
                    <View style={styles.adviceBox}>
                        <View style={styles.adviceHeader}>
                            <Ionicons name="heart-outline" size={15} color="#0052cc" />
                            <Text style={styles.adviceTitle}>Tư vấn & Hướng dẫn điều trị</Text>
                        </View>
                        {treatment.treatmentPlan ? (
                            <Text style={styles.adviceText}>
                                • Phác đồ: {treatment.treatmentPlan}
                            </Text>
                        ) : null}
                        {treatment.lifestyleAdvice ? (
                            <Text style={styles.adviceText}>
                                • Sinh hoạt: {treatment.lifestyleAdvice}
                            </Text>
                        ) : null}
                        {treatment.warningSigns ? (
                            <Text style={styles.adviceWarning}>
                                • Dấu hiệu cần tái khám ngay: {treatment.warningSigns}
                            </Text>
                        ) : null}
                    </View>
                ) : null}
            </HospitalGlassCard>
        </View>
    );
});

const styles = StyleSheet.create({
    container: {
        marginBottom: 14,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    sectionLabel: {
        fontSize: 12,
        fontWeight: '700',
        color: '#475569',
        letterSpacing: 0.5,
    },
    sectionHint: {
        fontSize: 11,
        color: '#022d42ff',
    },
    chipsScroll: {
        paddingHorizontal: 16,
        gap: 10,
        paddingBottom: 12,
    },
    encounterChip: {
        minWidth: 118,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.82)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.9)',
    },
    encounterChipActive: {
        backgroundColor: '#0052cc',
        borderColor: '#0052cc',
    },
    pressed: {
        opacity: 0.78,
    },
    chipTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 6,
    },
    chipCode: {
        fontSize: 13,
        fontWeight: '700',
        color: '#0f172a',
    },
    chipCodeActive: {
        color: '#ffffff',
    },
    chipDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    chipDate: {
        fontSize: 12,
        color: '#64748b',
        marginTop: 3,
    },
    chipDateActive: {
        color: '#dbeafe',
    },
    summaryCard: {
        marginHorizontal: 16,
        padding: 16,
    },
    summaryTopRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
        marginBottom: 12,
    },
    summaryTitleWrap: {
        flex: 1,
    },
    encounterTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#0f172a',
    },
    encounterSub: {
        fontSize: 12,
        color: '#64748b',
        marginTop: 2,
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
    },
    statusBadgeText: {
        fontSize: 12,
        fontWeight: '700',
    },
    metaGrid: {
        gap: 8,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 6,
    },
    metaLabel: {
        fontSize: 13,
        color: '#64748b',
        fontWeight: '600',
    },
    metaValue: {
        flex: 1,
        fontSize: 13,
        color: '#1e293b',
    },
    metaValueBold: {
        flex: 1,
        fontSize: 13,
        fontWeight: '700',
        color: '#065f46',
    },
    adviceBox: {
        marginTop: 12,
        padding: 12,
        borderRadius: 12,
        backgroundColor: 'rgba(0, 82, 204, 0.06)',
        borderWidth: 1,
        borderColor: 'rgba(0, 82, 204, 0.14)',
        gap: 4,
    },
    adviceHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 2,
    },
    adviceTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: '#0052cc',
    },
    adviceText: {
        fontSize: 13,
        lineHeight: 18,
        color: '#1e293b',
    },
    adviceWarning: {
        fontSize: 13,
        lineHeight: 18,
        color: '#b91c1c',
        fontWeight: '600',
    },
});
