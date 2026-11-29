import React from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import TopBar from '../components/TopBar';
import LULogo from '../components/LULogo';
import { useAuth } from '../context/AuthContext';

export default function NavigationStyleScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { navType, setNavType } = useAuth();

  const toggleNav = (value: boolean) => {
    setNavType(value ? 'top' : 'radial');
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <TopBar title="Navigation Style" showBack onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 100 + insets.bottom }} showsVerticalScrollIndicator={false}>
        
        <Text style={styles.title}>Choose your vibe</Text>
        <Text style={styles.subtitle}>Toggle between the classic top bar or the modern floating radial menu.</Text>

        {/* PREMIUM PHONE MOCKUP */}
        <View style={styles.phoneContainer}>
          <View style={styles.phoneNotch} />
          
          {/* Phone Screen Area */}
          <View style={styles.phoneScreen}>
            <LinearGradient colors={['#1a0505', '#000000']} style={StyleSheet.absoluteFillObject} />
            
            {/* TOP BAR PREVIEW (Conditional) */}
            {navType === 'top' && (
              <View style={styles.topBarPreview}>
                <View style={styles.logoCircle}><LULogo size={20} animate={false} /></View>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <Ionicons name="search" size={20} color="#6d7382" />
                  <Ionicons name="add" size={20} color="#6d7382" />
                </View>
              </View>
            )}

            {/* CENTER CONTENT (Premium feel) */}
            <View style={styles.contentPreview}>
              <View style={styles.logoBig}><LULogo size={64} animate={true} /></View>
              <Text style={styles.previewText}>LU CONNECT</Text>
              <Text style={styles.previewSub}>Welcome back to your campus.</Text>
            </View>

            {/* BOTTOM RADIAL NAV PREVIEW (Conditional) */}
            {navType === 'radial' && (
              <View style={styles.radialPreview}>
                <TouchableOpacity style={styles.radialBtn}><Ionicons name="home" size={18} color="#fff" /></TouchableOpacity>
                <TouchableOpacity style={styles.radialBtn}><Ionicons name="people" size={18} color="#fff" /></TouchableOpacity>
                <TouchableOpacity style={styles.radialBtn}><Ionicons name="chatbubble" size={18} color="#fff" /></TouchableOpacity>
                <TouchableOpacity style={styles.radialMain}>
                  <Ionicons name="add" size={32} color="#fff" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {/* TOGGLE CONTROL */}
        <View style={styles.toggleRow}>
          <View>
            <Text style={styles.toggleTitle}>Use Top Navigation</Text>
            <Text style={[styles.toggleSub, { color: navType === 'top' ? '#ef4444' : '#6d7382' }]}>
              {navType === 'top' ? 'Currently using Top Bar' : 'Currently using Radial Menu'}
            </Text>
          </View>
          <Switch
            value={navType === 'top'}
            onValueChange={toggleNav}
            trackColor={{ false: '#2a2a2a', true: '#ef4444' }}
            thumbColor={'#fff'}
            ios_backgroundColor="#2a2a2a"
          />
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={20} color="#6d7382" />
          <Text style={styles.infoText}>
            If you choose Top Navigation, the floating radial button will be hidden on the Feed, Messages, and Network screens.
          </Text>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: '#fff', fontSize: 24, fontWeight: '800', marginBottom: 8 },
  subtitle: { color: '#6d7382', fontSize: 14, lineHeight: 22, marginBottom: 32 },
  
  // Phone Mockup
  phoneContainer: { alignSelf: 'center', width: '90%', maxWidth: 320, aspectRatio: 9 / 19, backgroundColor: '#0a0a0a', borderRadius: 40, padding: 10, borderWidth: 4, borderColor: '#1f1f1f', shadowColor: '#ef4444', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.2, shadowRadius: 20, marginBottom: 40 },
  phoneNotch: { position: 'absolute', top: 10, left: '50%', marginLeft: -40, width: 80, height: 20, backgroundColor: '#000', borderBottomLeftRadius: 12, borderBottomRightRadius: 12, zIndex: 10 },
  phoneScreen: { flex: 1, backgroundColor: '#000', borderRadius: 32, overflow: 'hidden' },
  
  // Top Bar Preview
  topBarPreview: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 40, paddingBottom: 16 },
  logoCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#1a0505', borderWidth: 1, borderColor: '#ef4444', alignItems: 'center', justifyContent: 'center' },

  // Center Content
  contentPreview: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  logoBig: { marginBottom: 16 },
  previewText: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 2, marginBottom: 4 },
  previewSub: { color: '#6d7382', fontSize: 12, textAlign: 'center' },

  // Radial Preview
  radialPreview: { position: 'absolute', bottom: 20, right: 20, alignItems: 'flex-end', justifyContent: 'flex-end' },
  radialBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1f1f1f', alignItems: 'center', justifyContent: 'center', marginBottom: 12, position: 'absolute' },
  radialMain: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center', shadowColor: '#ef4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8 },

  // Toggle
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0a0a0a', padding: 20, borderRadius: 16, borderWidth: 1, borderColor: '#1f1f1f' },
  toggleTitle: { color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 4 },
  toggleSub: { fontSize: 12, fontWeight: '600' },
  infoBox: { flexDirection: 'row', backgroundColor: '#121212', padding: 16, borderRadius: 12, marginTop: 24, gap: 12 },
  infoText: { flex: 1, color: '#6d7382', fontSize: 13, lineHeight: 20 },
});
