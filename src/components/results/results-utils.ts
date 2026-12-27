import { Alert, Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { getAvatarUrl } from '@/services/api';
import type { DiagnosticResultRow } from '@/services/results.service';

export type ResultCategory = 'all' | 'lab' | 'prescription';

export function resolveFileUrl(rawUrl?: string | null): string | null {
    if (!rawUrl || !rawUrl.trim()) return null;
    return getAvatarUrl(rawUrl.trim()) || null;
}

export async function openMedicalDocument(
    rawUrl: string | null | undefined,
    title: string
): Promise<void> {
    const resolved = resolveFileUrl(rawUrl);
    if (!resolved) {
        Alert.alert(
            'Chưa có tệp PDF',
            `Tài liệu "${title}" hiện chưa được xuất file PDF trên hệ thống. Bạn có thể xem chi tiết kết quả trực tiếp trên màn hình.`
        );
        return;
    }

    // Android Chrome Custom Tabs downloads raw .pdf URLs; use Google viewer for public https PDFs so users view inline.
    const isPublicHttpsPdf =
        /^https:\/\//i.test(resolved) &&
        /\.pdf(\?|$)/i.test(resolved) &&
        !/^https:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.)/i.test(resolved);
    const targetUrl =
        Platform.OS === 'android' && isPublicHttpsPdf
            ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(resolved)}`
            : resolved;

    try {
        await WebBrowser.openBrowserAsync(targetUrl);
    } catch {
        try {
            const supported = await Linking.canOpenURL(targetUrl);
            if (supported) {
                await Linking.openURL(targetUrl);
            } else {
                Alert.alert('Không thể mở tài liệu', 'Thiết bị không hỗ trợ mở đường dẫn này.');
            }
        } catch {
            Alert.alert('Lỗi mở tài liệu', 'Không thể tải tài liệu vào lúc này. Vui lòng thử lại sau.');
        }
    }
}

export function classifyDiagnosticRow(row: DiagnosticResultRow): 'ecg' | 'xray' | 'lab' | 'echo' {
    const modality = (row.modality || '').toLowerCase();
    const kind = (row.resultKind || '').toLowerCase();
    const name = (row.serviceName || '').toLowerCase();

    if (
        modality.includes('ecg') ||
        kind === 'waveform' ||
        name.includes('điện tâm đồ') ||
        name.includes('điện tim')
    ) {
        return 'ecg';
    }

    if (
        modality.includes('xray') ||
        modality.includes('x-ray') ||
        name.includes('x-quang') ||
        name.includes('x quang') ||
        name.includes('x-ray') ||
        name.includes('xray')
    ) {
        return 'xray';
    }

    if (
        modality.includes('echo') ||
        modality.includes('ultrasound') ||
        modality.includes('imaging') ||
        kind === 'image_report' ||
        name.includes('siêu âm') ||
        name.includes('ct ') ||
        name.includes('mri')
    ) {
        return 'echo';
    }

    return 'lab';
}

export function formatDateTimeVi(iso?: string | null): string {
    if (!iso) return 'Chưa cập nhật';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    const hh = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} • ${hh}:${min}`;
}

export function formatShortDateVi(iso?: string | null): string {
    if (!iso) return '--/--/----';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
}

export function getEncounterStatusMeta(status?: string): {
    label: string;
    bg: string;
    color: string;
} {
    switch ((status || '').toLowerCase()) {
        case 'finished':
            return { label: 'Hoàn tất', bg: '#dcfce7', color: '#15803d' };
        case 'awaiting_review':
            return { label: 'Chờ kết luận', bg: '#dbeafe', color: '#1d4ed8' };
        case 'awaiting_diagnostics':
        case 'diagnostics_in_progress':
            return { label: 'Đang làm CLS', bg: '#fef3c7', color: '#b45309' };
        case 'in_progress':
        case 'waiting_for_doctor':
            return { label: 'Đang khám', bg: '#e0f2fe', color: '#0369a1' };
        case 'cancelled':
            return { label: 'Đã huỷ', bg: '#fee2e2', color: '#b91c1c' };
        default:
            return { label: 'Đã tiếp nhận', bg: '#f1f5f9', color: '#475569' };
    }
}

export function getPrescriptionStatusMeta(status?: string): {
    label: string;
    bg: string;
    color: string;
} {
    switch ((status || '').toLowerCase()) {
        case 'signed':
            return { label: 'Đã ký số', bg: '#dcfce7', color: '#15803d' };
        case 'cancelled':
            return { label: 'Đã huỷ', bg: '#fee2e2', color: '#b91c1c' };
        default:
            return { label: 'Bản nháp', bg: '#fef3c7', color: '#b45309' };
    }
}

export function getSeverityMeta(severity?: string | null): {
    label: string;
    bg: string;
    color: string;
} {
    switch ((severity || '').toLowerCase()) {
        case 'critical':
            return { label: 'Nguy kịch', bg: '#fee2e2', color: '#b91c1c' };
        case 'high':
            return { label: 'Cao', bg: '#ffedd5', color: '#c2410c' };
        case 'medium':
            return { label: 'Trung bình', bg: '#fef3c7', color: '#b45309' };
        default:
            return { label: 'Nhẹ', bg: '#f1f5f9', color: '#475569' };
    }
}
