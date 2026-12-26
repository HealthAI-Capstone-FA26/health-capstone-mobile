import React, { memo } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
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

const LIQUID_GLASS_SUPPORTED = isLiquidGlassAvailable();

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

  const content = (
    <View style={styles.cardInner}>
      <View
        style={[styles.ambientOrbTop, isDanger && styles.ambientOrbTopDanger]}
        pointerEvents="none"
      />
      <View style={styles.ambientOrbBottom} pointerEvents="none" />
      <View style={styles.specularRim} pointerEvents="none" />

      <Animated.View
        entering={ZoomIn.delay(80).springify().damping(15)}
        style={[styles.iconHaloOuter, isDanger && styles.iconHaloOuterDanger]}
      >
        <View
          style={[styles.iconHaloInner, isDanger && styles.iconHaloInnerDanger]}
        >
          <Ionicons
            name={isDanger ? 'log-out-outline' : 'checkmark'}
            size={isDanger ? 26 : 30}
            color="#ffffff"
          />
        </View>
      </Animated.View>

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
            {payload.buttonLabel || 'Bắt đầu ngay'}
          </Text>
        </Pressable>
      )}
    </View>
  );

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
          entering={ZoomIn.springify().damping(18)}
          style={styles.dialogOuter}
        >
          {LIQUID_GLASS_SUPPORTED ? (
            <GlassView
              glassEffectStyle="regular"
              colorScheme="light"
              tintColor="rgba(248, 251, 255, 0.88)"
              style={styles.surface}
            >
              {content}
            </GlassView>
          ) : (
            <View style={[styles.surface, styles.fallbackSurface]}>
              {content}
            </View>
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
  dialogOuter: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 16,
  },
  surface: {
    width: '100%',
  },
  fallbackSurface: {
    backgroundColor: 'rgba(248, 251, 255, 0.97)',
  },
  cardInner: {
    position: 'relative',
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 20,
    alignItems: 'center',
    overflow: 'hidden',
  },
  ambientOrbTop: {
    position: 'absolute',
    top: -50,
    right: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  ambientOrbTopDanger: {
    backgroundColor: 'rgba(225, 29, 72, 0.14)',
  },
  ambientOrbBottom: {
    position: 'absolute',
    bottom: -50,
    left: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
  },
  specularRim: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1.5,
    backgroundColor: '#ffffff',
  },
  iconHaloOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(167, 243, 208, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  iconHaloOuterDanger: {
    backgroundColor: 'rgba(225, 29, 72, 0.12)',
    borderColor: 'rgba(254, 205, 211, 0.95)',
  },
  iconHaloInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  iconHaloInnerDanger: {
    backgroundColor: '#e11d48',
    shadowColor: '#be123c',
  },
  title: {
    fontSize: 18,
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
  primaryBtn: {
    width: '100%',
    height: 46,
    borderRadius: 14,
    backgroundColor: '#1d4ed8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1d4ed8',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 4,
  },
  btnRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#334155',
  },
  rowPrimaryBtn: {
    width: undefined,
    flex: 1,
  },
  dangerBtn: {
    backgroundColor: '#e11d48',
    shadowColor: '#be123c',
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
});
