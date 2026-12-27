import React, { memo } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { ZoomIn } from 'react-native-reanimated';

export interface SuccessModalPayload {
  title: string;
  message: string;
  buttonLabel?: string;
  cancelLabel?: string;
  variant?: 'success' | 'danger';
  onConfirm?: () => void;
}

interface SuccessModalProps {
  payload: SuccessModalPayload | null;
  onClose: () => void;
}

export const SuccessModal = memo(function SuccessModal({
  payload,
  onClose,
}: SuccessModalProps) {
  if (!payload) return null;

  const isDanger = payload.variant === 'danger';
  const handleConfirm = () => {
    const cb = payload.onConfirm;
    onClose();
    cb?.();
  };

  return (
    <Modal
      visible={Boolean(payload)}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          entering={isDanger ? undefined : ZoomIn.springify().damping(18)}
          style={styles.dialogCard}
        >
          {isDanger ? (
            <View style={styles.dangerIconCircle}>
              <Ionicons name="log-out-outline" size={26} color="#e11d48" />
            </View>
          ) : (
            <Animated.View
              entering={ZoomIn.delay(80).springify().damping(15)}
              style={styles.iconHaloOuter}
            >
              <View style={styles.iconHaloInner}>
                <Ionicons name="checkmark" size={28} color="#ffffff" />
              </View>
            </Animated.View>
          )}

          <Text style={styles.title}>{payload.title}</Text>
          <Text style={styles.message}>{payload.message}</Text>

          {payload.cancelLabel ? (
            <View style={styles.btnRow}>
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.cancelBtnText}>{payload.cancelLabel}</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirm}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  styles.rowPrimaryBtn,
                  isDanger && styles.dangerBtn,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryBtnText}>
                  {payload.buttonLabel || 'Xác nhận'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={handleConfirm}
              style={({ pressed }) => [
                styles.primaryBtn,
                isDanger && styles.dangerBtn,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.primaryBtnText}>
                {payload.buttonLabel || 'Hoàn tất'}
              </Text>
            </Pressable>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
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
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 10,
  },
  iconHaloOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  iconHaloInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 6,
  },
  message: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#475569',
    textAlign: 'center',
    marginBottom: 20,
  },
  btnRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  primaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: 12,
    backgroundColor: '#005284',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowPrimaryBtn: {
    width: undefined,
    flex: 1,
  },
  dangerBtn: {
    backgroundColor: '#e11d48',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  pressed: {
    opacity: 0.82,
  },
});
