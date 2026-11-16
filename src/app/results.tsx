import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Pressable,
    ActivityIndicator,
    RefreshControl,
    Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { AppBackground } from '@/components/app-background';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { patientService, type PatientResponse } from '@/services/patient.service';
import {
    resultsService,
    type EncounterSummary,
    type EncounterTimelineResponse,
    type DiagnosticResultRow,
    type EcgAiAnalysisData,
    type EcgRecordingData,
    type DiagnosisTimelineData,
    type TreatmentConsultationData,
    type PrescriptionRecord,
} from '@/services/results.service';
import { HospitalGlassCard } from '@/components/patient/HospitalGlassCard';
import { EncounterSelectorBar } from '@/components/results/EncounterSelectorBar';
import {
    DiagnosticResultCard,
    EcgAiCard,
    PrescriptionResultCard,
} from '@/components/results/ResultCards';
import {
    type ResultCategory,
    classifyDiagnosticRow,
} from '@/components/results/results-utils';

export default function ResultsScreen() {
    const router = useRouter();
    const { user, isAuthenticated } = useAuth();

    const [activeCategory, setActiveCategory] = useState<ResultCategory>('all');
    const [patient, setPatient] = useState<PatientResponse | null>(null);
    const [encounters, setEncounters] = useState<EncounterSummary[]>([]);
    const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
    const [timeline, setTimeline] = useState<EncounterTimelineResponse | null>(null);
    const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
    const [rxPermissionDenied, setRxPermissionDenied] = useState(false);

    const [isInitialLoading, setIsInitialLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isLoadingDetail, setIsLoadingDetail] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);

    const loadEncounterDetail = useCallback(
        async (encounterId: string) => {
            setIsLoadingDetail(true);
            try {
                const [tl, rxRes] = await Promise.all([
                    resultsService.getEncounterTimeline(encounterId),
                    resultsService.getPrescriptions({ encounterId }),
                ]);
                setTimeline(tl);
                setPrescriptions(rxRes.items);
                setRxPermissionDenied(rxRes.permissionDenied);
            } catch (err: any) {
                setErrorMessage(
                    err?.message || 'Không thể tải chi tiết kết quả cho lượt khám này.'
                );
            } finally {
                setIsLoadingDetail(false);
            }
        },
        []
    );

    const loadAllData = useCallback(
        async (silent = false) => {
            if (!isAuthenticated) return;
            if (!silent) {
                setIsInitialLoading(true);
            } else {
                setIsRefreshing(true);
            }
            setErrorMessage(null);

            try {
                const myPatients = await patientService.getMyPatients();
                const currentPatient =
                    Array.isArray(myPatients) && myPatients.length > 0 ? myPatients[0] : null;
                setPatient(currentPatient);

                if (!currentPatient) {
                    setEncounters([]);
                    setSelectedEncounterId(null);
                    setTimeline(null);
                    setPrescriptions([]);
                    return;
                }

                const encList = await resultsService.getEncountersByPatient(
                    currentPatient.patientId
                );
                const sorted = Array.isArray(encList) ? encList : [];
                setEncounters(sorted);

                if (sorted.length > 0) {
                    const targetId =
                        selectedEncounterId &&
                        sorted.some((e) => e.encounterId === selectedEncounterId)
                            ? selectedEncounterId
                            : sorted[0].encounterId;
                    setSelectedEncounterId(targetId);
                    await loadEncounterDetail(targetId);
                } else {
                    setSelectedEncounterId(null);
                    setTimeline(null);
                    setPrescriptions([]);
                }
            } catch (err: any) {
                setErrorMessage(
                    err?.message || 'Không thể tải dữ liệu hồ sơ khám bệnh.'
                );
            } finally {
                setIsInitialLoading(false);
                setIsRefreshing(false);
            }
        },
        [isAuthenticated, selectedEncounterId, loadEncounterDetail]
    );

    useEffect(() => {
        if (isAuthenticated) {
            loadAllData(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated]);

    const handleSelectEncounter = useCallback(
        (encounterId: string) => {
            if (encounterId === selectedEncounterId) return;
            setSelectedEncounterId(encounterId);
            loadEncounterDetail(encounterId);
        },
        [selectedEncounterId, loadEncounterDetail]
    );

    const parsedTimeline = useMemo(() => {
        const events = timeline?.timeline || [];
        const diagnosticRows: Array<{
            row: DiagnosticResultRow;
            category: 'ecg' | 'lab' | 'echo';
        }> = [];
        const ecgRecordings: EcgRecordingData[] = [];
        const ecgAnalyses: EcgAiAnalysisData[] = [];
        const diagnoses: DiagnosisTimelineData[] = [];
        let treatment: TreatmentConsultationData | null = null;

        for (const ev of events) {
            if (ev.type === 'diagnostic_result' && ev.data) {
                const row = ev.data as DiagnosticResultRow;
                diagnosticRows.push({
                    row,
                    category: classifyDiagnosticRow(row),
                });
            } else if (ev.type === 'ecg_recording' && ev.data) {
                ecgRecordings.push(ev.data as EcgRecordingData);
            } else if (ev.type === 'ecg_ai_analysis' && ev.data) {
                ecgAnalyses.push(ev.data as EcgAiAnalysisData);
            } else if (ev.type === 'diagnosis' && ev.data) {
                diagnoses.push(ev.data as DiagnosisTimelineData);
            } else if (ev.type === 'treatment_consultation' && ev.data) {
                treatment = ev.data as TreatmentConsultationData;
            }
        }

        const ecgRows = diagnosticRows.filter((d) => d.category === 'ecg');
        const labRows = diagnosticRows.filter((d) => d.category === 'lab');
        const echoRows = diagnosticRows.filter((d) => d.category === 'echo');

        return {
            ecgRows,
            labRows,
            echoRows,
            ecgRecordings,
            ecgAnalyses,
            diagnoses,
            treatment,
        };
    }, [timeline]);

    const counts = useMemo(() => {
        const ecgCount =
            parsedTimeline.ecgRows.length + parsedTimeline.ecgAnalyses.length;
        const labCount = parsedTimeline.labRows.length;
        const echoCount = parsedTimeline.echoRows.length;
        const rxCount = prescriptions.length;
        return {
            all: ecgCount + labCount + echoCount + rxCount,
            ecg: ecgCount,
            lab: labCount,
            echo: echoCount,
            prescription: rxCount,
        };
    }, [parsedTimeline, prescriptions.length]);

    if (!isAuthenticated) {
        return <AuthScreen onSuccess={() => {}} />;
    }

    const showEcg = activeCategory === 'all' || activeCategory === 'ecg';
    const showLab = activeCategory === 'all' || activeCategory === 'lab';
    const showEcho = activeCategory === 'all' || activeCategory === 'echo';
    const showRx = activeCategory === 'all' || activeCategory === 'prescription';

    const hasAnyVisibleResult =
        (showEcg && counts.ecg > 0) ||
        (showLab && counts.lab > 0) ||
        (showEcho && counts.echo > 0) ||
        (showRx && counts.prescription > 0);

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            <AppBackground />

            {/* Top Header */}
            <View style={styles.headerBar}>
                <View style={styles.headerTitleWrap}>
                    <Text style={styles.headerSub}>HỒ SƠ Y TẾ ĐIỆN TỬ • 4AM CLINIC</Text>
                    <Text style={styles.headerTitle}>Kết Quả Khám & Đơn Thuốc</Text>
                </View>
                <Pressable
                    style={({ pressed }) => [
                        styles.headerActionBtn,
                        pressed ? styles.pressed : null,
                    ]}
                    onPress={() => setIsPatientModalOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Thông tin bệnh nhân"
                >
                    <Ionicons name="person-circle-outline" size={24} color="#0052cc" />
                </Pressable>
            </View>

            {/* Category Pills */}
            <View style={styles.categoryWrap}>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.categoryScroll}
                >
                    <Pressable
                        style={({ pressed }) => [
                            styles.categoryPill,
                            activeCategory === 'all' ? styles.categoryPillActive : null,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => setActiveCategory('all')}
                        accessibilityRole="button"
                    >
                        <Text
                            style={[
                                styles.categoryText,
                                activeCategory === 'all' ? styles.categoryTextActive : null,
                            ]}
                        >
                            Tất Cả ({counts.all})
                        </Text>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.categoryPill,
                            activeCategory === 'ecg' ? styles.categoryPillActive : null,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => setActiveCategory('ecg')}
                        accessibilityRole="button"
                    >
                        <Ionicons
                            name="pulse"
                            size={14}
                            color={activeCategory === 'ecg' ? '#ffffff' : '#e11d48'}
                        />
                        <Text
                            style={[
                                styles.categoryText,
                                activeCategory === 'ecg' ? styles.categoryTextActive : null,
                            ]}
                        >
                            Điện Tâm Đồ ECG ({counts.ecg})
                        </Text>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.categoryPill,
                            activeCategory === 'lab' ? styles.categoryPillActive : null,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => setActiveCategory('lab')}
                        accessibilityRole="button"
                    >
                        <Ionicons
                            name="flask"
                            size={14}
                            color={activeCategory === 'lab' ? '#ffffff' : '#ea580c'}
                        />
                        <Text
                            style={[
                                styles.categoryText,
                                activeCategory === 'lab' ? styles.categoryTextActive : null,
                            ]}
                        >
                            Xét Nghiệm ({counts.lab})
                        </Text>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.categoryPill,
                            activeCategory === 'echo' ? styles.categoryPillActive : null,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => setActiveCategory('echo')}
                        accessibilityRole="button"
                    >
                        <Ionicons
                            name="analytics"
                            size={14}
                            color={activeCategory === 'echo' ? '#ffffff' : '#7c3aed'}
                        />
                        <Text
                            style={[
                                styles.categoryText,
                                activeCategory === 'echo' ? styles.categoryTextActive : null,
                            ]}
                        >
                            Siêu Âm & CĐHA ({counts.echo})
                        </Text>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.categoryPill,
                            activeCategory === 'prescription' ? styles.categoryPillActive : null,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => setActiveCategory('prescription')}
                        accessibilityRole="button"
                    >
                        <Ionicons
                            name="medkit"
                            size={14}
                            color={activeCategory === 'prescription' ? '#ffffff' : '#16a34a'}
                        />
                        <Text
                            style={[
                                styles.categoryText,
                                activeCategory === 'prescription'
                                    ? styles.categoryTextActive
                                    : null,
                            ]}
                        >
                            Đơn Thuốc ({counts.prescription})
                        </Text>
                    </Pressable>
                </ScrollView>
            </View>

            <ScrollView
                contentInsetAdjustmentBehavior="automatic"
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingBottom: BottomTabInset + Spacing.four + 20 },
                ]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={() => loadAllData(true)}
                        tintColor="#0052cc"
                    />
                }
            >
                {isInitialLoading ? (
                    <HospitalGlassCard style={styles.stateCard}>
                        <ActivityIndicator size="large" color="#0052cc" />
                        <Text style={styles.stateTitle}>Đang đồng bộ hồ sơ y tế...</Text>
                        <Text style={styles.stateDesc}>
                            Hệ thống đang tải lịch sử lượt khám, kết quả cận lâm sàng và đơn thuốc của bạn.
                        </Text>
                    </HospitalGlassCard>
                ) : errorMessage ? (
                    <HospitalGlassCard style={styles.stateCard}>
                        <Ionicons name="alert-circle-outline" size={34} color="#dc2626" />
                        <Text style={styles.stateTitle}>Không thể tải dữ liệu</Text>
                        <Text style={styles.stateDesc}>{errorMessage}</Text>
                        <Pressable
                            onPress={() => loadAllData(false)}
                            style={({ pressed }) => [
                                styles.primaryBtn,
                                pressed ? styles.pressed : null,
                            ]}
                            accessibilityRole="button"
                        >
                            <Ionicons name="refresh" size={16} color="#ffffff" />
                            <Text style={styles.primaryBtnText}>Thử lại</Text>
                        </Pressable>
                    </HospitalGlassCard>
                ) : !patient ? (
                    <HospitalGlassCard style={styles.stateCard}>
                        <Ionicons name="id-card-outline" size={38} color="#0052cc" />
                        <Text style={styles.stateTitle}>Chưa có hồ sơ bệnh nhân liên kết</Text>
                        <Text style={styles.stateDesc}>
                            Vui lòng liên kết hồ sơ đã khám tại quầy hoặc tạo hồ sơ bệnh nhân mới để xem kết quả khám & đơn thuốc.
                        </Text>
                        <Pressable
                            onPress={() => router.push('/account' as any)}
                            style={({ pressed }) => [
                                styles.primaryBtn,
                                pressed ? styles.pressed : null,
                            ]}
                            accessibilityRole="button"
                        >
                            <Ionicons name="person-add-outline" size={16} color="#ffffff" />
                            <Text style={styles.primaryBtnText}>Đi tới Hồ Sơ Y Tế</Text>
                        </Pressable>
                    </HospitalGlassCard>
                ) : encounters.length === 0 ? (
                    <HospitalGlassCard style={styles.stateCard}>
                        <Ionicons name="folder-open-outline" size={38} color="#0052cc" />
                        <Text style={styles.stateTitle}>Chưa có lượt khám nào</Text>
                        <Text style={styles.stateDesc}>
                            Hồ sơ {patient.fullName} ({patient.patientCode}) chưa ghi nhận lượt khám hoặc kết quả cận lâm sàng nào.
                        </Text>
                        <Pressable
                            onPress={() => router.push('/appointments' as any)}
                            style={({ pressed }) => [
                                styles.primaryBtn,
                                pressed ? styles.pressed : null,
                            ]}
                            accessibilityRole="button"
                        >
                            <Ionicons name="calendar-outline" size={16} color="#ffffff" />
                            <Text style={styles.primaryBtnText}>Đặt lịch khám ngay</Text>
                        </Pressable>
                    </HospitalGlassCard>
                ) : (
                    <>
                        <EncounterSelectorBar
                            encounters={encounters}
                            selectedEncounterId={selectedEncounterId}
                            onSelectEncounter={handleSelectEncounter}
                            timeline={timeline}
                            diagnoses={parsedTimeline.diagnoses}
                            treatment={parsedTimeline.treatment}
                        />

                        {isLoadingDetail ? (
                            <HospitalGlassCard style={styles.detailLoadingCard}>
                                <ActivityIndicator size="small" color="#0052cc" />
                                <Text style={styles.detailLoadingText}>
                                    Đang tải kết quả lượt khám...
                                </Text>
                            </HospitalGlassCard>
                        ) : (
                            <View style={styles.resultsList}>
                                {/* ECG Diagnostic Results */}
                                {showEcg
                                    ? parsedTimeline.ecgRows.map((item) => (
                                          <DiagnosticResultCard
                                              key={item.row.orderItemId}
                                              row={item.row}
                                              category="ecg"
                                          />
                                      ))
                                    : null}

                                {/* ECG AI Analysis Cards */}
                                {showEcg
                                    ? parsedTimeline.ecgAnalyses.map((analysis, idx) => (
                                          <EcgAiCard
                                              key={analysis.analysisId || idx}
                                              recording={parsedTimeline.ecgRecordings[idx] || null}
                                              analysis={analysis}
                                          />
                                      ))
                                    : null}

                                {/* Lab Results */}
                                {showLab
                                    ? parsedTimeline.labRows.map((item) => (
                                          <DiagnosticResultCard
                                              key={item.row.orderItemId}
                                              row={item.row}
                                              category="lab"
                                          />
                                      ))
                                    : null}

                                {/* Echo / Imaging Results */}
                                {showEcho
                                    ? parsedTimeline.echoRows.map((item) => (
                                          <DiagnosticResultCard
                                              key={item.row.orderItemId}
                                              row={item.row}
                                              category="echo"
                                          />
                                      ))
                                    : null}

                                {/* Prescriptions */}
                                {showRx
                                    ? prescriptions.map((rx) => (
                                          <PrescriptionResultCard
                                              key={rx.prescriptionId}
                                              prescription={rx}
                                          />
                                      ))
                                    : null}

                                {showRx && rxPermissionDenied ? (
                                    <HospitalGlassCard style={styles.infoNoteCard}>
                                        <Ionicons
                                            name="lock-closed-outline"
                                            size={18}
                                            color="#b45309"
                                        />
                                        <Text style={styles.infoNoteText}>
                                            Tài khoản hiện tại chưa được cấp quyền xem trực tiếp danh sách đơn thuốc từ máy chủ.
                                        </Text>
                                    </HospitalGlassCard>
                                ) : null}

                                {!hasAnyVisibleResult && !(showRx && rxPermissionDenied) ? (
                                    <HospitalGlassCard style={styles.stateCard}>
                                        <Ionicons
                                            name="hourglass-outline"
                                            size={34}
                                            color="#64748b"
                                        />
                                        <Text style={styles.stateTitle}>
                                            Chưa có kết quả trong mục này
                                        </Text>
                                        <Text style={styles.stateDesc}>
                                            Lượt khám hiện tại chưa có kết quả thuộc nhóm bạn đang chọn hoặc đang chờ phòng chức năng cập nhật.
                                        </Text>
                                    </HospitalGlassCard>
                                ) : null}
                            </View>
                        )}
                    </>
                )}
            </ScrollView>

            {/* Patient Overview Modal (Native PageSheet) */}
            <Modal
                visible={isPatientModalOpen}
                presentationStyle="pageSheet"
                animationType="slide"
                onRequestClose={() => setIsPatientModalOpen(false)}
            >
                <View style={styles.modalRoot}>
                    <View style={styles.modalHeader}>
                        <View>
                            <Text style={styles.modalTitle}>Thông tin hồ sơ y tế</Text>
                            <Text style={styles.modalSub}>Dữ liệu đồng bộ từ bệnh viện</Text>
                        </View>
                        <Pressable
                            onPress={() => setIsPatientModalOpen(false)}
                            style={({ pressed }) => [
                                styles.closeBtn,
                                pressed ? styles.pressed : null,
                            ]}
                            accessibilityRole="button"
                        >
                            <Ionicons name="close" size={20} color="#1e293b" />
                        </Pressable>
                    </View>

                    <ScrollView
                        contentInsetAdjustmentBehavior="automatic"
                        contentContainerStyle={styles.modalBody}
                    >
                        <HospitalGlassCard style={styles.modalCard}>
                            <Text style={styles.modalSectionTitle}>Hành chính</Text>
                            <View style={styles.modalRow}>
                                <Text style={styles.modalLabel}>Họ và tên</Text>
                                <Text style={styles.modalVal}>
                                    {patient?.fullName || user?.fullName || user?.email || 'Chưa cập nhật'}
                                </Text>
                            </View>
                            <View style={styles.modalRow}>
                                <Text style={styles.modalLabel}>Mã bệnh nhân</Text>
                                <Text style={styles.modalVal}>
                                    {patient?.patientCode || 'Chưa liên kết'}
                                </Text>
                            </View>
                            <View style={styles.modalRow}>
                                <Text style={styles.modalLabel}>Số thẻ BHYT</Text>
                                <Text style={styles.modalVal}>
                                    {patient?.insuranceNumber || 'Chưa cập nhật'}
                                </Text>
                            </View>
                        </HospitalGlassCard>

                        {timeline?.allergies && timeline.allergies.length > 0 ? (
                            <HospitalGlassCard style={styles.modalCard}>
                                <Text style={styles.modalSectionTitle}>Tiền sử dị ứng</Text>
                                {timeline.allergies.map((al) => (
                                    <Text key={al.allergyId} style={styles.listBullet}>
                                        • {al.allergenName}
                                        {al.reaction ? ` (${al.reaction})` : ''}
                                    </Text>
                                ))}
                            </HospitalGlassCard>
                        ) : null}

                        {timeline?.medicalHistories && timeline.medicalHistories.length > 0 ? (
                            <HospitalGlassCard style={styles.modalCard}>
                                <Text style={styles.modalSectionTitle}>Bệnh nền & Tiền sử</Text>
                                {timeline.medicalHistories.map((mh) => (
                                    <Text key={mh.historyId} style={styles.listBullet}>
                                        • {mh.conditionName}
                                        {mh.diagnosedYear ? ` (Từ ${mh.diagnosedYear})` : ''}
                                    </Text>
                                ))}
                            </HospitalGlassCard>
                        ) : null}
                    </ScrollView>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
    },
    headerBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: 6,
        paddingBottom: 10,
    },
    headerTitleWrap: {
        flex: 1,
        paddingRight: 10,
    },
    headerSub: {
        fontSize: 11,
        fontWeight: '700',
        color: '#0052cc',
        letterSpacing: 0.6,
    },
    headerTitle: {
        fontSize: 21,
        fontWeight: '800',
        color: '#0f172a',
        marginTop: 2,
    },
    headerActionBtn: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.95)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    pressed: {
        opacity: 0.78,
    },
    categoryWrap: {
        marginBottom: 10,
    },
    categoryScroll: {
        paddingHorizontal: 16,
        gap: 8,
    },
    categoryPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 999,
        backgroundColor: 'rgba(255, 255, 255, 0.84)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.95)',
    },
    categoryPillActive: {
        backgroundColor: '#0052cc',
        borderColor: '#0052cc',
    },
    categoryText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#334155',
    },
    categoryTextActive: {
        color: '#ffffff',
        fontWeight: '700',
    },
    scrollContent: {
        paddingTop: 4,
    },
    resultsList: {
        paddingHorizontal: 16,
    },
    stateCard: {
        marginHorizontal: 16,
        padding: 24,
        alignItems: 'center',
        gap: 10,
    },
    stateTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#0f172a',
        textAlign: 'center',
    },
    stateDesc: {
        fontSize: 13,
        lineHeight: 19,
        color: '#475569',
        textAlign: 'center',
    },
    primaryBtn: {
        marginTop: 6,
        height: 44,
        paddingHorizontal: 18,
        borderRadius: 14,
        backgroundColor: '#0052cc',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    primaryBtnText: {
        fontSize: 14,
        fontWeight: '700',
        color: '#ffffff',
    },
    detailLoadingCard: {
        marginHorizontal: 16,
        padding: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    detailLoadingText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#0052cc',
    },
    infoNoteCard: {
        padding: 14,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        marginBottom: 14,
    },
    infoNoteText: {
        flex: 1,
        fontSize: 13,
        lineHeight: 18,
        color: '#92400e',
    },
    modalRoot: {
        flex: 1,
        backgroundColor: '#f1f5f9',
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 14,
        backgroundColor: '#ffffff',
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#0f172a',
    },
    modalSub: {
        fontSize: 12,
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
    modalBody: {
        padding: 16,
        gap: 14,
    },
    modalCard: {
        padding: 16,
        gap: 10,
    },
    modalSectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0052cc',
    },
    modalRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    modalLabel: {
        fontSize: 13,
        color: '#64748b',
    },
    modalVal: {
        fontSize: 14,
        fontWeight: '600',
        color: '#0f172a',
    },
    listBullet: {
        fontSize: 13,
        lineHeight: 19,
        color: '#1e293b',
    },
});
