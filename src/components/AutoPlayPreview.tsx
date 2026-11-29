import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import LULogo from './LULogo';

export default function AutoPlayPreview() {
  const topBarOpacity = useRef(new Animated.Value(1)).current;
  const topBarTranslate = useRef(new Animated.Value(0)).current;

  const radialOpacity = useRef(new Animated.Value(0)).current;
  const radialScale = useRef(new Animated.Value(0.5)).current;
  const item1Y = useRef(new Animated.Value(0)).current;
  const item2Y = useRef(new Animated.Value(0)).current;
  const item3Y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        // 1. SHOW TOP BAR
        Animated.parallel([
          Animated.timing(topBarOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
          Animated.timing(topBarTranslate, { toValue: 0, duration: 400, useNativeDriver: true }),
          Animated.timing(radialOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
          Animated.timing(radialScale, { toValue: 0.5, duration: 200, useNativeDriver: true }),
        ]),
        Animated.delay(3000),

        // 2. HIDE TOP BAR & SHOW RADIAL
        Animated.parallel([
          Animated.timing(topBarOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.timing(topBarTranslate, { toValue: -20, duration: 300, useNativeDriver: true }),
          Animated.timing(radialOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.spring(radialScale, { toValue: 1, friction: 6, tension: 50, useNativeDriver: true }),
        ]),
        
        // 3. POP OUT RADIAL ITEMS
        Animated.parallel([
          Animated.timing(item1Y, { toValue: -50, duration: 300, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
          Animated.timing(item2Y, { toValue: -40, duration: 350, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
          Animated.timing(item3Y, { toValue: -30, duration: 400, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
        ]),
        Animated.delay(3000),

        // 4. COLLAPSE RADIAL
        Animated.parallel([
          Animated.timing(radialOpacity, { toValue: 0, duration: 250, useNativeDriver: true }),
          Animated.timing(radialScale, { toValue: 0.5, duration: 250, useNativeDriver: true }),
          Animated.timing(item1Y, { toValue: 0, duration: 200, useNativeDriver: true }),
          Animated.timing(item2Y, { toValue: 0, duration: 200, useNativeDriver: true }),
          Animated.timing(item3Y, { toValue: 0, duration: 200, useNativeDriver: true }),
        ]),
        Animated.delay(500),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <View style={styles.phoneWrapper}>
      <View style={styles.phoneFrame}>
        
        {/* Status Bar */}
        <View style={styles.statusBar}>
          <Text style={styles.statusTime}>9:41</Text>
          <View style={styles.notch} />
          <View style={styles.statusIcons}>
            <Ionicons name="cellular" size={12} color="#fff" />
            <Ionicons name="wifi" size={12} color="#fff" />
            <Ionicons name="battery-full" size={14} color="#fff" />
          </View>
        </View>

        <View style={styles.screen}>
          
          {/* CENTER SPLASH (Always visible) */}
          <View style={styles.centerContent}>
            <LULogo size={80} animate={true} />
            <Text style={styles.splashText}>LU CONNECT</Text>
            <Text style={styles.splashSub}>Welcome back to your campus.</Text>
          </View>

          {/* --- TOP BAR PREVIEW --- */}
          <Animated.View style={[
            styles.topBarContainer, 
            { opacity: topBarOpacity, transform: [{ translateY: topBarTranslate }] }
          ]}>
            {/* Real Top Header */}
            <View style={styles.realHeader}>
              <View style={styles.realLogoBox}><Text style={styles.realLogoText}>LU</Text></View>
              <Text style={styles.realHeaderTitle}>LU CONNECT</Text>
              <View style={styles.headerIcons}>
                <View style={styles.iconCircle}><Ionicons name="search" size={16} color="#fff" /></View>
                <View style={styles.iconCircle}><Ionicons name="add" size={18} color="#fff" /></View>
              </View>
            </View>
            
            {/* Top Nav Icons Row */}
            <View style={styles.topBarIcons}>
              <Ionicons name="home-outline" size={22} color="#fff" />
              <Ionicons name="people-outline" size={22} color="#fff" />
              <Ionicons name="chatbubble-outline" size={22} color="#fff" />
              <Ionicons name="notifications-outline" size={22} color="#fff" />
              <Ionicons name="play-circle-outline" size={22} color="#fff" />
              <Ionicons name="menu-outline" size={24} color="#fff" />
            </View>

            {/* Filter Pills */}
            <View style={styles.pillsRow}>
              <View style={styles.pill}><Text style={styles.pillText}>Pwani University</Text></View>
              <View style={[styles.pill, styles.pillActive]}><Text style={styles.pillTextActive}>🇰🇪 All Universities</Text></View>
              <View style={styles.pill}><Ionicons name="search" size={12} color="#fff" /><Text style={styles.pillText}>Browse...</Text></View>
            </View>
          </Animated.View>

          {/* --- RADIAL MENU PREVIEW --- */}
          <View style={styles.radialContainer}>
            <Animated.View style={[styles.radialCenter, { opacity: radialOpacity, transform: [{ scale: radialScale }] }]}>
              <LULogo size={40} animate={false} />
            </Animated.View>
            
            {/* Left item */}
            <Animated.View style={[styles.radialItem, { left: '20%', opacity: radialOpacity, transform: [{ translateY: item1Y }] }]}>
               <Ionicons name="notifications" size={20} color="#fff" />
            </Animated.View>
            {/* Right item */}
            <Animated.View style={[styles.radialItem, { right: '20%', opacity: radialOpacity, transform: [{ translateY: item2Y }] }]}>
               <Ionicons name="chatbubbles" size={20} color="#fff" />
            </Animated.View>
             {/* Top item (hidden slightly) */}
            <Animated.View style={[styles.radialItem, { bottom: 70, left: '45%', opacity: radialOpacity, transform: [{ translateY: item3Y }] }]}>
               <Ionicons name="people" size={20} color="#fff" />
            </Animated.View>
          </View>

        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  phoneWrapper: { alignItems: 'center', marginBottom: 32 },
  phoneFrame: {
    width: 260,
    height: 520,
    borderRadius: 44,
    backgroundColor: '#050505',
    borderWidth: 7,
    borderColor: '#1f1f1f',
    overflow: 'hidden',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
    position: 'relative',
  },
  statusBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, zIndex: 100 },
  statusTime: { color: '#fff', fontSize: 11, fontWeight: '600' },
  statusIcons: { flexDirection: 'row', gap: 4 },
  notch: { position: 'absolute', top: 0, left: '35%', width: 70, height: 18, backgroundColor: '#1f1f1f', borderBottomLeftRadius: 12, borderBottomRightRadius: 12 },
  screen: { flex: 1, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center' },
  
  centerContent: { alignItems: 'center', justifyContent: 'center', position: 'absolute' },
  splashText: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: 3, marginTop: 16 },
  splashSub: { color: '#6d7382', fontSize: 12, marginTop: 8 },

  // TOP BAR PREVIEW STYLES
  topBarContainer: { position: 'absolute', top: 30, left: 10, right: 10, zIndex: 10, backgroundColor: '#000', paddingBottom: 10, borderRadius: 16 },
  realHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, paddingTop: 8 },
  realLogoBox: { width: 30, height: 30, borderRadius: 8, borderWidth: 2, borderColor: '#ef4444', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  realLogoText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  realHeaderTitle: { color: '#ef4444', fontSize: 16, fontWeight: '900', flex: 1 },
  headerIcons: { flexDirection: 'row', gap: 8 },
  iconCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#1f1f1f', alignItems: 'center', justifyContent: 'center' },
  
  topBarIcons: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, marginBottom: 16 },
  
  pillsRow: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#1f1f1f', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  pillActive: { backgroundColor: '#ef4444' },
  pillText: { color: '#a1a1aa', fontSize: 10, fontWeight: '600' },
  pillTextActive: { color: '#fff', fontSize: 10, fontWeight: '800' },

  // RADIAL MENU PREVIEW STYLES
  radialContainer: { position: 'absolute', bottom: 30, left: 0, right: 0, alignItems: 'center', zIndex: 20 },
  radialCenter: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#050505', borderWidth: 2, borderColor: '#ef4444', alignItems: 'center', justifyContent: 'center', zIndex: 20, shadowColor: '#ef4444', shadowOpacity: 0.5, shadowRadius: 15 },
  radialItem: { position: 'absolute', bottom: 15, width: 44, height: 44, borderRadius: 22, backgroundColor: '#1f1f1f', alignItems: 'center', justifyContent: 'center', zIndex: 15, borderWidth: 1, borderColor: '#333' },
});
