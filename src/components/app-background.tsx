import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';

export const AppBackground = memo(function AppBackground() {
  return (
    <View style={styles.bgWrapper} pointerEvents="none">
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />
    </View>
  );
});

const styles = StyleSheet.create({
  bgWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
    backgroundColor: '#f6f9fc',
    overflow: 'hidden',
  },
  topGlow: {
    position: 'absolute',
    top: -120,
    right: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(219, 234, 254, 0.45)',
  },
  bottomGlow: {
    position: 'absolute',
    bottom: -140,
    left: -100,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(224, 242, 254, 0.35)',
  },
});
