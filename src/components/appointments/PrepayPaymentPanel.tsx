import React, { useEffect, useState, useCallback, memo } from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  Alert,
  TextInput,
  StyleSheet,
} from 'react-native';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeInUp, LinearTransition, ZoomIn } from 'react-native-reanimated';
import {
  appointmentService,
  type OnlineBookingResponse,
  type PrepayQr,
  type ProofImageFile,
} from '@/services/appointment.service';

interface PrepayPaymentPanelProps {
  booking: OnlineBookingResponse;
  patientLabel?: string;
  doctorLabel?: string;
  slotLabel?: string;
  onPaymentSuccess: () => void;
  onViewAppointments: () => void;
  onReset: () => void;
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PrepayPaymentPanel = memo(function PrepayPaymentPanel({
  booking,
  patientLabel,
  doctorLabel,
  slotLabel,
  onPaymentSuccess,
  onViewAppointments,
  onReset,
}: PrepayPaymentPanelProps) {
  const [payment, setPayment] = useState<PrepayQr | null>(booking.payment ?? null);
  const [isPaid, setIsPaid] = useState(false);
  const [isCheckingPayment, setIsCheckingPayment] = useState(false);
  const [checkNotice, setCheckNotice] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isInvoiceExpired, setIsInvoiceExpired] = useState(false);
  const [hasCheckedUnpaid, setHasCheckedUnpaid] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'account' | 'description' | null>(null);

  const [showProofForm, setShowProofForm] = useState(false);
  const [proofFile, setProofFile] = useState<ProofImageFile | null>(null);
  const [proofReason, setProofReason] = useState('');
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [proofMessage, setProofMessage] = useState<string | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);

  const amount = payment?.amount ?? booking.invoice?.totalAmount ?? 0;
  const qrValue =
    payment?.type === 'payos'
      ? payment.qrCode || payment.checkoutUrl
      : payment?.type === 'static'
        ? payment.qrData
        : '';

  // shortcut: dùng qrserver render chuỗi EMVCo PayOS thành ảnh QR để không phải thêm native SVG lib; đổi sang thư viện SVG cục bộ nếu cần chạy offline
  const qrImageUri =
    payment?.type === 'static' && payment.qrImage
      ? payment.qrImage
      : qrValue
        ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(qrValue)}`
        : null;

  const paymentId = payment?.type === 'payos' ? payment.paymentId : undefined;
  const canCheckPayment = Boolean(paymentId || booking.accessToken);
  const isStaticQr = payment?.type === 'static';
  const isQrExpired = payment?.type === 'payos' && remainingSeconds === 0;
  const shouldShowProofSection =
    Boolean(booking.accessToken) && !isInvoiceExpired && (isStaticQr || isQrExpired || hasCheckedUnpaid);

  useEffect(() => {
    if (isStaticQr) {
      setShowProofForm(true);
    }
  }, [isStaticQr]);

  // Đếm ngược thời hạn mã QR PayOS
  useEffect(() => {
    if (payment?.type !== 'payos' || !payment.expiresAt) {
      setRemainingSeconds(null);
      return;
    }

    const expireMs = new Date(payment.expiresAt).getTime();
    const calcRemaining = () => Math.max(0, Math.floor((expireMs - Date.now()) / 1000));

    const initial = calcRemaining();
    setRemainingSeconds(initial);
    if (initial <= 0) return;

    const timerId = setInterval(() => {
      const next = calcRemaining();
      setRemainingSeconds(next);
      if (next <= 0) clearInterval(timerId);
    }, 1000);

    return () => clearInterval(timerId);
  }, [payment]);

  const checkIsPaidOnce = useCallback(async (): Promise<boolean> => {
    if (paymentId) {
      try {
        const res = await appointmentService.getPaymentById(paymentId);
        return res.status === 'success';
      } catch (err: any) {
        if (booking.accessToken) {
          const fallback = await appointmentService.getGuestPaymentStatus(booking.accessToken);
          return Boolean(fallback.paid);
        }
        throw err;
      }
    }
    if (booking.accessToken) {
      const res = await appointmentService.getGuestPaymentStatus(booking.accessToken);
      return Boolean(res.paid);
    }
    return false;
  }, [paymentId, booking.accessToken]);

  // Tự động kiểm tra trạng thái thanh toán mỗi 5 giây giống FE-Web
  useEffect(() => {
    if (!canCheckPayment || isPaid || isQrExpired || isInvoiceExpired || isStaticQr) return;

    let cancelled = false;
    const intervalId = setInterval(async () => {
      try {
        const paid = await checkIsPaidOnce();
        if (!cancelled && paid) {
          clearInterval(intervalId);
          setIsPaid(true);
          onPaymentSuccess();
        }
      } catch {
        // Bỏ qua lỗi mạng tạm thời trong lúc polling
      }
    }, 5000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [canCheckPayment, isPaid, isQrExpired, isInvoiceExpired, isStaticQr, checkIsPaidOnce, onPaymentSuccess]);

  const handleCheckPaymentNow = async () => {
    if (!canCheckPayment) return;
    setIsCheckingPayment(true);
    setCheckNotice(null);
    try {
      const paid = await checkIsPaidOnce();
      if (paid) {
        setIsPaid(true);
        onPaymentSuccess();
      } else {
        setHasCheckedUnpaid(true);
        setCheckNotice('Chưa nhận được xác nhận từ PayOS. Vui lòng đợi vài giây rồi thử lại.');
      }
    } catch (err: any) {
      setCheckNotice(err?.message || 'Không thể kiểm tra trạng thái thanh toán.');
    } finally {
      setIsCheckingPayment(false);
    }
  };

  const handleCopy = async (key: 'account' | 'description', value?: string | null) => {
    if (!value) return;
    try {
      await Clipboard.setStringAsync(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      Alert.alert('Lỗi', 'Không thể sao chép vào bộ nhớ tạm.');
    }
  };

  const handleOpenCheckout = async () => {
    if (payment?.type !== 'payos' || !payment.checkoutUrl) return;
    try {
      await WebBrowser.openBrowserAsync(payment.checkoutUrl);
      // Tự kiểm tra ngay khi người dùng đóng cổng PayOS quay lại app
      if (canCheckPayment && !isPaid) {
        void handleCheckPaymentNow();
      }
    } catch {
      Alert.alert('Lỗi', 'Không thể mở cổng thanh toán PayOS lúc này.');
    }
  };

  const handleRegenerateQr = async () => {
    if (!booking.accessToken && !booking.appointmentId) return;
    setIsRegenerating(true);
    setQrError(null);
    try {
      const freshQr = booking.accessToken
        ? await appointmentService.regeneratePaymentQr(booking.accessToken)
        : await appointmentService.regenerateAppointmentPaymentQr(booking.appointmentId);
      setPayment(freshQr);
      setHasCheckedUnpaid(false);
      setCheckNotice(null);
      if (freshQr.type !== 'static') {
        setShowProofForm(false);
      }
    } catch (err: any) {
      const msg = String(err?.message || '');
      const normalized = msg.toLowerCase();
      if (
        normalized.includes('30 phút') ||
        normalized.includes('quá hạn') ||
        normalized.includes('không tìm thấy lịch hẹn') ||
        normalized.includes('không tìm thấy hoá đơn') ||
        normalized.includes('không tìm thấy hóa đơn')
      ) {
        setIsInvoiceExpired(true);
        setQrError(null);
      } else {
        setQrError(msg || 'Không thể tạo lại mã QR thanh toán.');
      }
    } finally {
      setIsRegenerating(false);
    }
  };

  const handlePickProofImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      setProofFile({
        uri: asset.uri,
        name: asset.fileName || undefined,
        type: asset.mimeType || undefined,
        file: (asset as any).file,
      });
      setProofError(null);
    }
  };

  const handleUploadProof = async () => {
    if (!booking.accessToken || !proofFile) return;
    setIsUploadingProof(true);
    setProofError(null);
    setProofMessage(null);
    try {
      await appointmentService.uploadPaymentProof(booking.accessToken, proofFile, proofReason);
      setProofMessage('Đã gửi ảnh chứng từ chuyển khoản! Lễ tân sẽ kiểm tra và xác nhận lịch hẹn cho bạn.');
      setProofFile(null);
      setProofReason('');
    } catch (err: any) {
      setProofError(err?.message || 'Không thể tải ảnh chứng từ lên. Vui lòng thử lại.');
    } finally {
      setIsUploadingProof(false);
    }
  };

  const handleCancelBooking = () => {
    Alert.alert(
      'Hủy lịch hẹn này?',
      'Lịch hẹn chưa thanh toán sẽ bị hủy để bạn đặt lại khung giờ hoặc bác sĩ khác.',
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Xác nhận hủy',
          style: 'destructive',
          onPress: async () => {
            setIsCancelling(true);
            try {
              await appointmentService.cancelAppointment(
                booking.appointmentId,
                'Bệnh nhân hủy trước khi thanh toán để đặt lịch khác'
              );
              onPaymentSuccess();
              onReset();
            } catch (err: any) {
              Alert.alert('Lỗi', err?.message || 'Không thể hủy lịch hẹn.');
            } finally {
              setIsCancelling(false);
            }
          },
        },
      ]
    );
  };

  if (isPaid) {
    return (
      <Animated.View entering={FadeInUp.duration(260)} style={styles.card}>
        <Animated.View
          entering={ZoomIn.delay(80).springify().damping(14)}
          style={styles.successIconCircle}
        >
          <Ionicons name="checkmark-circle" size={44} color="#16a34a" />
        </Animated.View>
        <Text style={styles.successTitle}>THANH TOÁN &amp; ĐẶT LỊCH THÀNH CÔNG</Text>
        <Text style={styles.subtitle}>
          Mã lịch hẹn đã giữ chỗ chính thức:{' '}
          <Text style={styles.codeHighlight}>{booking.appointmentCode}</Text>
        </Text>

        <View style={styles.infoBox}>
          {patientLabel ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Bệnh nhân:</Text>
              <Text style={styles.infoVal}>{patientLabel}</Text>
            </View>
          ) : null}
          {doctorLabel ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Bác sĩ:</Text>
              <Text style={styles.infoVal}>{doctorLabel}</Text>
            </View>
          ) : null}
          {slotLabel ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Khung giờ:</Text>
              <Text style={styles.infoVal}>{slotLabel}</Text>
            </View>
          ) : null}
          <View style={[styles.infoRow, styles.infoRowDivider]}>
            <Text style={styles.infoLabel}>Trạng thái:</Text>
            <Text style={[styles.infoVal, { color: '#15803d' }]}>Đã thanh toán • Đã giữ chỗ</Text>
          </View>
        </View>

        <View style={styles.tipBox}>
          <Ionicons name="information-circle-outline" size={18} color="#005284" />
          <Text style={styles.tipText}>
            Hệ thống đã gửi hóa đơn và giấy hẹn qua email. Vui lòng có mặt trước 15 phút và mang theo CCCD để lễ tân check-in.
          </Text>
        </View>

        <View style={styles.actionStack}>
          <Pressable style={styles.primaryBtn} onPress={onViewAppointments}>
            <Text style={styles.primaryBtnText}>XEM LỊCH HẸN CỦA TÔI</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={onReset}>
            <Text style={styles.secondaryBtnText}>Đặt thêm lịch khám khác</Text>
          </Pressable>
        </View>
      </Animated.View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerCenter}>
        <View style={styles.qrHeaderIcon}>
          <Ionicons name="qr-code-outline" size={26} color="#005284" />
        </View>
        <Text style={styles.title}>THANH TOÁN ĐỂ GIỮ CHỖ LỊCH HẸN</Text>
        <Text style={styles.subtitle}>
          Mã lịch hẹn: <Text style={styles.codeHighlight}>{booking.appointmentCode}</Text>
          {booking.invoice?.invoiceCode ? ` • HĐ: ${booking.invoice.invoiceCode}` : ''}
        </Text>
        <View style={styles.pendingPill}>
          <Text style={styles.pendingPillText}>
            Chờ thanh toán (chưa giữ chỗ cho tới khi giao dịch thành công)
          </Text>
        </View>
      </View>

      {/* Tóm tắt lịch hẹn & số tiền */}
      <View style={styles.infoBox}>
        {patientLabel ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Bệnh nhân:</Text>
            <Text style={styles.infoVal}>{patientLabel}</Text>
          </View>
        ) : null}
        {doctorLabel ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Bác sĩ:</Text>
            <Text style={styles.infoVal}>{doctorLabel}</Text>
          </View>
        ) : null}
        {slotLabel ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Khung giờ:</Text>
            <Text style={styles.infoVal}>{slotLabel}</Text>
          </View>
        ) : null}
        <View style={[styles.infoRow, styles.infoRowDivider]}>
          <Text style={styles.infoLabel}>Số tiền thanh toán:</Text>
          <Text style={styles.amountText}>{Number(amount).toLocaleString('vi-VN')} đ</Text>
        </View>
      </View>

      {/* Khu vực mã QR */}
      <View style={styles.qrBox}>
        {isInvoiceExpired ? (
          <View style={styles.expiredBox}>
            <Ionicons name="alert-circle" size={38} color="#e11d48" />
            <Text style={styles.expiredTitle}>ĐƠN ĐẶT LỊCH ĐÃ QUÁ HẠN 30 PHÚT</Text>
            <Text style={styles.expiredDesc}>
              Hóa đơn thanh toán của lịch hẹn này đã hết hiệu lực và không thể tạo lại mã QR. Vui lòng đặt lại lịch khám mới.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={onReset}>
              <Text style={styles.primaryBtnText}>Đặt lịch khám mới</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {payment?.type === 'payos' && remainingSeconds !== null ? (
              <View style={styles.countdownRow}>
                <View
                  style={[
                    styles.countdownBadge,
                    remainingSeconds <= 120 ? styles.countdownBadgeWarn : null,
                  ]}
                >
                  <Ionicons
                    name="time-outline"
                    size={14}
                    color={remainingSeconds <= 120 ? '#be123c' : '#005284'}
                  />
                  <Text
                    style={[
                      styles.countdownText,
                      remainingSeconds <= 120 ? styles.countdownTextWarn : null,
                    ]}
                  >
                    {isQrExpired
                      ? 'Mã QR đã hết hạn'
                      : `Hết hạn sau ${formatCountdown(remainingSeconds)}`}
                  </Text>
                </View>

                {payment.checkoutUrl && !isQrExpired ? (
                  <Pressable style={styles.payosLinkBtn} onPress={handleOpenCheckout}>
                    <Text style={styles.payosLinkText}>Mở cổng PayOS</Text>
                    <Ionicons name="open-outline" size={13} color="#005284" />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {isStaticQr ? (
              <View style={styles.staticWarnBox}>
                <Ionicons name="warning-outline" size={16} color="#b45309" />
                <Text style={styles.staticWarnText}>
                  Cổng PayOS đang gián đoạn. Vui lòng chuyển khoản đúng nội dung bên dưới và gửi ảnh chứng từ để lễ tân xác nhận.
                </Text>
              </View>
            ) : null}

            {qrImageUri ? (
              <View style={styles.qrImageWrap}>
                <Image
                  source={{ uri: qrImageUri }}
                  style={[styles.qrImage, isQrExpired ? styles.qrImageExpired : null]}
                  contentFit="contain"
                />
                {isQrExpired ? (
                  <View style={styles.qrExpiredOverlay}>
                    <Ionicons name="alert-circle" size={26} color="#be123c" />
                    <Text style={styles.qrExpiredOverlayText}>
                      Mã QR đã hết hạn{'\n'}Bấm &ldquo;Tạo lại mã QR&rdquo;
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.staticWarnBox}>
                <Text style={styles.staticWarnText}>
                  Chưa tạo được mã QR ngay lúc này. Bạn có thể bấm &ldquo;Tạo lại mã QR&rdquo; bên dưới.
                </Text>
              </View>
            )}

            <Text style={styles.qrHint}>
              {payment?.type === 'payos'
                ? isQrExpired
                  ? 'Hết thời gian thanh toán của mã QR này. Bấm "Tạo lại mã QR" bên dưới để tiếp tục.'
                  : 'Quét mã QR bằng app ngân hàng để thanh toán qua PayOS (hiệu lực 10 phút)'
                : 'Quét mã VietQR bằng app ngân hàng (QR tĩnh)'}
            </Text>

            {payment ? (
              <View style={styles.bankBox}>
                {payment.accountNumber ? (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Số tài khoản:</Text>
                    <View style={styles.copyValueWrap}>
                      <Text style={styles.bankMono} selectable>{payment.accountNumber}</Text>
                      <Pressable
                        onPress={() => handleCopy('account', payment.accountNumber)}
                        style={({ pressed }) => [
                          styles.copyBtn,
                          copiedKey === 'account' ? styles.copyBtnDone : null,
                          pressed ? { opacity: 0.75 } : null,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Sao chép số tài khoản"
                      >
                        <Ionicons
                          name={copiedKey === 'account' ? 'checkmark' : 'copy-outline'}
                          size={12}
                          color={copiedKey === 'account' ? '#15803d' : '#005284'}
                        />
                        <Text
                          style={[
                            styles.copyBtnText,
                            copiedKey === 'account' ? styles.copyBtnTextDone : null,
                          ]}
                        >
                          {copiedKey === 'account' ? 'Đã chép' : 'Sao chép'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
                {payment.accountName ? (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Chủ tài khoản:</Text>
                    <Text style={styles.infoVal}>{payment.accountName}</Text>
                  </View>
                ) : null}
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Nội dung CK:</Text>
                  <View style={styles.copyValueWrap}>
                    <Text style={[styles.bankMono, { color: '#005284' }]} selectable>
                      {payment.description}
                    </Text>
                    <Pressable
                      onPress={() => handleCopy('description', payment.description)}
                      style={({ pressed }) => [
                        styles.copyBtn,
                        copiedKey === 'description' ? styles.copyBtnDone : null,
                        pressed ? { opacity: 0.75 } : null,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Sao chép nội dung chuyển khoản"
                    >
                      <Ionicons
                        name={copiedKey === 'description' ? 'checkmark' : 'copy-outline'}
                        size={12}
                        color={copiedKey === 'description' ? '#15803d' : '#005284'}
                      />
                      <Text
                        style={[
                          styles.copyBtnText,
                          copiedKey === 'description' ? styles.copyBtnTextDone : null,
                        ]}
                      >
                        {copiedKey === 'description' ? 'Đã chép' : 'Sao chép'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}

            <View style={styles.qrActionsRow}>
              {canCheckPayment ? (
                <Pressable
                  style={[styles.checkBtn, isCheckingPayment ? styles.btnDisabled : null]}
                  onPress={handleCheckPaymentNow}
                  disabled={isCheckingPayment}
                >
                  {isCheckingPayment ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Ionicons name="checkmark-circle-outline" size={16} color="#ffffff" />
                  )}
                  <Text style={styles.checkBtnText}>
                    {isCheckingPayment ? 'Đang kiểm tra...' : 'Kiểm tra thanh toán'}
                  </Text>
                </Pressable>
              ) : null}

              {booking.accessToken || booking.appointmentId ? (
                <Pressable
                  style={[
                    styles.regenBtn,
                    isQrExpired ? styles.regenBtnPrimary : null,
                    isRegenerating ? styles.btnDisabled : null,
                  ]}
                  onPress={handleRegenerateQr}
                  disabled={isRegenerating}
                >
                  <Ionicons
                    name="refresh-outline"
                    size={15}
                    color={isQrExpired ? '#ffffff' : '#334155'}
                  />
                  <Text
                    style={[
                      styles.regenBtnText,
                      isQrExpired ? styles.regenBtnTextPrimary : null,
                    ]}
                  >
                    {isRegenerating ? 'Đang tạo QR...' : 'Tạo lại mã QR'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {qrError ? <Text style={styles.errorText}>{qrError}</Text> : null}
            {checkNotice ? <Text style={styles.noticeText}>{checkNotice}</Text> : null}
          </>
        )}
      </View>

      {/* Gửi ảnh chứng từ chuyển khoản (khi dùng VietQR tĩnh hoặc kiểm tra chưa nhận xác nhận) */}
      {shouldShowProofSection ? (
        <Animated.View layout={LinearTransition.duration(220)} style={styles.proofCard}>
          <Pressable
            style={styles.proofToggle}
            onPress={() => setShowProofForm((prev) => !prev)}
          >
            <View style={styles.proofToggleLeft}>
              <Ionicons name="cloud-upload-outline" size={16} color="#b45309" />
              <Text style={styles.proofToggleText}>
                {isStaticQr
                  ? 'Gửi ảnh chứng từ chuyển khoản'
                  : 'Đã bị trừ tiền nhưng chưa xác nhận? Gửi ảnh chứng từ'}
              </Text>
            </View>
            <Ionicons
              name={showProofForm ? 'chevron-up' : 'chevron-down'}
              size={16}
              color="#64748b"
            />
          </Pressable>

          {showProofForm ? (
            <Animated.View entering={FadeIn.duration(180)} style={styles.proofBody}>
              <Pressable style={styles.pickImgBtn} onPress={handlePickProofImage}>
                <Ionicons name="image-outline" size={16} color="#005284" />
                <Text style={styles.pickImgBtnText}>
                  {proofFile ? 'Đổi ảnh biên lai đã chọn' : 'Chọn ảnh biên lai chuyển khoản'}
                </Text>
              </Pressable>

              {proofFile ? (
                <Image
                  source={{ uri: proofFile.uri }}
                  style={styles.proofPreview}
                  contentFit="cover"
                />
              ) : null}

              <TextInput
                style={styles.proofInput}
                placeholder="Ghi chú thêm (VD: Thời gian chuyển, mã giao dịch...)"
                placeholderTextColor="#94a3b8"
                value={proofReason}
                onChangeText={setProofReason}
              />

              <Pressable
                style={[
                  styles.uploadProofBtn,
                  (!proofFile || isUploadingProof) ? styles.btnDisabled : null,
                ]}
                onPress={handleUploadProof}
                disabled={!proofFile || isUploadingProof}
              >
                {isUploadingProof ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.uploadProofBtnText}>GỬI ẢNH CHỨNG TỪ</Text>
                )}
              </Pressable>

              {proofMessage ? <Text style={styles.successInlineText}>{proofMessage}</Text> : null}
              {proofError ? <Text style={styles.errorText}>{proofError}</Text> : null}
            </Animated.View>
          ) : null}
        </Animated.View>
      ) : null}

      {/* Nút Hủy lịch & Đặt lịch khác */}
      <View style={styles.footerRow}>
        <Pressable
          style={[styles.cancelBtn, isCancelling ? styles.btnDisabled : null]}
          onPress={handleCancelBooking}
          disabled={isCancelling}
        >
          <Ionicons name="close-circle-outline" size={16} color="#be123c" />
          <Text style={styles.cancelBtnText}>
            {isCancelling ? 'Đang hủy...' : 'Hủy lịch & Đặt lại'}
          </Text>
        </Pressable>
        <Pressable style={styles.viewListBtn} onPress={onViewAppointments}>
          <Text style={styles.viewListBtnText}>Xem lịch của tôi</Text>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.14)',
    gap: 14,
  },
  headerCenter: {
    alignItems: 'center',
    gap: 6,
  },
  qrHeaderIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12.5,
    color: '#475569',
    textAlign: 'center',
  },
  codeHighlight: {
    fontWeight: '800',
    color: '#005284',
  },
  pendingPill: {
    backgroundColor: '#fef3c7',
    borderColor: '#fcd34d',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 2,
  },
  pendingPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400e',
    textAlign: 'center',
  },
  infoBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.1)',
    gap: 6,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  infoRowDivider: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
    marginTop: 2,
  },
  infoLabel: {
    fontSize: 12,
    color: '#64748b',
  },
  infoVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0f172a',
    flexShrink: 1,
    textAlign: 'right',
  },
  amountText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#15803d',
  },
  qrBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    gap: 10,
  },
  countdownRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  countdownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countdownBadgeWarn: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
  },
  countdownText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#005284',
  },
  countdownTextWarn: {
    color: '#be123c',
  },
  payosLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  payosLinkText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#005284',
  },
  qrImageWrap: {
    position: 'relative',
    width: 210,
    height: 210,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  qrImage: {
    width: 196,
    height: 196,
  },
  qrImageExpired: {
    opacity: 0.25,
  },
  qrExpiredOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255,255,255,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    gap: 4,
  },
  qrExpiredOverlayText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#be123c',
    textAlign: 'center',
  },
  qrHint: {
    fontSize: 11.5,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 16,
  },
  bankBox: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 5,
  },
  bankMono: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'right',
    flexShrink: 1,
  },
  qrActionsRow: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  copyValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    justifyContent: 'flex-end',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#E6F1FC',
  },
  copyBtnDone: {
    backgroundColor: '#dcfce7',
  },
  copyBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#005284',
  },
  copyBtnTextDone: {
    color: '#15803d',
  },
  checkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#16a34a',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  checkBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  regenBtnPrimary: {
    backgroundColor: '#005284',
    borderColor: '#005284',
  },
  regenBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  regenBtnTextPrimary: {
    color: '#ffffff',
  },
  staticWarnBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 12,
    padding: 10,
  },
  staticWarnText: {
    flex: 1,
    fontSize: 11.5,
    color: '#92400e',
    lineHeight: 16,
  },
  expiredBox: {
    alignItems: 'center',
    paddingVertical: 12,
    gap: 8,
  },
  expiredTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#be123c',
    textAlign: 'center',
  },
  expiredDesc: {
    fontSize: 12,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 18,
  },
  proofCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  proofToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    gap: 8,
  },
  proofToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  proofToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
  },
  proofBody: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 10,
  },
  pickImgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    paddingVertical: 9,
  },
  pickImgBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005284',
  },
  proofPreview: {
    width: '100%',
    height: 150,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  proofInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12.5,
    color: '#0f172a',
  },
  uploadProofBtn: {
    backgroundColor: '#d97706',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  uploadProofBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 12,
    paddingVertical: 11,
  },
  cancelBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#be123c',
  },
  viewListBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingVertical: 11,
  },
  viewListBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  successIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  successTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#15803d',
    textAlign: 'center',
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 12,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    color: '#1e40af',
    lineHeight: 17,
  },
  actionStack: {
    gap: 8,
  },
  primaryBtn: {
    backgroundColor: '#005284',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  secondaryBtn: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#be123c',
    textAlign: 'center',
  },
  noticeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#b45309',
    textAlign: 'center',
  },
  successInlineText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
    textAlign: 'center',
  },
  btnDisabled: {
    opacity: 0.5,
  },
});
