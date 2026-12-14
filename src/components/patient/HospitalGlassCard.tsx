import React, { memo } from 'react';
import {
  View,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { GlassView } from 'expo-glass-effect';

interface HospitalGlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const HospitalGlassCard = memo(function HospitalGlassCard({
  children,
  style,
}: HospitalGlassCardProps) {
  return (
    <GlassView
      glassEffectStyle="regular"
      colorScheme="light"
      tintColor="rgba(255, 255, 255, 0.72)"
      style={[styles.glassCard, style]}
    >
      <View style={styles.glassSpecularRim} pointerEvents="none" />
      {children}
    </GlassView>
  );
});

const styles = StyleSheet.create({
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.15)',
    paddingVertical: 8,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  glassSpecularRim: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1.5,
    backgroundColor: '#ffffff',
  },
});

