import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/auth-context';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { AppBackground } from '@/components/app-background';

type ResultCategory = 'all' | 'ecg' | 'lab' | 'echo' | 'prescription';

export default function ResultsScreen() {
  const { user, isAuthenticated } = useAuth();
  const [activeCategory, setActiveCategory] = useState<ResultCategory>('all');

  if (!isAuthenticated) {
    return <AuthScreen onSuccess={() => {}} />;
  }

  const handleDownloadPdf = (title: string) => {
    Alert.alert('Tải Hồ Sơ Y Tế 📄', `Đang tạo và tải bản PDF có chữ ký số của "${title}".`, [
      { text: 'Xong' },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackground />
      {/* Top Header */}
      <View style={styles.headerBar}>
        <View>
          <Text style={styles.headerSub}>HỒ SƠ Y TẾ ĐIỆN TỬ • 4AM CLINIC</Text>
          <Text style={styles.headerTitle}>Kết Quả Khám & Xét Nghiệm</Text>
        </View>
        <TouchableOpacity
          style={styles.headerActionBtn}
          onPress={() => Alert.alert('Thông tin bệnh nhân', `Bệnh nhân: ${user?.fullName || user?.email}\nMã hồ sơ: #BN-2026-9988\nBHYT: Đã liên kết`)}
        >
          <Ionicons name="person-circle-outline" size={24} color="#0052cc" />
        </TouchableOpacity>
      </View>

      {/* Category Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryScroll}
      >
        <TouchableOpacity
          style={[styles.categoryPill, activeCategory === 'all' && styles.categoryPillActive]}
          onPress={() => setActiveCategory('all')}
        >
          <Text style={[styles.categoryText, activeCategory === 'all' && styles.categoryTextActive]}>
            Tất Cả (4)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.categoryPill, activeCategory === 'ecg' && styles.categoryPillActive]}
          onPress={() => setActiveCategory('ecg')}
        >
          <Ionicons name="pulse" size={14} color={activeCategory === 'ecg' ? '#ffffff' : '#e11d48'} style={{ marginRight: 4 }} />
          <Text style={[styles.categoryText, activeCategory === 'ecg' && styles.categoryTextActive]}>
            Điện Tâm Đồ ECG
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.categoryPill, activeCategory === 'lab' && styles.categoryPillActive]}
          onPress={() => setActiveCategory('lab')}
        >
          <Ionicons name="flask" size={14} color={activeCategory === 'lab' ? '#ffffff' : '#ea580c'} style={{ marginRight: 4 }} />
          <Text style={[styles.categoryText, activeCategory === 'lab' && styles.categoryTextActive]}>
            Xét Nghiệm Máu
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.categoryPill, activeCategory === 'echo' && styles.categoryPillActive]}
          onPress={() => setActiveCategory('echo')}
        >
          <Ionicons name="analytics" size={14} color={activeCategory === 'echo' ? '#ffffff' : '#7c3aed'} style={{ marginRight: 4 }} />
          <Text style={[styles.categoryText, activeCategory === 'echo' && styles.categoryTextActive]}>
            Siêu Âm Tim
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.categoryPill, activeCategory === 'prescription' && styles.categoryPillActive]}
          onPress={() => setActiveCategory('prescription')}
        >
          <Ionicons name="medkit" size={14} color={activeCategory === 'prescription' ? '#ffffff' : '#16a34a'} style={{ marginRight: 4 }} />
          <Text style={[styles.categoryText, activeCategory === 'prescription' && styles.categoryTextActive]}>
            Đơn Thuốc
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* CARD 1: SMART AI ECG REPORT */}
        {(activeCategory === 'all' || activeCategory === 'ecg') && (
          <View style={styles.resultCard}>
            <View style={styles.cardTopRow}>
              <View style={[styles.typeBadge, { backgroundColor: '#ffe4e6' }]}>
                <Ionicons name="pulse" size={14} color="#e11d48" style={{ marginRight: 4 }} />
                <Text style={[styles.typeText, { color: '#be123c' }]}>ĐIỆN TÂM ĐỒ 12 CHUYỂN ĐẠO</Text>
              </View>
              <Text style={styles.dateText}>18/10/2026 • 09:45</Text>
            </View>

            <Text style={styles.cardTitle}>Phân Tích Sóng Điện Tim ECG AI 4.0</Text>
            <Text style={styles.doctorSign}>Bác sĩ chỉ định: TS. BS. Lê Minh Trí</Text>

            {/* Vital preview box */}
            <View style={styles.vitalMetricsBox}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Nhịp tim</Text>
                <Text style={[styles.metricValue, { color: '#059669' }]}>72 <Text style={styles.metricUnit}>bpm</Text></Text>
                <Text style={styles.metricStatus}>Ổn định</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Khoảng PR</Text>
                <Text style={styles.metricValue}>158 <Text style={styles.metricUnit}>ms</Text></Text>
                <Text style={styles.metricStatus}>Bình thường</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Khoảng QRS</Text>
                <Text style={styles.metricValue}>86 <Text style={styles.metricUnit}>ms</Text></Text>
                <Text style={styles.metricStatus}>Bình thường</Text>
              </View>
            </View>

            {/* AI Diagnosis */}
            <View style={styles.aiConclusionBox}>
              <View style={styles.aiHeader}>
                <Ionicons name="sparkles" size={15} color="#0052cc" />
                <Text style={styles.aiTitle}>Kết luận AI &amp; Bác sĩ Chuyên khoa:</Text>
              </View>
              <Text style={styles.aiText}>
                • Nhịp xoang đều, tần số 72 chu kỳ/phút.{'\n'}
                • Trục tim bình thường, không ghi nhận rối loạn nhịp tim hoặc thiếu máu cục bộ cơ tim cấp.
              </Text>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => handleDownloadPdf('Điện tâm đồ ECG 12 chuyển đạo')}
              >
                <Ionicons name="document-text-outline" size={15} color="#0052cc" style={{ marginRight: 6 }} />
                <Text style={styles.btnPrimaryText}>Xem Phiếu Kết Quả PDF</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* CARD 2: BLOOD LAB TEST */}
        {(activeCategory === 'all' || activeCategory === 'lab') && (
          <View style={styles.resultCard}>
            <View style={styles.cardTopRow}>
              <View style={[styles.typeBadge, { backgroundColor: '#ffedd5' }]}>
                <Ionicons name="flask" size={14} color="#ea580c" style={{ marginRight: 4 }} />
                <Text style={[styles.typeText, { color: '#c2410c' }]}>SINH HÓA TIM MẠCH</Text>
              </View>
              <Text style={styles.dateText}>18/10/2026 • 10:15</Text>
            </View>

            <Text style={styles.cardTitle}>Xét Nghiệm Bộ Mỡ Máu &amp; Men Tim</Text>
            <Text style={styles.doctorSign}>Phòng xét nghiệm Trung tâm Tim mạch 4AM</Text>

            {/* Lab table items */}
            <View style={styles.labTable}>
              <View style={styles.labRow}>
                <Text style={styles.labName}>Troponin T độ nhạy cao</Text>
                <Text style={[styles.labVal, { color: '#059669' }]}>&lt; 5 ng/L</Text>
                <Text style={styles.labRef}>(bt: &lt; 14 ng/L)</Text>
              </View>
              <View style={styles.labRow}>
                <Text style={styles.labName}>Cholesterol Toàn phần</Text>
                <Text style={[styles.labVal, { color: '#d97706' }]}>5.4 mmol/L</Text>
                <Text style={styles.labRef}>(bt: &lt; 5.2 mmol/L)</Text>
              </View>
              <View style={styles.labRow}>
                <Text style={styles.labName}>LDL-Cholesterol (xấu)</Text>
                <Text style={[styles.labVal, { color: '#059669' }]}>2.8 mmol/L</Text>
                <Text style={styles.labRef}>(bt: &lt; 3.4 mmol/L)</Text>
              </View>
              <View style={styles.labRow}>
                <Text style={styles.labName}>Đường huyết lúc đói (Glucose)</Text>
                <Text style={[styles.labVal, { color: '#059669' }]}>5.1 mmol/L</Text>
                <Text style={styles.labRef}>(bt: 3.9 - 6.4)</Text>
              </View>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => handleDownloadPdf('Xét nghiệm Sinh hóa Máu')}
              >
                <Ionicons name="document-text-outline" size={15} color="#0052cc" style={{ marginRight: 6 }} />
                <Text style={styles.btnPrimaryText}>Xem Phiếu Xét Nghiệm PDF</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* CARD 3: ECHOCARDIOGRAPHY */}
        {(activeCategory === 'all' || activeCategory === 'echo') && (
          <View style={styles.resultCard}>
            <View style={styles.cardTopRow}>
              <View style={[styles.typeBadge, { backgroundColor: '#ede9fe' }]}>
                <Ionicons name="analytics" size={14} color="#7c3aed" style={{ marginRight: 4 }} />
                <Text style={[styles.typeText, { color: '#6d28d9' }]}>SIÊU ÂM TIM DOPPLER</Text>
              </View>
              <Text style={styles.dateText}>15/09/2026 • 14:30</Text>
            </View>

            <Text style={styles.cardTitle}>Siêu Âm Tim Màu Chuyên Sâu</Text>
            <Text style={styles.doctorSign}>Bác sĩ siêu âm: ThS. BS. Nguyễn Hoài Nam</Text>

            <View style={styles.echoSummaryBox}>
              <Text style={styles.echoLine}>• Phân suất tống máu thất trái (EF): <Text style={{ fontWeight: '800', color: '#059669' }}>64%</Text> (Bình thường: &gt; 55%)</Text>
              <Text style={styles.echoLine}>• Kích thước các buồng tim trong giới hạn bình thường.</Text>
              <Text style={styles.echoLine}>• Hở van hai lá nhẹ 1/4 sinh lý, không hẹp van.</Text>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => handleDownloadPdf('Siêu âm Tim Doppler')}
              >
                <Ionicons name="document-text-outline" size={15} color="#0052cc" style={{ marginRight: 6 }} />
                <Text style={styles.btnPrimaryText}>Xem Phiếu Siêu Âm PDF</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* CARD 4: ELECTRONIC PRESCRIPTION */}
        {(activeCategory === 'all' || activeCategory === 'prescription') && (
          <View style={styles.resultCard}>
            <View style={styles.cardTopRow}>
              <View style={[styles.typeBadge, { backgroundColor: '#dcfce7' }]}>
                <Ionicons name="medkit" size={14} color="#16a34a" style={{ marginRight: 4 }} />
                <Text style={[styles.typeText, { color: '#15803d' }]}>ĐƠN THUỐC ĐIỆN TỬ</Text>
              </View>
              <Text style={styles.dateText}>18/10/2026 • 11:00</Text>
            </View>

            <Text style={styles.cardTitle}>Đơn Thuốc Dự Phòng Tim Mạch (30 Ngày)</Text>
            <Text style={styles.doctorSign}>Kê đơn: TS. BS. Lê Minh Trí • Mã đơn: #DT-44821</Text>

            <View style={styles.medsBox}>
              <View style={styles.medItem}>
                <Text style={styles.medName}>1. Aspirin Protect 100mg</Text>
                <Text style={styles.medDesc}>Uống 1 viên / ngày sau ăn sáng</Text>
              </View>
              <View style={styles.medItem}>
                <Text style={styles.medName}>2. Atorvastatin 20mg</Text>
                <Text style={styles.medDesc}>Uống 1 viên / ngày trước khi đi ngủ</Text>
              </View>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => handleDownloadPdf('Đơn thuốc điện tử')}
              >
                <Ionicons name="print-outline" size={15} color="#0052cc" style={{ marginRight: 6 }} />
                <Text style={styles.btnPrimaryText}>Tải Đơn Thuốc Hợp Lệ</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(241, 245, 249, 0.9)',
  },
  headerSub: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0052cc',
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryScroll: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
  },
  categoryPillActive: {
    backgroundColor: '#0052cc',
  },
  categoryText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  categoryTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 120,
    gap: 16,
  },
  resultCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  dateText: {
    fontSize: 11.5,
    color: '#94a3b8',
    fontWeight: '500',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  doctorSign: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    marginBottom: 12,
  },
  vitalMetricsBox: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
    color: '#64748b',
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  metricUnit: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  metricStatus: {
    fontSize: 10.5,
    color: '#059669',
    fontWeight: '600',
    marginTop: 2,
  },
  aiConclusionBox: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
    marginBottom: 12,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  aiTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1e40af',
  },
  aiText: {
    fontSize: 12,
    color: '#1e3a8a',
    lineHeight: 18,
  },
  labTable: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    gap: 8,
    marginBottom: 12,
  },
  labRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  labName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  labVal: {
    fontSize: 13,
    fontWeight: '800',
    marginRight: 8,
  },
  labRef: {
    fontSize: 11,
    color: '#94a3b8',
    width: 90,
    textAlign: 'right',
  },
  echoSummaryBox: {
    backgroundColor: '#faf5ff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#f3e8ff',
    marginBottom: 12,
    gap: 4,
  },
  echoLine: {
    fontSize: 12,
    color: '#581c87',
    lineHeight: 18,
  },
  medsBox: {
    backgroundColor: '#f0fdf4',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#dcfce7',
    marginBottom: 12,
    gap: 6,
  },
  medItem: {
    gap: 2,
  },
  medName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#14532d',
  },
  medDesc: {
    fontSize: 11.5,
    color: '#166534',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 10,
    borderRadius: 10,
  },
  btnPrimaryText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0052cc',
  },
});
