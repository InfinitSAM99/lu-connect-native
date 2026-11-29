import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useLoader } from '../lib/loader';

export function TopLoader() {
  const isLoading = useLoader((s) => s.isLoading);
  const progress = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (isLoading) {
      // Reset to 0 instantly if it's a new load
      if (progress.value === 100 || progress.value === 0) {
        progress.value = 0;
      }
      opacity.value = 1;

      // Phase 1: Fast jump to 80%
      progress.value = withTiming(80, { duration: 600, easing: Easing.out(Easing.quad) });

      // Phase 2: Slow creep from 80% to 95% (This takes 4 seconds, never goes back)
      setTimeout(() => {
        progress.value = withTiming(95, { duration: 4000, easing: Easing.linear });
      }, 600);

    } else {
      // Loading finished: snap to 100% and fade out
      progress.value = withTiming(100, { duration: 200 });
      opacity.value = withTiming(0, { duration: 300 });
    }
  }, [isLoading]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${progress.value}%`,
    opacity: opacity.value,
  }));

  return (
    <View style={styles.container} pointerEvents="none">
      <Animated.View style={[styles.barWrapper, animatedStyle]}>
        <LinearGradient
          colors={['#ef4444', '#f97316', '#ec4899', '#a855f7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.gradient}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    zIndex: 99999,
    backgroundColor: 'transparent',
  },
  barWrapper: {
    height: '100%',
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
    shadowColor: '#f97316',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 6,
  },
  gradient: { flex: 1 },
});
