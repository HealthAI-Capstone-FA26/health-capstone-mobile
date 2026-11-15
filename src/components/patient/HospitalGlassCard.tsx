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
    backgroundColor: 'rgba(255, 255, 255, 0.74)',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    paddingVertical: 8,
    overflow: 'hidden',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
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

