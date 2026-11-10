import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

export const APP_BACKGROUND_URI =
  'https://i.pinimg.com/1200x/02/44/2f/02442fd1c5eaa108ee9c9effbcd31151.jpg';

export const AppBackground = memo(function AppBackground() {
  return (
    <View style={styles.bgWrapper} pointerEvents="none">
      <Image
        source={{ uri: APP_BACKGROUND_URI }}
        style={styles.bgImage}
        contentFit="cover"
        transition={200}
      />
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
  },
  bgImage: {
    width: '100%',
    height: '100%',
  },
});

