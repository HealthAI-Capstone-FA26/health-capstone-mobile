import React, { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BrandColors } from '@/constants/theme';
import { AppIcon, type AppIconName, type AppIconWeight } from './AppIcon';

export type IconBadgeTone =
  | 'primary'
  | 'success'
  | 'danger'
  | 'purple'
  | 'amber'
  | 'neutral';

export type IconBadgeSize = 'sm' | 'md' | 'lg';

const TONE_STYLES: Record<IconBadgeTone, { bg: string; border: string; color: string }> = {
  primary: {
    bg: BrandColors.primarySoft,
    border: BrandColors.primaryTint,
    color: BrandColors.primary,
  },
  success: {
    bg: '#E6F7EE',
    border: '#B7EED0',
    color: BrandColors.success,
  },
  danger: {
    bg: '#FFF0F3',
    border: '#FECDD3',
    color: '#E11D48',
  },
  purple: {
    bg: '#F3EEFF',
    border: '#DDD6FE',
    color: '#6D28D9',
  },
  amber: {
    bg: '#FFF7ED',
    border: '#FED7AA',
    color: '#C2410C',
  },
  neutral: {
    bg: BrandColors.surfaceMuted,
    border: BrandColors.border,
    color: '#475569',
  },
};

const SIZE_STYLES: Record<IconBadgeSize, { box: number; radius: number; icon: number }> = {
  sm: { box: 34, radius: 11, icon: 18 },
  md: { box: 40, radius: 13, icon: 20 },
  lg: { box: 44, radius: 14, icon: 22 },
};

interface IconBadgeProps {
  name: AppIconName;
  tone?: IconBadgeTone;
  size?: IconBadgeSize;
  weight?: AppIconWeight;
  style?: StyleProp<ViewStyle>;
}

export const IconBadge = memo(function IconBadge({
  name,
  tone = 'primary',
  size = 'md',
  weight = 'duotone',
  style,
}: IconBadgeProps) {
  const toneMeta = TONE_STYLES[tone];
  const sizeMeta = SIZE_STYLES[size];

  return (
    <View
      style={[
        styles.base,
        {
          width: sizeMeta.box,
          height: sizeMeta.box,
          borderRadius: sizeMeta.radius,
          backgroundColor: toneMeta.bg,
          borderColor: toneMeta.border,
        },
        style,
      ]}
    >
      <AppIcon
        name={name}
        size={sizeMeta.icon}
        color={toneMeta.color}
        weight={weight}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
