import React, { memo } from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type {
  MatchedPatientSummary,
  PatientResponse,
} from '@/services/patient.service';
import { HospitalGlassCard } from './HospitalGlassCard';
import { formatDateForDisplay, mapGenderLabel } from './patient-utils';

interface PatientProfileSectionProps {
  patient: PatientResponse | null;
  suggestedProfile: MatchedPatientSummary | null;
  isLoading: boolean;
  isQuickLinking: boolean;
  errorMessage: string;
  onPressOpenLinkModal: () => void;
  onPressOpenCreateModal: () => void;
  onPressOpenEditModal: (patient: PatientResponse) => void;
  onPressQuickLinkSuggested: (patient: MatchedPatientSummary) => void;
  onPressRetryLoad: () => void;
}

export const PatientProfileSection = memo(function PatientProfileSection({
  patient,
  suggestedProfile,
  isLoading,
  isQuickLinking,
  errorMessage,
  onPressOpenLinkModal,
  onPressOpenCreateModal,
  onPressOpenEditModal,
  onPressQuickLinkSuggested,
  onPressRetryLoad,
}: PatientProfileSectionProps) {
  return (
    <View style={styles.container}>
      {/* Top Overview & Action Card */}
      <HospitalGlassCard style={styles.cardPadding}>
        <View style={styles.headerRow}>
          <View style={styles.iconSquare}>
            <Ionicons name="id-card-outline" size={22} color="#0052cc" />
          </View>
          <View style={styles.textCol}>
            <Text style={styles.cardTitle}>Hồ Sơ Y Tế Cá Nhân</Text>
            <Text style={styles.cardDesc}>
              Thông tin định danh bệnh nhân gắn với tài khoản tại Phòng Khám Tim Mạch 4AM.
            </Text>
          </View>
        </View>

        {patient ? (
          <Pressable
            onPress={() => onPressOpenEditModal(patient)}
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed ? styles.btnPressed : null,
            ]}
          >
            <Ionicons name="create-outline" size={16} color="#ffffff" />
            <Text style={styles.primaryBtnText}>Chỉnh Sửa Thông Tin Hồ Sơ</Text>
          </Pressable>
        ) : (
          <View style={styles.actionStack}>
            <Pressable
              onPress={onPressOpenLinkModal}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed ? styles.btnPressed : null,
              ]}
            >
              <Ionicons name="search-outline" size={16} color="#0052cc" />
              <Text style={styles.secondaryBtnText}>
                Tìm & Liên Kết Hồ Sơ Đã Có
              </Text>
            </Pressable>

            <Pressable
              onPress={onPressOpenCreateModal}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed ? styles.btnPressed : null,
              ]}
            >
              <Ionicons name="add-circle-outline" size={18} color="#ffffff" />
              <Text style={styles.primaryBtnText}>
                Khai Báo Hồ Sơ Bệnh Nhân Mới
              </Text>
            </Pressable>
          </View>
        )}
      </HospitalGlassCard>

      {/* Error Banner */}
      {errorMessage ? (
        <HospitalGlassCard style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color="#dc2626" />
          <Text style={styles.errorBannerText}>{errorMessage}</Text>
          <Pressable
            onPress={onPressRetryLoad}
            style={({ pressed }) => [
              styles.retryPill,
              pressed ? styles.btnPressed : null,
            ]}
          >
            <Text style={styles.retryPillText}>Thử lại</Text>
          </Pressable>
        </HospitalGlassCard>
      ) : null}

      {/* Smart Match Suggestion Card (khi chưa có hồ sơ nhưng backend gợi ý khớp SĐT) */}
      {!patient && suggestedProfile ? (
        <HospitalGlassCard style={styles.suggestionCard}>
          <View style={styles.suggestionTopRow}>
            <View style={styles.suggestionBadge}>
              <Ionicons name="sparkles" size={13} color="#0052cc" />
              <Text style={styles.suggestionBadgeText}>
                Gợi ý hồ sơ trùng khớp tại viện
              </Text>
            </View>
            <View style={styles.codePill}>
              <Text style={styles.codePillText}>
                {suggestedProfile.patientCode}
              </Text>
            </View>
          </View>

          <Text style={styles.suggestionName}>{suggestedProfile.fullName}</Text>

          <View style={styles.suggestionMetaList}>
            <Text style={styles.suggestionMetaText}>
              Ngày sinh: {formatDateForDisplay(suggestedProfile.dateOfBirth)}
            </Text>
            {suggestedProfile.maskedIdentityNumber ? (
              <Text style={styles.suggestionMetaText}>
                CCCD: {suggestedProfile.maskedIdentityNumber}
              </Text>
            ) : null}
            {suggestedProfile.maskedPhoneNumber ? (
              <Text style={styles.suggestionMetaText}>
                SĐT: {suggestedProfile.maskedPhoneNumber}
              </Text>
            ) : null}
          </View>

          <Pressable
            onPress={() => onPressQuickLinkSuggested(suggestedProfile)}
            disabled={isQuickLinking}
            style={({ pressed }) => [
              styles.emeraldBtn,
              pressed ? styles.btnPressed : null,
              isQuickLinking ? styles.btnDisabled : null,
            ]}
          >
            {isQuickLinking ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="link" size={16} color="#ffffff" />
                <Text style={styles.primaryBtnText}>
                  Liên Kết Hồ Sơ Này Ngay
                </Text>
              </>
            )}
          </Pressable>
        </HospitalGlassCard>
      ) : null}

      {/* Loading / Empty / Detail */}
      {isLoading && !patient ? (
        <HospitalGlassCard style={styles.centerCard}>
          <ActivityIndicator size="large" color="#0052cc" />
          <Text style={styles.loadingText}>
            Đang tải thông tin hồ sơ bệnh nhân...
          </Text>
        </HospitalGlassCard>
      ) : !patient ? (
        <HospitalGlassCard style={styles.centerCard}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="person-add-outline" size={28} color="#0052cc" />
          </View>
          <Text style={styles.emptyTitle}>
            Tài khoản chưa liên kết hồ sơ bệnh nhân
          </Text>
          <Text style={styles.emptyDesc}>
            Nếu bạn đã từng khám hoặc đặt lịch tại Phòng khám 4AM, hãy dùng chức
            năng Tìm & Liên kết để đồng bộ dữ liệu cũ. Nếu chưa, hãy khai báo
            hồ sơ mới.
          </Text>
        </HospitalGlassCard>
      ) : (
        <HospitalGlassCard style={styles.cardPadding}>
          {/* Identity Header */}
          <View style={styles.identityHeader}>
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarInitial}>
                {patient.fullName
                  ? patient.fullName.charAt(0).toUpperCase()
                  : 'B'}
              </Text>
            </View>
            <View style={styles.textCol}>
              <View style={styles.inlineWrap}>
                <Text style={styles.patientName}>{patient.fullName}</Text>
                <View style={styles.verifiedBadge}>
                  <Ionicons
                    name="shield-checkmark"
                    size={12}
                    color="#059669"
                  />
                  <Text style={styles.verifiedBadgeText}>Hồ sơ chính chủ</Text>
                </View>
              </View>
              <Text style={styles.codeSubtitle}>
                Mã Bệnh Nhân:{' '}
                <Text style={styles.codeHighlight}>
                  {patient.patientCode || 'Chưa cấp mã'}
                </Text>
              </Text>
            </View>
          </View>

          {/* Group 1: Nhân khẩu học */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>
              THÔNG TIN CÁ NHÂN & NHÂN KHẨU HỌC
            </Text>
            <View style={styles.grid2Col}>
              <View style={styles.cellHalf}>
                <Text style={styles.cellLabel}>HỌ VÀ TÊN</Text>
                <Text style={styles.cellValue}>
                  {patient.fullName || 'Chưa cập nhật'}
                </Text>
              </View>
              <View style={styles.cellHalf}>
                <Text style={styles.cellLabel}>TRẠNG THÁI</Text>
                <Text style={styles.cellValueEmerald}>
                  Đã liên kết tài khoản
                </Text>
              </View>
              <View style={styles.cellHalf}>
                <Text style={styles.cellLabel}>NGÀY SINH</Text>
                <Text style={styles.cellValue}>
                  {formatDateForDisplay(patient.dateOfBirth)}
                </Text>
              </View>
              <View style={styles.cellHalf}>
                <Text style={styles.cellLabel}>GIỚI TÍNH</Text>
                <Text style={styles.cellValue}>
                  {mapGenderLabel(patient.gender)}
                </Text>
              </View>
              <View style={styles.cellFull}>
                <Text style={styles.cellLabel}>DÂN TỘC</Text>
                <Text style={styles.cellValue}>
                  {patient.ethnicity || 'Chưa cập nhật'}
                </Text>
              </View>
            </View>
          </View>

          {/* Group 2: Giấy tờ định danh & BHYT */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>
              GIẤY TỜ ĐỊNH DANH & BẢO HIỂM Y TẾ
            </Text>
            <View style={styles.grid2Col}>
              <View style={styles.cellHalf}>
                <Text style={styles.cellLabel}>SỐ CCCD / CMND</Text>
                <Text style={styles.cellValue}>
                  {patient.identityNumber || 'Chưa cập nhật'}
                </Text>
              </View>
              <View style={styles.cellHalf}>
                <Text style={styles.cellLabel}>MÃ THẺ BHYT</Text>
                <Text style={styles.cellValue}>
                  {patient.insuranceNumber || 'Chưa cập nhật'}
                </Text>
              </View>
            </View>
          </View>

          {/* Group 3: Liên hệ & Nơi cư trú */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>
              THÔNG TIN LIÊN HỆ & NƠI CƯ TRÚ
            </Text>
            <View style={styles.grid2Col}>
              <View style={styles.cellHalf}>
                <Text style={styles.cellLabel}>SỐ ĐIỆN THOẠI</Text>
                <Text style={styles.cellValue}>
                  {patient.phoneNumber || 'Chưa cập nhật'}
                </Text>
              </View>
              <View style={styles.cellHalf}>
                <Text style={styles.cellLabel}>EMAIL</Text>
                <Text style={styles.cellValue} numberOfLines={1}>
                  {patient.email || 'Chưa cập nhật'}
                </Text>
              </View>
              <View style={styles.cellFull}>
                <Text style={styles.cellLabel}>ĐỊA CHỈ THƯỜNG TRÚ</Text>
                <Text style={styles.cellValue}>
                  {patient.address || 'Chưa cập nhật'}
                </Text>
              </View>
            </View>
          </View>
        </HospitalGlassCard>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  cardPadding: {
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  iconSquare: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textCol: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  cardDesc: {
    fontSize: 12.5,
    color: '#64748b',
    lineHeight: 18,
  },
  actionStack: {
    gap: 10,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#0052cc',
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 16,
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
  },
  secondaryBtnText: {
    color: '#0052cc',
    fontSize: 13.5,
    fontWeight: '700',
  },
  emeraldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#059669',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  btnPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  btnDisabled: {
    opacity: 0.65,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  errorBannerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#b91c1c',
    flex: 1,
  },
  retryPill: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  retryPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#b91c1c',
  },
  suggestionCard: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 10,
    backgroundColor: 'rgba(239, 246, 255, 0.92)',
    borderColor: '#93c5fd',
  },
  suggestionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  suggestionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#dbeafe',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  suggestionBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0052cc',
  },
  codePill: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  codePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  suggestionName: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  suggestionMetaList: {
    gap: 3,
  },
  suggestionMetaText: {
    fontSize: 12.5,
    color: '#334155',
    fontWeight: '600',
  },
  centerCard: {
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  emptyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
  },
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  avatarContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#0052cc',
    borderWidth: 2,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
  },
  inlineWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  patientName: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  verifiedBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#047857',
  },
  codeSubtitle: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 3,
  },
  codeHighlight: {
    fontWeight: '800',
    color: '#0052cc',
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.6,
  },
  grid2Col: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  cellHalf: {
    minWidth: '47%',
    flex: 1,
    backgroundColor: 'rgba(241, 245, 249, 0.8)',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  cellFull: {
    width: '100%',
    backgroundColor: 'rgba(241, 245, 249, 0.8)',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  cellLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.4,
  },
  cellValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  cellValueEmerald: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },
});

