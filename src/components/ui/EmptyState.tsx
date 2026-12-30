import React, { memo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { BrandColors } from '@/constants/theme';
import { AppIcon, type AppIconName } from './AppIcon';
import { IconBadge, type IconBadgeTone } from './IconBadge';

interface EmptyStateProps {
  icon: AppIconName;
  tone?: IconBadgeTone;
  title: string;
  description?: string;
  actionLabel?: string;
  actionIcon?: AppIconName;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const EmptyState = memo(function EmptyState({
  icon,
  tone = 'primary',
  title,
  description,
  actionLabel,
  actionIcon,
  onAction,
  style,
}: EmptyStateProps) {
  return (
    <View style={[styles.container, style]}>
      <IconBadge name={icon} tone={tone} size="lg" />
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          {actionIcon ? (
            <AppIcon name={actionIcon} size={16} color="#ffffff" weight="bold" />
          ) : null}
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BrandColors.border,
    paddingHorizontal: 20,
    paddingVertical: 28,
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    shadowColor: BrandColors.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: BrandColors.ink,
    textAlign: 'center',
    marginTop: 2,
  },
  description: {
    fontSize: 13.5,
    color: BrandColors.inkMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  actionBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: BrandColors.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
  },
  actionText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  pressed: {
    opacity: 0.82,
  },
});
