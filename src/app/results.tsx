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
    Platform,
    StatusBar,
    Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';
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
    type DiagnosisTimelineData,
    type TreatmentConsultationData,
    type PrescriptionRecord,
} from '@/services/results.service';
import { HospitalGlassCard } from '@/components/patient/HospitalGlassCard';
import { EncounterSelectorBar } from '@/components/results/EncounterSelectorBar';
import {
    DiagnosticResultCard,
    PrescriptionResultCard,
} from '@/components/results/ResultCards';
import {
    type ResultCategory,
    classifyDiagnosticRow,
} from '@/components/results/results-utils';

export default function ResultsScreen() {
    const router = useRouter();
    const { user, isAuthenticated } = useAuth();

    const [activeView, setActiveView] = useState<'hub' | 'lab' | 'prescription'>('hub');
    const [patient, setPatient] = useState<PatientResponse | null>(null);
    const [encounters, setEncounters] = useState<EncounterSummary[]>([]);
    const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
    const [timeline, setTimeline] = useState<EncounterTimelineResponse | null>(null);
    const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
    const [rxPermissionDenied, setRxPermissionDenied] = useState(false);
    const [encounterPermissionDenied, setEncounterPermissionDenied] = useState(false);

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

                setEncounterPermissionDenied(false);
                let sorted: EncounterSummary[] = [];
                try {
                    const encList = await resultsService.getEncountersByPatient(
                        currentPatient.patientId
                    );
                    sorted = Array.isArray(encList) ? encList : [];
                } catch (encErr: any) {
                    if (encErr?.status === 403) {
                        setEncounterPermissionDenied(true);
                        setEncounters([]);
                        setSelectedEncounterId(null);
                        setTimeline(null);
                        const rxRes = await resultsService.getPrescriptions({
                            patientId: currentPatient.patientId,
                        });
                        setPrescriptions(rxRes.items);
                        setRxPermissionDenied(rxRes.permissionDenied);
                        return;
                    }
                    throw encErr;
                }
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
        const labRows: DiagnosticResultRow[] = [];
        const diagnoses: DiagnosisTimelineData[] = [];
        let treatment: TreatmentConsultationData | null = null;

        for (const ev of events) {
            if (ev.type === 'diagnostic_result' && ev.data) {
                const row = ev.data as DiagnosticResultRow;
                const rowType = classifyDiagnosticRow(row);
                if (rowType === 'lab' || rowType === 'ecg' || rowType === 'xray') {
                    labRows.push(row);
                }
            } else if (ev.type === 'diagnosis' && ev.data) {
                diagnoses.push(ev.data as DiagnosisTimelineData);
            } else if (ev.type === 'treatment_consultation' && ev.data) {
                treatment = ev.data as TreatmentConsultationData;
            }
        }

        return {
            labRows,
            diagnoses,
            treatment,
        };
    }, [timeline]);

    const counts = useMemo(() => {
        const labCount = parsedTimeline.labRows.length;
        const rxCount = prescriptions.length;
        return {
            all: labCount + rxCount,
            lab: labCount,
            prescription: rxCount,
        };
    }, [parsedTimeline.labRows.length, prescriptions.length]);

    if (!isAuthenticated) {
        return <AuthScreen onSuccess={() => { }} />;
    }

    const showLab = activeView === 'lab';
    const showRx = activeView === 'prescription';

    const hasAnyVisibleResult =
        (showLab && counts.lab > 0) ||
        (showRx && counts.prescription > 0);

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            <AppBackground />

            {activeView === 'hub' ? (
                <>
                    {/* Clean White Top Header matching UMC "Chức năng" layout */}
                    <View style={styles.hubTopHeader}>
                        <Text style={styles.hubTopTitle}>Chức năng</Text>
                        <Pressable
                            style={({ pressed }) => [
                                styles.hubHeaderBtn,
                                pressed ? styles.pressed : null,
                            ]}
                            onPress={() => setIsPatientModalOpen(true)}
                            accessibilityRole="button"
                            accessibilityLabel="Thông tin bệnh nhân"
                        >
                            <Ionicons name="person-circle-outline" size={24} color="#1d4ed8" />
                        </Pressable>
                    </View>

                    <ScrollView
                        contentInsetAdjustmentBehavior="automatic"
                        contentContainerStyle={[
                            styles.hubScrollContent,
                            { paddingBottom: BottomTabInset + Spacing.four + 20 },
                        ]}
                        showsVerticalScrollIndicator={false}
                        refreshControl={
                            <RefreshControl
                                refreshing={isRefreshing}
                                onRefresh={() => loadAllData(true)}
                                tintColor="#1d4ed8"
                            />
                        }
                    >
                        {/* Nhóm 1: Tiện ích chính */}
                        <Text style={styles.hubSectionTitle}>Tiện ích chính</Text>
                        <View style={styles.hubGroupCard}>
                            <Pressable
                                style={({ pressed }) => [
                                    styles.hubMenuRow,
                                    styles.hubMenuRowDivider,
                                    pressed ? styles.hubMenuRowPressed : null,
                                ]}
                                onPress={() => router.push('/appointments' as any)}
                                accessibilityRole="button"
                            >
                                <View style={styles.hubIconSquare}>
                                    <Ionicons name="calendar" size={22} color="#1d4ed8" />
                                </View>
                                <Text style={styles.hubRowLabel}>Lịch khám bệnh</Text>
                                <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
                            </Pressable>

                            <Pressable
                                style={({ pressed }) => [
                                    styles.hubMenuRow,
                                    styles.hubMenuRowDivider,
                                    pressed ? styles.hubMenuRowPressed : null,
                                ]}
                                onPress={() => setActiveView('lab')}
                                accessibilityRole="button"
                            >
                                <View style={styles.hubIconSquare}>
                                    <Ionicons name="flask" size={22} color="#1d4ed8" />
                                </View>
                                <Text style={styles.hubRowLabel}>Kết quả xét nghiệm</Text>
                                {counts.lab > 0 ? (
                                    <View style={styles.hubCountBadge}>
                                        <Text style={styles.hubCountText}>{counts.lab}</Text>
                                    </View>
                                ) : null}
                                <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
                            </Pressable>

                            <Pressable
                                style={({ pressed }) => [
                                    styles.hubMenuRow,
                                    pressed ? styles.hubMenuRowPressed : null,
                                ]}
                                onPress={() => setActiveView('prescription')}
                                accessibilityRole="button"
                            >
                                <View style={styles.hubIconSquare}>
                                    <Ionicons name="medkit" size={22} color="#1d4ed8" />
                                </View>
                                <Text style={styles.hubRowLabel}>Đơn thuốc điện tử</Text>
                                {counts.prescription > 0 ? (
                                    <View style={styles.hubCountBadge}>
                                        <Text style={styles.hubCountText}>{counts.prescription}</Text>
                                    </View>
                                ) : null}
                                <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
                            </Pressable>
                        </View>
                    </ScrollView>
                </>
            ) : (
                <Animated.View
                    key={activeView}
                    entering={FadeInRight.duration(200)}
                    style={{ flex: 1 }}
                >
            {/* Top Header riêng cho Kết quả xét nghiệm hoặc Đơn thuốc */}
            <View style={styles.headerBar}>
                <Pressable
                    style={({ pressed }) => [
                        styles.backCircleBtn,
                        pressed ? styles.pressed : null,
                    ]}
                    onPress={() => setActiveView('hub')}
                    accessibilityRole="button"
                    accessibilityLabel="Quay lại Chức năng"
                >
                    <Ionicons name="arrow-back" size={20} color="#0052cc" />
                </Pressable>
                <View style={styles.headerTitleWrap}>
                    <Text style={styles.headerSub}>
                        {showRx
                            ? 'TOA THUỐC & HƯỚNG DẪN • 4AM CLINIC'
                            : 'CẬN LÂM SÀNG • 4AM CLINIC'}
                    </Text>
                    <Text style={styles.headerTitle}>
                        {showRx ? 'Đơn Thuốc Điện Tử' : 'Kết Quả Xét Nghiệm'}
                    </Text>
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
                ) : encounterPermissionDenied ? (
                    <View style={styles.resultsList}>
                        <HospitalGlassCard style={styles.infoNoteCard}>
                            <Ionicons
                                name="lock-closed-outline"
                                size={18}
                                color="#b45309"
                            />
                            <Text style={styles.infoNoteText}>
                                Tài khoản hiện tại chưa được cấp quyền xem lịch sử lượt khám (cần quyền encounter:read:group cho role PATIENT).
                            </Text>
                        </HospitalGlassCard>

                        {showRx
                            ? prescriptions.map((rx) => (
                                <PrescriptionResultCard
                                    key={rx.prescriptionId}
                                    prescription={rx}
                                />
                            ))
                            : null}
                    </View>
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
                            <Animated.View
                                key={selectedEncounterId || 'enc'}
                                entering={FadeIn.duration(200)}
                                style={styles.resultsList}
                            >
                                {/* Lab Results */}
                                {showLab
                                    ? parsedTimeline.labRows.map((row) => (
                                        <DiagnosticResultCard
                                            key={row.orderItemId}
                                            row={row}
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
                            </Animated.View>
                        )}
                    </>
                )}
            </ScrollView>
                </Animated.View>
            )}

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
    hubTopHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#ffffff',
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    hubTopTitle: {
        fontSize: 21,
        fontWeight: '800',
        color: '#0f172a',
    },
    hubHeaderBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: '#e8f1ff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    hubScrollContent: {
        paddingHorizontal: 16,
        paddingTop: 14,
    },
    hubSectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#64748b',
        marginBottom: 10,
        marginTop: 8,
        paddingHorizontal: 4,
    },
    hubGroupCard: {
        backgroundColor: '#ffffff',
        borderRadius: 18,
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.08)',
        overflow: 'hidden',
        marginBottom: 12,
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
        elevation: 2,
    },
    hubMenuRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 14,
        gap: 14,
        backgroundColor: '#ffffff',
    },
    hubMenuRowDivider: {
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    hubMenuRowPressed: {
        backgroundColor: '#f8fafc',
    },
    hubIconSquare: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: '#e8f1ff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    hubRowLabel: {
        flex: 1,
        fontSize: 15.5,
        fontWeight: '700',
        color: '#1e293b',
    },
    hubCountBadge: {
        backgroundColor: '#e8f1ff',
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
    },
    hubCountText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#1d4ed8',
    },
    backCircleBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    headerBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#ffffff',
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(15, 23, 42, 0.12)',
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
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.14)',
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
        paddingTop: 14,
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
        paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 14 : 18,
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
