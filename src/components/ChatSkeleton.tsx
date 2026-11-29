import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';

export function ChatSkeleton() {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(withTiming(0.7, { duration: 800 }), withTiming(0.3, { duration: 800 })),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={[styles.row, animatedStyle]}>
      <View style={styles.avatar} />
      <View style={styles.content}>
        <View style={styles.name} />
        <View style={styles.message} />
      </View>
      <View style={styles.time} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', padding: 16, alignItems: 'center' },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#1f1f1f' },
  content: { flex: 1, marginLeft: 12 },
  name: { width: '40%', height: 14, backgroundColor: '#1f1f1f', borderRadius: 4, marginBottom: 8 },
  message: { width: '70%', height: 12, backgroundColor: '#1f1f1f', borderRadius: 4 },
  time: { width: 30, height: 10, backgroundColor: '#1f1f1f', borderRadius: 4 },
});
