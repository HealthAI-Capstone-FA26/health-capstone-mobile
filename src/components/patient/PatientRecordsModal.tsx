import React, { useEffect, useState, useCallback, memo } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  patientRecordsService,
  parseAllergyText,
  serializeAllergyGroups,
  type AllergyGroupKey,
  type AllergyGroups,
  type MedicalHistoryType,
  type MedicalHistoryStatus,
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
import { isoToDmyDate, dmyToIsoDate } from './patient-utils';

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

const ALLERGY_GROUP_LIST: {
  key: AllergyGroupKey;
  label: string;
  placeholder: string;
  bg: string;
  color: string;
}[] = [
  { key: 'DRUG', label: 'Thuốc', placeholder: 'VD: Penicillin, Aspirin...', bg: '#FFF0F3', color: '#BE123C' },
  { key: 'FOOD', label: 'Thực phẩm', placeholder: 'VD: Tôm, cua, đậu phộng...', bg: '#FEF3C7', color: '#B45309' },
  { key: 'ENVIRONMENT', label: 'Môi trường', placeholder: 'VD: Phấn hoa, lông mèo...', bg: '#E0F2FE', color: '#0369A1' },
  { key: 'OTHER', label: 'Khác', placeholder: 'VD: Cao su, hóa chất...', bg: '#F3EEFF', color: '#6D28D9' },
];

const EMPTY_ALLERGY_GROUPS = (): AllergyGroups => ({
  DRUG: [],
  FOOD: [],
  ENVIRONMENT: [],
  OTHER: [],
});

const HISTORY_TYPE_LIST: {
  key: MedicalHistoryType;
  label: string;
  bg: string;
  color: string;
}[] = [
  { key: 'chronic_disease', label: 'Bệnh mạn tính', bg: '#F3EEFF', color: '#6D28D9' },
  { key: 'cardiac_procedure', label: 'Can thiệp tim mạch', bg: '#FFF0F3', color: '#BE123C' },
  { key: 'surgery', label: 'Phẫu thuật', bg: '#E0F2FE', color: '#0369A1' },
  { key: 'family_history', label: 'Tiền sử gia đình', bg: '#FEF3C7', color: '#B45309' },
  { key: 'risk_factor', label: 'Yếu tố nguy cơ', bg: '#E6F7EE', color: '#0F9D58' },
];

const HISTORY_STATUS_LIST: { key: MedicalHistoryStatus; label: string }[] = [
  { key: 'active', label: 'Đang theo dõi' },
  { key: 'resolved', label: 'Đã khỏi' },
  { key: 'inactive', label: 'Không hoạt động' },
];

const getHistoryTypeMeta = (type?: string) =>
  HISTORY_TYPE_LIST.find((t) => t.key === type) || {
    key: 'chronic_disease' as MedicalHistoryType,
    label: 'Bệnh nền',
    bg: '#f1f5f9',
    color: '#475569',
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

  // Allergy add / edit inline state
  const [allergyEditorMode, setAllergyEditorMode] = useState<'create' | 'edit' | null>(null);
  const [editingAllergyId, setEditingAllergyId] = useState<string | null>(null);
  const [draftGroups, setDraftGroups] = useState<AllergyGroups>(EMPTY_ALLERGY_GROUPS);
  const [selectedGroup, setSelectedGroup] = useState<AllergyGroupKey>('DRUG');
  const [draftInput, setDraftInput] = useState('');
  const [isSavingAllergy, setIsSavingAllergy] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  // Medical history add / edit inline state
  const [historyEditorMode, setHistoryEditorMode] = useState<'create' | 'edit' | null>(null);
  const [editingHistoryId, setEditingHistoryId] = useState<string | null>(null);
  const [historyType, setHistoryType] = useState<MedicalHistoryType>('chronic_disease');
  const [conditionName, setConditionName] = useState('');
  const [onsetDate, setOnsetDate] = useState('');
  const [historyNotes, setHistoryNotes] = useState('');
  const [historyStatus, setHistoryStatus] = useState<MedicalHistoryStatus>('active');
  const [isSavingHistory, setIsSavingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const resetAllergyEditor = useCallback(() => {
    setAllergyEditorMode(null);
    setEditingAllergyId(null);
    setDraftGroups(EMPTY_ALLERGY_GROUPS());
    setSelectedGroup('DRUG');
    setDraftInput('');
    setEditorError(null);
  }, []);

  const resetHistoryEditor = useCallback(() => {
    setHistoryEditorMode(null);
    setEditingHistoryId(null);
    setHistoryType('chronic_disease');
    setConditionName('');
    setOnsetDate('');
    setHistoryNotes('');
    setHistoryStatus('active');
    setHistoryError(null);
  }, []);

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
      resetAllergyEditor();
      resetHistoryEditor();
      loadData();
    }
  }, [visible, feature, loadData, resetAllergyEditor, resetHistoryEditor]);

  const openCreateHistory = () => {
    setHistoryEditorMode('create');
    setEditingHistoryId(null);
    setHistoryType('chronic_disease');
    setConditionName('');
    setOnsetDate('');
    setHistoryNotes('');
    setHistoryStatus('active');
    setHistoryError(null);
  };

  const openEditHistory = (record: PatientMedicalHistoryRecord) => {
    const id = record.historyId || record.medicalHistoryId || null;
    if (!id) return;
    const validType = HISTORY_TYPE_LIST.some((t) => t.key === record.historyType)
      ? (record.historyType as MedicalHistoryType)
      : 'chronic_disease';
    const validStatus = HISTORY_STATUS_LIST.some((s) => s.key === record.status)
      ? (record.status as MedicalHistoryStatus)
      : 'active';
    setHistoryEditorMode('edit');
    setEditingHistoryId(id);
    setHistoryType(validType);
    setConditionName(record.conditionName || record.diseaseName || '');
    setOnsetDate(isoToDmyDate(record.onsetDate));
    setHistoryNotes(record.notes || '');
    setHistoryStatus(validStatus);
    setHistoryError(null);
  };

  const handleSaveHistory = async () => {
    if (!patientId) return;
    const cleanName = conditionName.trim();
    if (!cleanName) {
      setHistoryError('Vui lòng nhập tên bệnh lý hoặc tiền sử.');
      return;
    }

    const cleanDate = onsetDate.trim();
    const isoOnsetDate = cleanDate ? dmyToIsoDate(cleanDate) : null;
    if (cleanDate && !isoOnsetDate) {
      setHistoryError('Ngày phát hiện cần đúng định dạng DD-MM-YYYY (VD: 15-05-2022).');
      return;
    }

    setIsSavingHistory(true);
    setHistoryError(null);
    try {
      if (historyEditorMode === 'edit' && editingHistoryId) {
        await patientRecordsService.updateMedicalHistory(patientId, editingHistoryId, {
          historyType,
          conditionName: cleanName,
          onsetDate: isoOnsetDate || null,
          notes: historyNotes.trim() || null,
          status: historyStatus,
        });
      } else {
        await patientRecordsService.createMedicalHistory(patientId, {
          historyType,
          conditionName: cleanName,
          ...(isoOnsetDate ? { onsetDate: isoOnsetDate } : {}),
          ...(historyNotes.trim() ? { notes: historyNotes.trim() } : {}),
        });
      }
      resetHistoryEditor();
      await loadData();
    } catch (err: any) {
      if (err?.status === 403) {
        setHistoryError('Tài khoản hiện chưa được máy chủ cấp quyền thêm/sửa tiền sử bệnh.');
      } else {
        setHistoryError(err?.message || 'Không thể lưu tiền sử bệnh lúc này.');
      }
    } finally {
      setIsSavingHistory(false);
    }
  };

  const openCreateAllergy = () => {
    setAllergyEditorMode('create');
    setEditingAllergyId(null);
    setDraftGroups(EMPTY_ALLERGY_GROUPS());
    setSelectedGroup('DRUG');
    setDraftInput('');
    setEditorError(null);
  };

  const openEditAllergy = (record: PatientAllergyRecord) => {
    const parsed = parseAllergyText(
      record.allergyText || record.allergenName || record.substance || ''
    );
    setAllergyEditorMode('edit');
    setEditingAllergyId(record.allergyId);
    setDraftGroups(parsed);
    const firstNonEmpty = ALLERGY_GROUP_LIST.find((g) => parsed[g.key].length > 0)?.key || 'DRUG';
    setSelectedGroup(firstNonEmpty);
    setDraftInput('');
    setEditorError(null);
  };

  const mergeInputIntoGroups = (base: AllergyGroups, group: AllergyGroupKey, raw: string): AllergyGroups => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return base;
    const nextList = [...base[group]];
    for (const part of parts) {
      if (!nextList.some((x) => x.toLowerCase() === part.toLowerCase())) {
        nextList.push(part);
      }
    }
    return { ...base, [group]: nextList };
  };

  const handleAddAllergyChip = () => {
    if (!draftInput.trim()) return;
    setDraftGroups((prev) => mergeInputIntoGroups(prev, selectedGroup, draftInput));
    setDraftInput('');
    setEditorError(null);
  };

  const handleRemoveAllergyChip = (group: AllergyGroupKey, value: string) => {
    setDraftGroups((prev) => ({
      ...prev,
      [group]: prev[group].filter((x) => x !== value),
    }));
  };

  const handleSaveAllergy = async () => {
    if (!patientId) return;
    const merged = mergeInputIntoGroups(draftGroups, selectedGroup, draftInput);
    const serialized = serializeAllergyGroups(merged);
    if (!serialized) {
      setEditorError('Vui lòng nhập ít nhất một dị ứng trước khi lưu.');
      return;
    }

    setIsSavingAllergy(true);
    setEditorError(null);
    try {
      if (allergyEditorMode === 'edit' && editingAllergyId) {
        await patientRecordsService.updateAllergy(patientId, editingAllergyId, serialized);
      } else {
        await patientRecordsService.createAllergy(patientId, serialized);
      }
      resetAllergyEditor();
      await loadData();
    } catch (err: any) {
      if (err?.status === 403) {
        setEditorError('Tài khoản hiện chưa được máy chủ cấp quyền thêm/sửa dị ứng.');
      } else {
        setEditorError(err?.message || 'Không thể lưu thông tin dị ứng lúc này.');
      }
    } finally {
      setIsSavingAllergy(false);
    }
  };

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
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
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
            keyboardShouldPersistTaps="handled"
          >
            {feature === 'patient_allergies' && allergyEditorMode ? (
              <View style={styles.editorBox}>
                <Text style={styles.editorTitle}>
                  {allergyEditorMode === 'edit' ? 'Cập nhật dị ứng' : 'Thêm dị ứng mới'}
                </Text>

                <View style={styles.groupChipsRow}>
                  {ALLERGY_GROUP_LIST.map((g) => {
                    const active = selectedGroup === g.key;
                    return (
                      <Pressable
                        key={g.key}
                        onPress={() => setSelectedGroup(g.key)}
                        style={[
                          styles.groupTab,
                          active && { backgroundColor: g.bg, borderColor: g.color },
                        ]}
                      >
                        <Text
                          style={[
                            styles.groupTabText,
                            active && { color: g.color, fontWeight: '800' },
                          ]}
                        >
                          {g.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.textInput}
                    value={draftInput}
                    onChangeText={(t) => {
                      setDraftInput(t);
                      if (editorError) setEditorError(null);
                    }}
                    placeholder={
                      ALLERGY_GROUP_LIST.find((g) => g.key === selectedGroup)?.placeholder ||
                      'Nhập tên dị ứng...'
                    }
                    placeholderTextColor="#94a3b8"
                    returnKeyType="done"
                    onSubmitEditing={handleAddAllergyChip}
                  />
                  <Pressable
                    onPress={handleAddAllergyChip}
                    style={({ pressed }) => [styles.addChipBtn, pressed && styles.pressed]}
                  >
                    <Ionicons name="add" size={18} color="#ffffff" />
                  </Pressable>
                </View>
                <Text style={styles.inputHint}>
                  Nhập nhiều mục ngăn cách bởi dấu phẩy (,), bấm + để thêm vào danh sách.
                </Text>

                {ALLERGY_GROUP_LIST.some((g) => draftGroups[g.key].length > 0) ? (
                  <View style={styles.draftGroupsWrap}>
                    {ALLERGY_GROUP_LIST.map((g) => {
                      const list = draftGroups[g.key];
                      if (list.length === 0) return null;
                      return (
                        <View key={g.key} style={styles.allergyGroupBlock}>
                          <Text style={[styles.allergyGroupLabel, { color: g.color }]}>
                            {g.label}
                          </Text>
                          <View style={styles.tagWrap}>
                            {list.map((tag) => (
                              <Pressable
                                key={`${g.key}-${tag}`}
                                onPress={() => handleRemoveAllergyChip(g.key, tag)}
                                style={[styles.allergyTag, { backgroundColor: g.bg }]}
                              >
                                <Text style={[styles.allergyTagText, { color: g.color }]}>
                                  {tag}
                                </Text>
                                <Ionicons name="close-circle" size={14} color={g.color} />
                              </Pressable>
                            ))}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                {editorError ? (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle" size={16} color="#dc2626" />
                    <Text style={styles.errorText}>{editorError}</Text>
                  </View>
                ) : null}
              </View>
            ) : feature === 'patient_medical_history' && historyEditorMode ? (
              <View style={styles.editorBox}>
                <Text style={styles.editorTitle}>
                  {historyEditorMode === 'edit' ? 'Cập nhật tiền sử bệnh' : 'Thêm tiền sử bệnh nền'}
                </Text>

                <Text style={styles.fieldLabel}>Phân loại</Text>
                <View style={styles.groupChipsRow}>
                  {HISTORY_TYPE_LIST.map((t) => {
                    const active = historyType === t.key;
                    return (
                      <Pressable
                        key={t.key}
                        onPress={() => setHistoryType(t.key)}
                        style={[
                          styles.groupTab,
                          active && { backgroundColor: t.bg, borderColor: t.color },
                        ]}
                      >
                        <Text
                          style={[
                            styles.groupTabText,
                            active && { color: t.color, fontWeight: '800' },
                          ]}
                        >
                          {t.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>Tên bệnh lý / tiền sử *</Text>
                <TextInput
                  style={styles.textInput}
                  value={conditionName}
                  onChangeText={(t) => {
                    setConditionName(t);
                    if (historyError) setHistoryError(null);
                  }}
                  placeholder="VD: Tăng huyết áp, Đái tháo đường type 2..."
                  placeholderTextColor="#94a3b8"
                />

                <Text style={styles.fieldLabel}>Ngày phát hiện (tùy chọn)</Text>
                <TextInput
                  style={styles.textInput}
                  value={onsetDate}
                  onChangeText={(t) => {
                    setOnsetDate(t);
                    if (historyError) setHistoryError(null);
                  }}
                  placeholder="DD-MM-YYYY (VD: 15-05-2022)"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numbers-and-punctuation"
                  maxLength={10}
                />

                <Text style={styles.fieldLabel}>Ghi chú (tùy chọn)</Text>
                <TextInput
                  style={[styles.textInput, styles.textArea]}
                  value={historyNotes}
                  onChangeText={setHistoryNotes}
                  placeholder="Thuốc đang dùng, mức độ kiểm soát..."
                  placeholderTextColor="#94a3b8"
                  multiline
                  textAlignVertical="top"
                />

                {historyEditorMode === 'edit' ? (
                  <>
                    <Text style={styles.fieldLabel}>Trạng thái theo dõi</Text>
                    <View style={styles.groupChipsRow}>
                      {HISTORY_STATUS_LIST.map((s) => {
                        const active = historyStatus === s.key;
                        const stMeta = getHistoryStatusMeta(s.key);
                        return (
                          <Pressable
                            key={s.key}
                            onPress={() => setHistoryStatus(s.key)}
                            style={[
                              styles.groupTab,
                              active && { backgroundColor: stMeta.bg, borderColor: stMeta.color },
                            ]}
                          >
                            <Text
                              style={[
                                styles.groupTabText,
                                active && { color: stMeta.color, fontWeight: '800' },
                              ]}
                            >
                              {s.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                ) : null}

                {historyError ? (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle" size={16} color="#dc2626" />
                    <Text style={styles.errorText}>{historyError}</Text>
                  </View>
                ) : null}
              </View>
            ) : isLoading ? (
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
                  const parsed = parseAllergyText(al.allergyText);
                  const hasParsedGroups = ALLERGY_GROUP_LIST.some(
                    (g) => parsed[g.key].length > 0
                  );
                  const isCurrent = idx === 0;
                  return (
                    <View key={al.allergyId || idx} style={styles.itemCard}>
                      <View style={styles.itemTopRow}>
                        <View style={styles.allergyCardHeaderLeft}>
                          <View
                            style={[
                              styles.pill,
                              { backgroundColor: isCurrent ? '#FFF0F3' : '#f1f5f9' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.pillText,
                                { color: isCurrent ? '#BE123C' : '#475569' },
                              ]}
                            >
                              {isCurrent ? 'Hiện tại' : 'Lịch sử'}
                            </Text>
                          </View>
                          <Text style={styles.itemMeta}>
                            {formatShortDateVi(al.recordedAt || al.createdAt)}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => openEditAllergy(al)}
                          style={({ pressed }) => [
                            styles.editBtn,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Ionicons name="create-outline" size={14} color="#005284" />
                          <Text style={styles.editBtnText}>Sửa</Text>
                        </Pressable>
                      </View>

                      {hasParsedGroups ? (
                        <View style={styles.draftGroupsWrap}>
                          {ALLERGY_GROUP_LIST.map((g) => {
                            const list = parsed[g.key];
                            if (list.length === 0) return null;
                            return (
                              <View key={g.key} style={styles.allergyGroupBlock}>
                                <Text style={[styles.allergyGroupLabel, { color: g.color }]}>
                                  {g.label}
                                </Text>
                                <View style={styles.tagWrap}>
                                  {list.map((tag) => (
                                    <View
                                      key={`${g.key}-${tag}`}
                                      style={[styles.allergyTag, { backgroundColor: g.bg }]}
                                    >
                                      <Text style={[styles.allergyTagText, { color: g.color }]}>
                                        {tag}
                                      </Text>
                                    </View>
                                  ))}
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      ) : (
                        <Text style={styles.itemBody}>
                          {al.allergyText || al.allergenName || al.substance || 'Chưa có chi tiết'}
                        </Text>
                      )}
                    </View>
                  );
                }

                const mh = raw as PatientMedicalHistoryRecord;
                const st = getHistoryStatusMeta(mh.status);
                const typeMeta = getHistoryTypeMeta(mh.historyType);
                return (
                  <View
                    key={mh.historyId || mh.medicalHistoryId || idx}
                    style={styles.itemCard}
                  >
                    <View style={styles.itemTopRow}>
                      <Text style={styles.itemTitle} numberOfLines={2}>
                        {mh.conditionName || mh.diseaseName || 'Tiền sử bệnh'}
                      </Text>
                      <Pressable
                        onPress={() => openEditHistory(mh)}
                        style={({ pressed }) => [
                          styles.editBtn,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Ionicons name="create-outline" size={14} color="#005284" />
                        <Text style={styles.editBtnText}>Sửa</Text>
                      </Pressable>
                    </View>
                    <View style={styles.groupChipsRow}>
                      <View style={[styles.pill, { backgroundColor: typeMeta.bg }]}>
                        <Text style={[styles.pillText, { color: typeMeta.color }]}>
                          {typeMeta.label}
                        </Text>
                      </View>
                      <View style={[styles.pill, { backgroundColor: st.bg }]}>
                        <Text style={[styles.pillText, { color: st.color }]}>
                          {st.label}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.itemMeta}>
                      {mh.onsetDate
                        ? `Phát hiện: ${formatShortDateVi(mh.onsetDate)}`
                        : `Ghi nhận: ${formatShortDateVi(mh.recordedAt || mh.diagnosedDate || mh.createdAt)}`}
                    </Text>
                    {mh.notes ? <Text style={styles.itemBody}>{mh.notes}</Text> : null}
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.footer}>
            {feature === 'patient_allergies' && allergyEditorMode ? (
              <View style={styles.footerRow}>
                <Pressable
                  onPress={resetAllergyEditor}
                  disabled={isSavingAllergy}
                  style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryBtnText}>Hủy</Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveAllergy}
                  disabled={isSavingAllergy}
                  style={({ pressed }) => [
                    styles.doneBtn,
                    styles.footerPrimaryFlex,
                    pressed && styles.pressed,
                  ]}
                >
                  {isSavingAllergy ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.doneBtnText}>
                      {allergyEditorMode === 'edit' ? 'Cập nhật' : 'Lưu dị ứng'}
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : feature === 'patient_allergies' && patientId ? (
              <View style={styles.footerRow}>
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryBtnText}>Đóng</Text>
                </Pressable>
                <Pressable
                  onPress={openCreateAllergy}
                  style={({ pressed }) => [
                    styles.doneBtn,
                    styles.footerPrimaryFlex,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons name="add-circle-outline" size={16} color="#ffffff" />
                  <Text style={styles.doneBtnText}>Thêm dị ứng</Text>
                </Pressable>
              </View>
            ) : feature === 'patient_medical_history' && historyEditorMode ? (
              <View style={styles.footerRow}>
                <Pressable
                  onPress={resetHistoryEditor}
                  disabled={isSavingHistory}
                  style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryBtnText}>Hủy</Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveHistory}
                  disabled={isSavingHistory}
                  style={({ pressed }) => [
                    styles.doneBtn,
                    styles.footerPrimaryFlex,
                    pressed && styles.pressed,
                  ]}
                >
                  {isSavingHistory ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.doneBtnText}>
                      {historyEditorMode === 'edit' ? 'Cập nhật' : 'Lưu tiền sử'}
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : feature === 'patient_medical_history' && patientId ? (
              <View style={styles.footerRow}>
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryBtnText}>Đóng</Text>
                </Pressable>
                <Pressable
                  onPress={openCreateHistory}
                  style={({ pressed }) => [
                    styles.doneBtn,
                    styles.footerPrimaryFlex,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons name="add-circle-outline" size={16} color="#ffffff" />
                  <Text style={styles.doneBtnText}>Thêm tiền sử</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [styles.doneBtn, pressed && styles.pressed]}
              >
                <Text style={styles.doneBtnText}>Đóng</Text>
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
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
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  footerPrimaryFlex: {
    flex: 1.4,
  },
  secondaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  allergyCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#E6F1FC',
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005284',
  },
  editorBox: {
    gap: 10,
  },
  editorTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginTop: 2,
  },
  textArea: {
    height: 76,
    paddingTop: 10,
  },
  groupChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  groupTab: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  groupTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: '#0f172a',
  },
  addChipBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#005284',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputHint: {
    fontSize: 11.5,
    color: '#64748b',
  },
  draftGroupsWrap: {
    gap: 8,
  },
  allergyGroupBlock: {
    gap: 4,
  },
  allergyGroupLabel: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  allergyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  allergyTagText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
