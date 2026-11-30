import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Modal, Animated, Dimensions, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEMES } from '../lib/chatThemes';
import { useAuth } from '../context/AuthContext';


const { width: SCREEN_W } = Dimensions.get('window');

// Smooth Right Drawer Modal
function DrawerModal({ open, onClose, children }: any) {
  const slideAnim = useRef(new Animated.Value(SCREEN_W)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (open) {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.spring(slideAnim, { toValue: 0, damping: 20, stiffness: 90, useNativeDriver: true })
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: SCREEN_W, duration: 250, useNativeDriver: true })
      ]).start();
    }
  }, [open]);

  if (!open) return null;
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.8)', opacity: fadeAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View style={[styles.drawerContainer, { transform: [{ translateX: slideAnim }] }]}>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

export default function ChatThemePicker({ open, current, onSelect, onClose, onNavigate }: { open: boolean, current: string, onSelect: (id: string) => void, onClose: () => void, onNavigate?: (screen: string) => void }) {
  const { profile } = useAuth();                                   
  const isPremiumUser = profile?.subscription_tier === 'premium' || profile?.subscription_tier === 'elite';                               
  const themeList = Object.values(THEMES);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [lockedTheme, setLockedTheme] = useState<any>(null);

  const handleSelect = (theme: any) => {                           
    if (theme.isPremium && !isPremiumUser) {
      setLockedTheme(theme);
      setUpgradeModalOpen(true);
      return;
    }                                                              
    onSelect(theme.id);
  };

  return (                                                         
    <DrawerModal open={open} onClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#050505' }}>
        
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#fff', flex: 1, textAlign: 'center', marginRight: 26 }}>Chat Themes</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: 24 }}>
          
          {/* LOGO & USER STATUS */}
          <View style={{ alignItems: 'center', marginBottom: 30 }}>
            <Image source={require('../../assets/images/infinit_logo.png')} style={{ width: 100, height: 40, resizeMode: 'contain' }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
              <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>Choose a Theme</Text>
              {isPremiumUser ? (
                <Ionicons name="diamond" size={20} color="#FFD700" />
              ) : (
                <Ionicons name="checkmark-circle" size={20} color="#3b82f6" />
              )}
            </View>
            <Text style={{ color: '#a1a1aa', fontSize: 13, textAlign: 'center', marginTop: 8 }}>
              {isPremiumUser ? 'You have access to all exclusive LU Pro themes.' : 'Upgrade to LU Pro to unlock premium wallpapers.'}
            </Text>
          </View>

          {/* THEME GRID */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16 }}>
            {themeList.map((t: any) => {
              const isActive = current === t.id;
              const isLocked = t.isPremium && !isPremiumUser;

              return (
                <TouchableOpacity 
                  key={t.id} 
                  onPress={() => handleSelect(t)} 
                  activeOpacity={0.8}
                  style={{ width: (SCREEN_W * 0.90 - 48 - 16) / 2, marginBottom: 16 }}
                >
                  <View style={[styles.previewContainer, isActive && { borderColor: '#FFD700', borderWidth: 2 }]}>
                    
                    {/* Background Image */}
                    {t.image ? (
                      <Image source={t.image} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                    ) : (
                      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: '#111' }]} />
                    )}

                    {/* Lock Overlay */}
                    {isLocked && (
                      <View style={[StyleSheet.absoluteFillObject, styles.lockOverlay]}>
                        <Ionicons name="lock-closed" size={28} color="#FFD700" />
                        <Text style={{ color: '#FFD700', fontSize: 10, fontWeight: '900', marginTop: 4 }}>PRO</Text>
                      </View>
                    )}


                    {/* Active Checkmark */}
                    {isActive && (
                      <View style={{ position: 'absolute', top: 8, right: 8, backgroundColor: '#fff', borderRadius: 12 }}>
                        <Ionicons name="checkmark-circle" size={22} color="#FFD700" />
                      </View>
                    )}
                  </View>
                  
                  <Text style={{ color: isActive ? '#FFD700' : (isLocked ? '#6d7382' : '#fff'), fontSize: 14, fontWeight: isActive ? '700' : '500', marginTop: 8, textAlign: 'center' }}>
                    {t.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

        </ScrollView>
      </View>

      {/* PREMIUM UPGRADE MODAL */}
      <Modal visible={upgradeModalOpen} transparent animationType="fade" onRequestClose={() => setUpgradeModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: '100%', backgroundColor: '#0a0a0a', borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: '#1f1f1f' }}>
            
            {/* Background Image of the locked theme */}
            <View style={{ height: 180, width: '100%', position: 'relative' }}>
              {lockedTheme?.image && (
                <Image source={lockedTheme.image} style={{ width: '100%', height: '100%', opacity: 0.5 }} resizeMode="cover" blurRadius={4} />
              )}
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
              <View style={{ position: 'absolute', bottom: 16, left: 20, right: 20, alignItems: 'center' }}>
                <View style={{ backgroundColor: '#FFD700', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="lock-closed" size={14} color="#000" />
                  <Text style={{ color: '#000', fontSize: 12, fontWeight: '800' }}>PRO THEME</Text>
                </View>
              </View>
            </View>

            <View style={{ padding: 24, alignItems: 'center' }}>
              <Image source={require('../../assets/images/infinit_logo.png')} style={{ width: 100, height: 40, resizeMode: 'contain', marginBottom: 16 }} />
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 8 }}>Upgrade to LU Pro</Text>
              <Text style={{ color: '#a1a1aa', fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 24 }}>
                Unlock exclusive themes, custom app icons, and premium features to make your profile stand out.
              </Text>

              <TouchableOpacity 
                style={{ backgroundColor: '#ef4444', width: '100%', paddingVertical: 16, borderRadius: 16, alignItems: 'center', marginBottom: 12 }}
                onPress={() => { setUpgradeModalOpen(false); onClose(); onNavigate?.('SubscriptionScreen'); }}
              >
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>View LU Pro Plans</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setUpgradeModalOpen(false)} style={{ padding: 10 }}>
                <Text style={{ color: '#6d7382', fontSize: 14, fontWeight: '600' }}>Maybe Later</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </DrawerModal>
  );
}

const styles = StyleSheet.create({
  drawerContainer: { position: 'absolute', top: 0, right: 0, bottom: 0, width: SCREEN_W * 0.90, backgroundColor: '#050505', borderTopLeftRadius: 24, borderBottomLeftRadius: 24, shadowColor: '#000', shadowOffset: { width: -4, height: 0 }, shadowOpacity: 0.5, shadowRadius: 10, elevation: 20 },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' },
  
  previewContainer: {
    width: '100%',
    aspectRatio: 0.75, // Cleaner cropping ratio
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: '#141414',
    position: 'relative', // Ensure absolute fill works
  },
  lockOverlay: {
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoBubble: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    maxWidth: 80,
  }
});
