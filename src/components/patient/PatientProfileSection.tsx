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

function InfoRow({
  icon,
  label,
  value,
  highlight = false,
  isLast = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  highlight?: boolean;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !isLast && styles.infoRowBorder]}>
      <View style={styles.infoRowLeft}>
        <View style={styles.rowIconWrap}>
          <Ionicons name={icon} size={15} color="#1d4ed8" />
        </View>
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <Text
        style={[styles.rowValue, highlight && styles.rowValueHighlight]}
      >
        {value}
      </Text>
    </View>
  );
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
      {/* Error Banner */}
      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color="#dc2626" />
          <Text style={styles.errorBannerText}>{errorMessage}</Text>
          <Pressable
            onPress={onPressRetryLoad}
            style={({ pressed }) => [
              styles.retryPill,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryPillText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Smart Match Suggestion Card */}
      {!patient && suggestedProfile ? (
        <View style={styles.suggestionCard}>
          <View style={styles.suggestionTopRow}>
            <View style={styles.suggestionBadge}>
              <Ionicons name="sparkles" size={12} color="#1d4ed8" />
              <Text style={styles.suggestionBadgeText}>
                Gợi ý hồ sơ khớp tại viện
              </Text>
            </View>
            <View style={styles.codePill}>
              <Text style={styles.codePillText}>
                {suggestedProfile.patientCode}
              </Text>
            </View>
          </View>

          <Text style={styles.suggestionName}>{suggestedProfile.fullName}</Text>

          <View style={styles.suggestionMetaRow}>
            <Text style={styles.suggestionMetaText}>
              NS: {formatDateForDisplay(suggestedProfile.dateOfBirth)}
            </Text>
            {suggestedProfile.maskedIdentityNumber ? (
              <Text style={styles.suggestionMetaText}>
                • CCCD: {suggestedProfile.maskedIdentityNumber}
              </Text>
            ) : null}
            {suggestedProfile.maskedPhoneNumber ? (
              <Text style={styles.suggestionMetaText}>
                • SĐT: {suggestedProfile.maskedPhoneNumber}
              </Text>
            ) : null}
          </View>

          <Pressable
            onPress={() => onPressQuickLinkSuggested(suggestedProfile)}
            disabled={isQuickLinking}
            style={({ pressed }) => [
              styles.emeraldBtn,
              pressed && styles.pressed,
              isQuickLinking && styles.btnDisabled,
            ]}
          >
            {isQuickLinking ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="link" size={16} color="#ffffff" />
                <Text style={styles.primaryBtnText}>
                  Liên kết hồ sơ này ngay
                </Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}

      {/* Loading / Empty / Detail */}
      {isLoading && !patient ? (
        <View style={styles.centerCard}>
          <ActivityIndicator size="large" color="#1d4ed8" />
          <Text style={styles.loadingText}>
            Đang tải thông tin hồ sơ bệnh nhân...
          </Text>
        </View>
      ) : !patient ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconBox}>
            <Ionicons name="id-card-outline" size={28} color="#1d4ed8" />
          </View>
          <Text style={styles.emptyTitle}>Chưa liên kết hồ sơ bệnh nhân</Text>
          <Text style={styles.emptyDesc}>
            Nếu bạn đã từng khám tại Phòng khám Tim Mạch 4AM, hãy tra cứu để
            đồng bộ hồ sơ cũ. Nếu lần đầu khám, hãy khai báo hồ sơ mới.
          </Text>

          <View style={styles.actionStack}>
            <Pressable
              onPress={onPressOpenLinkModal}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="search-outline" size={17} color="#1d4ed8" />
              <Text style={styles.secondaryBtnText}>
                Tìm &amp; Liên kết hồ sơ đã có
              </Text>
            </Pressable>

            <Pressable
              onPress={onPressOpenCreateModal}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="person-add-outline" size={17} color="#ffffff" />
              <Text style={styles.primaryBtnText}>
                Khai báo hồ sơ bệnh nhân mới
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          {/* Card 1: Định danh bệnh nhân + nút Chỉnh sửa */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.avatarBox}>
                <Text style={styles.avatarInitial}>
                  {patient.fullName
                    ? patient.fullName.charAt(0).toUpperCase()
                    : 'B'}
                </Text>
              </View>
              <View style={styles.heroInfo}>
                <Text style={styles.patientName}>{patient.fullName}</Text>
                <View style={styles.badgeRow}>
                  <View style={styles.verifiedBadge}>
                    <Ionicons
                      name="shield-checkmark"
                      size={12}
                      color="#059669"
                    />
                    <Text style={styles.verifiedBadgeText}>Hồ sơ chính chủ</Text>
                  </View>
                  <View style={styles.patientCodePill}>
                    <Text style={styles.patientCodeText}>
                      {patient.patientCode || 'Chưa cấp mã'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <Pressable
              onPress={() => onPressOpenEditModal(patient)}
              style={({ pressed }) => [
                styles.editProfileBtn,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="create-outline" size={16} color="#1d4ed8" />
              <Text style={styles.editProfileBtnText}>
                Chỉnh sửa thông tin hồ sơ
              </Text>
            </Pressable>
          </View>

          {/* Card 2: Thông tin cá nhân */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionHeading}>THÔNG TIN CÁ NHÂN</Text>
            <InfoRow
              icon="calendar-outline"
              label="Ngày sinh"
              value={formatDateForDisplay(patient.dateOfBirth)}
            />
            <InfoRow
              icon="person-outline"
              label="Giới tính"
              value={mapGenderLabel(patient.gender)}
            />
            <InfoRow
              icon="flag-outline"
              label="Dân tộc"
              value={patient.ethnicity || 'Chưa cập nhật'}
              isLast
            />
          </View>

          {/* Card 3: Giấy tờ định danh & BHYT */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionHeading}>
              GIẤY TỜ ĐỊNH DANH &amp; BHYT
            </Text>
            <InfoRow
              icon="card-outline"
              label="Số CCCD / CMND"
              value={patient.identityNumber || 'Chưa cập nhật'}
              highlight={Boolean(patient.identityNumber)}
            />
            <InfoRow
              icon="medkit-outline"
              label="Mã thẻ BHYT"
              value={patient.insuranceNumber || 'Chưa cập nhật'}
              highlight={Boolean(patient.insuranceNumber)}
              isLast
            />
          </View>

          {/* Card 4: Liên hệ & Nơi cư trú */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionHeading}>LIÊN HỆ &amp; NƠI CƯ TRÚ</Text>
            <InfoRow
              icon="call-outline"
              label="Số điện thoại"
              value={patient.phoneNumber || 'Chưa cập nhật'}
            />
            <InfoRow
              icon="mail-outline"
              label="Email"
              value={patient.email || 'Chưa cập nhật'}
            />
            <InfoRow
              icon="location-outline"
              label="Địa chỉ"
              value={patient.address || 'Chưa cập nhật'}
              isLast
            />
          </View>
        </>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  pressed: {
    opacity: 0.8,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#fef2f2',
    borderRadius: 16,
    borderWidth: 1,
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
    borderRadius: 8,
  },
  retryPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#b91c1c',
  },
  suggestionCard: {
    backgroundColor: '#eff6ff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#93c5fd',
    gap: 10,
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
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  suggestionBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1d4ed8',
  },
  codePill: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  codePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  suggestionName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  suggestionMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestionMetaText: {
    fontSize: 12.5,
    color: '#334155',
    fontWeight: '600',
  },
  centerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 28,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.12)',
    alignItems: 'center',
    gap: 10,
  },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
  },
  actionStack: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  primaryBtn: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#1d4ed8',
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#eff6ff',
    borderWidth: 1.2,
    borderColor: '#93c5fd',
    borderRadius: 12,
  },
  secondaryBtnText: {
    color: '#1d4ed8',
    fontSize: 14,
    fontWeight: '700',
  },
  emeraldBtn: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#059669',
    borderRadius: 12,
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.12)',
    gap: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarBox: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: '#1d4ed8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
  },
  heroInfo: {
    flex: 1,
    gap: 6,
  },
  patientName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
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
    borderRadius: 8,
  },
  verifiedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  patientCodePill: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  patientCodeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1d4ed8',
  },
  editProfileBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    borderWidth: 1.2,
    borderColor: '#bfdbfe',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  editProfileBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.12)',
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    gap: 12,
  },
  infoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15, 23, 42, 0.07)',
  },
  infoRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  rowIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  rowValue: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'right',
  },
  rowValueHighlight: {
    color: '#1d4ed8',
  },
});
