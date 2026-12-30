import React, { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BrandColors } from '@/constants/theme';

interface AppCardProps {
  children: React.ReactNode;
  variant?: 'default' | 'soft' | 'accent';
  style?: StyleProp<ViewStyle>;
}

export const AppCard = memo(function AppCard({
  children,
  variant = 'default',
  style,
}: AppCardProps) {
  return (
    <View
      style={[
        styles.base,
        variant === 'soft' && styles.soft,
        variant === 'accent' && styles.accent,
        style,
      ]}
    >
      {children}
    </View>
  );
});

const styles = StyleSheet.create({
  base: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BrandColors.border,
    padding: 16,
    shadowColor: BrandColors.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  soft: {
    backgroundColor: BrandColors.surface,
    shadowOpacity: 0.02,
    elevation: 1,
  },
  accent: {
    backgroundColor: '#ffffff',
    borderColor: BrandColors.primaryTint,
  },
});
