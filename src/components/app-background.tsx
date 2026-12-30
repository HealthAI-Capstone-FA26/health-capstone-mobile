import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

export const AppBackground = memo(function AppBackground() {
  return (
    <View style={styles.bgWrapper} pointerEvents="none">
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id="bgGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#EAF3FC" stopOpacity="1" />
            <Stop offset="38%" stopColor="#F4F8FF" stopOpacity="1" />
            <Stop offset="100%" stopColor="#F8FAFC" stopOpacity="1" />
          </LinearGradient>

          <RadialGradient id="auraPrimary" cx="88%" cy="8%" r="58%">
            <Stop offset="0%" stopColor="#0E68A8" stopOpacity="0.20" />
            <Stop offset="45%" stopColor="#0E68A8" stopOpacity="0.07" />
            <Stop offset="100%" stopColor="#0E68A8" stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="auraSky" cx="8%" cy="42%" r="52%">
            <Stop offset="0%" stopColor="#38BDF8" stopOpacity="0.13" />
            <Stop offset="50%" stopColor="#38BDF8" stopOpacity="0.04" />
            <Stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="auraEmerald" cx="92%" cy="84%" r="50%">
            <Stop offset="0%" stopColor="#0F9D58" stopOpacity="0.08" />
            <Stop offset="50%" stopColor="#0F9D58" stopOpacity="0.03" />
            <Stop offset="100%" stopColor="#0F9D58" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Base mesh gradient */}
        <Rect x="0" y="0" width="390" height="844" fill="url(#bgGrad)" />

        {/* Multi-stop ambient auras (zero hard edges) */}
        <Rect x="0" y="0" width="390" height="844" fill="url(#auraPrimary)" />
        <Rect x="0" y="0" width="390" height="844" fill="url(#auraSky)" />
        <Rect x="0" y="0" width="390" height="844" fill="url(#auraEmerald)" />

        {/* Delicate concentric arc motif */}
        <Circle
          cx="346"
          cy="68"
          r="116"
          stroke="#005284"
          strokeOpacity="0.05"
          strokeWidth="1.2"
          fill="none"
        />
        <Circle
          cx="346"
          cy="68"
          r="174"
          stroke="#005284"
          strokeOpacity="0.035"
          strokeWidth="1"
          fill="none"
        />

        {/* Whisper-faint signature ECG pulse line */}
        <Path
          d="M -10 95 L 128 95 L 140 84 L 152 104 L 164 62 L 176 118 L 188 95 L 204 95 L 214 88 L 224 95 L 400 95"
          stroke="#005284"
          strokeOpacity="0.055"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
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
    backgroundColor: '#EAF3FC',
    overflow: 'hidden',
  },
});
