import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';

export function SubscriptionSkeleton() {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(withTiming(0.6, { duration: 800 }), withTiming(0.3, { duration: 800 })),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={[styles.card, animatedStyle]}>
      <View style={styles.header}>
        <View style={styles.icon} />
        <View style={styles.title} />
      </View>
      <View style={styles.price} />
      <View style={styles.line1} />
      <View style={styles.line2} />
      <View style={styles.button} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#141414',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#2a2a2a' },
  title: { width: 120, height: 18, borderRadius: 4, backgroundColor: '#2a2a2a', marginLeft: 12 },
  price: { width: 100, height: 32, borderRadius: 6, backgroundColor: '#2a2a2a', marginBottom: 20 },
  line1: { width: '90%', height: 12, borderRadius: 4, backgroundColor: '#2a2a2a', marginBottom: 10 },
  line2: { width: '70%', height: 12, borderRadius: 4, backgroundColor: '#2a2a2a', marginBottom: 24 },
  button: { width: '100%', height: 50, borderRadius: 12, backgroundColor: '#2a2a2a' },
});
