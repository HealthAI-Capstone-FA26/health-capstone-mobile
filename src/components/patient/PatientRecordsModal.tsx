import React, { useEffect, useState, useCallback, memo } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  patientRecordsService,
  type PatientRecordFeature,
  type ConsentRecord,
  type InvoiceRecord,
  type PatientAllergyRecord,
  type PatientMedicalHistoryRecord,
} from '@/services/patient-records.service';
import {
  formatShortDateVi,
  openMedicalDocument,
} from '@/components/results/results-utils';

interface PatientRecordsModalProps {
  visible: boolean;
  feature: PatientRecordFeature | null;
  patientId?: string | null;
  patientName?: string;
  onClose: () => void;
}

const FEATURE_META: Record<
  PatientRecordFeature,
  {
    title: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    iconBg: string;
    iconColor: string;
    emptyText: string;
  }
> = {
  consents: {
    title: 'Đồng thuận y tế',
    subtitle: 'Phiếu đồng ý khám & chia sẻ dữ liệu',
    icon: 'shield-checkmark',
    iconBg: '#E6F1FC',
    iconColor: '#005284',
    emptyText: 'Chưa ghi nhận phiếu đồng thuận y tế nào.',
  },
  invoices: {
    title: 'Hóa đơn & Thanh toán',
    subtitle: 'Lịch sử hóa đơn khám và cận lâm sàng',
    icon: 'receipt',
    iconBg: '#E6F7EE',
    iconColor: '#0F9D58',
    emptyText: 'Chưa có hóa đơn nào gắn với hồ sơ của bạn.',
  },
  patient_allergies: {
    title: 'Dị ứng',
    subtitle: 'Danh sách dị ứng thuốc, thực phẩm & dị nguyên',
    icon: 'medkit',
    iconBg: '#FFF0F3',
    iconColor: '#E11D48',
    emptyText: 'Chưa ghi nhận tiền sử dị ứng nào.',
  },
  patient_medical_history: {
    title: 'Tiền sử bệnh án',
    subtitle: 'Các bệnh lý nền và tiền sử điều trị',
    icon: 'fitness',
    iconBg: '#F3EEFF',
    iconColor: '#6D28D9',
    emptyText: 'Chưa ghi nhận tiền sử bệnh án nào.',
  },
};

const getConsentPolicyLabel = (c: ConsentRecord): string => {
  const type = (c.policy?.policyType || c.policyType || c.consentType || '').toLowerCase();
  if (type === 'ai_assisted_analysis') return 'Đồng ý phân tích hỗ trợ AI';
  if (type === 'ai_model_training') return 'Đồng ý dữ liệu huấn luyện AI';
  return c.policy?.title || c.policy?.policyCode || 'Phiếu đồng ý khám';
};

const getInvoiceStatusMeta = (status?: string) => {
  switch ((status || '').toLowerCase()) {
    case 'paid':
      return { label: 'Đã thanh toán', bg: '#dcfce7', color: '#15803d' };
    case 'cancelled':
    case 'void':
      return { label: 'Đã hủy', bg: '#ffe4e6', color: '#be123c' };
    default:
      return { label: 'Chờ thanh toán', bg: '#fef3c7', color: '#b45309' };
  }
};

const getSeverityMeta = (severity?: string) => {
  switch ((severity || '').toLowerCase()) {
    case 'severe':
    case 'high':
    case 'life_threatening':
      return { label: 'Nặng', bg: '#ffe4e6', color: '#be123c' };
    case 'moderate':
    case 'medium':
      return { label: 'Trung bình', bg: '#fef3c7', color: '#b45309' };
    default:
      return { label: 'Nhẹ', bg: '#e0f2fe', color: '#0369a1' };
  }
};

const getHistoryStatusMeta = (status?: string) => {
  switch ((status || '').toLowerCase()) {
    case 'resolved':
      return { label: 'Đã khỏi', bg: '#dcfce7', color: '#15803d' };
    case 'inactive':
      return { label: 'Không hoạt động', bg: '#f1f5f9', color: '#475569' };
    default:
      return { label: 'Đang theo dõi', bg: '#e0f2fe', color: '#0369a1' };
  }
};

export const PatientRecordsModal = memo(function PatientRecordsModal({
  visible,
  feature,
  patientId,
  patientName,
  onClose,
}: PatientRecordsModalProps) {
  const [items, setItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [openingPdfId, setOpeningPdfId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!feature) return;
    if (!patientId) {
      setItems([]);
      setErrorMsg('Tài khoản của bạn chưa liên kết hồ sơ bệnh nhân.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      let data: any[] = [];
      if (feature === 'consents') {
        data = await patientRecordsService.getConsents(patientId);
      } else if (feature === 'invoices') {
        data = await patientRecordsService.getInvoices(patientId);
      } else if (feature === 'patient_allergies') {
        data = await patientRecordsService.getAllergies(patientId);
      } else if (feature === 'patient_medical_history') {
        data = await patientRecordsService.getMedicalHistory(patientId);
      }
      setItems(data);
    } catch (err: any) {
      if (err?.status === 403) {
        setErrorMsg(
          'Tài khoản bệnh nhân hiện chưa được cấp quyền xem trực tiếp mục này từ máy chủ.'
        );
      } else {
        setErrorMsg(err?.message || 'Không thể tải dữ liệu lúc này.');
      }
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [feature, patientId]);

  useEffect(() => {
    if (visible && feature) {
      loadData();
    }
  }, [visible, feature, loadData]);

  const handleOpenInvoicePdf = async (inv: InvoiceRecord) => {
    setOpeningPdfId(inv.invoiceId);
    try {
      const pdfUrl =
        inv.pdfUrl || (await patientRecordsService.getInvoicePdfUrl(inv.invoiceId));
      await openMedicalDocument(pdfUrl, `Hóa đơn ${inv.invoiceCode}`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể mở tệp PDF hóa đơn.');
    } finally {
      setOpeningPdfId(null);
    }
  };

  if (!feature) return null;
  const meta = FEATURE_META[feature];

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={styles.dialogCard}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerIconBox, { backgroundColor: meta.iconBg }]}>
                <Ionicons name={meta.icon} size={18} color={meta.iconColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle}>{meta.title}</Text>
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {patientName ? `${patientName} • ${meta.subtitle}` : meta.subtitle}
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

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {isLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="small" color="#005284" />
                <Text style={styles.stateText}>Đang tải dữ liệu...</Text>
              </View>
            ) : errorMsg ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color="#dc2626" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : items.length === 0 ? (
              <View style={styles.centerBox}>
                <View style={[styles.emptyIconBox, { backgroundColor: meta.iconBg }]}>
                  <Ionicons name={meta.icon} size={24} color={meta.iconColor} />
                </View>
                <Text style={styles.stateText}>{meta.emptyText}</Text>
              </View>
            ) : (
              items.map((raw, idx) => {
                if (feature === 'consents') {
                  const c = raw as ConsentRecord;
                  const revoked = Boolean(c.revokedAt || c.status === 'revoked');
                  const expired =
                    !revoked &&
                    (c.status === 'expired' ||
                      (c.expiresAt ? new Date(c.expiresAt).getTime() < Date.now() : false));
                  const statusBadge = revoked
                    ? { label: 'Đã thu hồi', bg: '#ffe4e6', color: '#be123c' }
                    : expired
                      ? { label: 'Hết hạn', bg: '#f1f5f9', color: '#475569' }
                      : { label: 'Đã đồng ý', bg: '#dcfce7', color: '#15803d' };
                  const rawSigner = c.witnessedByUser?.fullName?.trim() || '';
                  const rawEmail = c.witnessedByUser?.email?.trim() || '';
                  const isEmailOnly = Boolean(rawSigner && rawSigner.includes('@') && !rawEmail);
                  const signerName = isEmailOnly ? '' : rawSigner;
                  const signerEmail = rawEmail || (isEmailOnly ? rawSigner : '');

                  return (
                    <View key={c.consentId || idx} style={styles.itemCard}>
                      <View style={styles.itemTopRow}>
                        <Text style={styles.itemTitle} numberOfLines={2}>
                          {getConsentPolicyLabel(c)}
                        </Text>
                        <View style={[styles.pill, { backgroundColor: statusBadge.bg }]}>
                          <Text style={[styles.pillText, { color: statusBadge.color }]}>
                            {statusBadge.label}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.consentDateRow}>
                        <Text style={styles.itemMeta}>
                          Bắt đầu:{' '}
                          <Text style={styles.metaStrong}>
                            {formatShortDateVi(c.signedAt || c.acceptedAt || c.createdAt)}
                          </Text>
                        </Text>
                        <Text style={styles.itemMeta}>
                          Kết thúc:{' '}
                          <Text style={styles.metaStrong}>
                            {c.expiresAt ? formatShortDateVi(c.expiresAt) : 'Không thời hạn'}
                          </Text>
                        </Text>
                      </View>

                      <View style={styles.signerRow}>
                        <Text style={styles.itemMeta} numberOfLines={1}>
                          Người ký:{' '}
                          {signerName ? (
                            <Text style={styles.metaStrong}>{signerName}</Text>
                          ) : signerEmail ? (
                            <Text style={styles.signerEmailText}>{signerEmail}</Text>
                          ) : (
                            <Text style={styles.metaStrong}>Nhân viên tiếp đón</Text>
                          )}
                        </Text>
                        {signerName && signerEmail && signerEmail !== signerName ? (
                          <Text style={styles.signerEmailText} numberOfLines={1}>
                            {signerEmail}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                }

                if (feature === 'invoices') {
                  const inv = raw as InvoiceRecord;
                  const st = getInvoiceStatusMeta(inv.status);
                  return (
                    <View key={inv.invoiceId || idx} style={styles.itemCard}>
                      <View style={styles.itemTopRow}>
                        <Text style={styles.itemTitle}>#{inv.invoiceCode}</Text>
                        <View style={[styles.pill, { backgroundColor: st.bg }]}>
                          <Text style={[styles.pillText, { color: st.color }]}>
                            {st.label}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.invoiceRow}>
                        <Text style={styles.itemMeta}>
                          Ngày lập: {formatShortDateVi(inv.issuedAt || inv.createdAt)}
                        </Text>
                        <Text style={styles.amountText}>
                          {Number(inv.totalAmount || 0).toLocaleString('vi-VN')} đ
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleOpenInvoicePdf(inv)}
                        disabled={openingPdfId === inv.invoiceId}
                        style={({ pressed }) => [
                          styles.pdfBtn,
                          pressed && styles.pressed,
                        ]}
                      >
                        {openingPdfId === inv.invoiceId ? (
                          <ActivityIndicator size="small" color="#005284" />
                        ) : (
                          <>
                            <Ionicons name="open-outline" size={14} color="#005284" />
                            <Text style={styles.pdfBtnText}>Xem hóa đơn</Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  );
                }

                if (feature === 'patient_allergies') {
                  const al = raw as PatientAllergyRecord;
                  const sev = getSeverityMeta(al.severity);
                  return (
                    <View key={al.allergyId || idx} style={styles.itemCard}>
                      <View style={styles.itemTopRow}>
                        <Text style={styles.itemTitle}>
                          {al.allergenName || al.substance || 'Dị nguyên'}
                        </Text>
                        <View style={[styles.pill, { backgroundColor: sev.bg }]}>
                          <Text style={[styles.pillText, { color: sev.color }]}>
                            Mức độ: {sev.label}
                          </Text>
                        </View>
                      </View>
                      {al.reaction ? (
                        <Text style={styles.itemBody}>Phản ứng: {al.reaction}</Text>
                      ) : null}
                      {al.notes ? (
                        <Text style={styles.itemMeta}>Ghi chú: {al.notes}</Text>
                      ) : null}
                    </View>
                  );
                }

                const mh = raw as PatientMedicalHistoryRecord;
                const st = getHistoryStatusMeta(mh.status);
                return (
                  <View
                    key={mh.historyId || mh.medicalHistoryId || idx}
                    style={styles.itemCard}
                  >
                    <View style={styles.itemTopRow}>
                      <Text style={styles.itemTitle}>
                        {mh.conditionName || mh.diseaseName || 'Tiền sử bệnh'}
                      </Text>
                      <View style={[styles.pill, { backgroundColor: st.bg }]}>
                        <Text style={[styles.pillText, { color: st.color }]}>
                          {st.label}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.itemMeta}>
                      {mh.icdCode ? `ICD: ${mh.icdCode} • ` : ''}
                      Ghi nhận: {formatShortDateVi(mh.diagnosedDate || mh.onsetDate || mh.createdAt)}
                    </Text>
                    {mh.notes ? <Text style={styles.itemBody}>{mh.notes}</Text> : null}
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.doneBtn, pressed && styles.pressed]}
            >
              <Text style={styles.doneBtnText}>Đóng</Text>
            </Pressable>
          </View>
        </View>
      </View>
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
    maxHeight: '80%',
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
    padding: 14,
    gap: 10,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    gap: 10,
  },
  emptyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#E6F1FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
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
    fontSize: 12.5,
    lineHeight: 18,
    color: '#b91c1c',
  },
  itemCard: {
    backgroundColor: '#F7F9FF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  itemMeta: {
    fontSize: 12,
    color: '#64748b',
  },
  metaStrong: {
    fontWeight: '700',
    color: '#0f172a',
  },
  consentDateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  signerRow: {
    gap: 1,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  signerEmailText: {
    fontSize: 11,
    color: '#64748b',
  },
  itemBody: {
    fontSize: 12.5,
    color: '#334155',
    lineHeight: 18,
  },
  invoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  amountText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#005284',
  },
  pdfBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E6F1FC',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 2,
  },
  pdfBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005284',
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  doneBtn: {
    height: 42,
    borderRadius: 12,
    backgroundColor: '#005284',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#ffffff',
  },
});
