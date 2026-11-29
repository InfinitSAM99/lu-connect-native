import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Modal, ActivityIndicator, Alert, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import TopBar from '../components/TopBar';

const PRIVACY_OPTIONS = ['Everyone', 'Followers', 'Nobody'];
const KEYS = {
  lastSeen: 'priv_last_seen',
  about: 'priv_about',
  readReceipts: 'priv_read_receipts',
};

export default function PrivacyScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { profile, reloadProfile } = useAuth();
  
  // --- EXISTING LOCAL STATE ---
  const [lastSeen, setLastSeen] = useState('Everyone');
  const [about, setAbout] = useState('Followers');
  const [readReceipts, setReadReceipts] = useState(true);
  const [activePicker, setActivePicker] = useState<{ key: string, value: string } | null>(null);

  // --- NEW DB STATE ---
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState({
    is_private: false,
    auto_approve_follows: true,
    hide_profile_pic: false,
    hide_posts: false,
    hide_reels: false,
    allow_link_sharing: true,
  });

  useEffect(() => {
    if (profile) {
      setSettings({
        is_private: !!profile.is_private,
        auto_approve_follows: profile.auto_approve_follows !== false,
        hide_profile_pic: !!profile.hide_profile_pic,
        hide_posts: !!profile.hide_posts,
        hide_reels: !!profile.hide_reels,
        allow_link_sharing: profile.allow_link_sharing !== false,
      });
    }
  }, [profile]);

  // Load local settings
  useEffect(() => {
    (async () => {
      const ls = await AsyncStorage.getItem(KEYS.lastSeen);
      const ab = await AsyncStorage.getItem(KEYS.about);
      const rr = await AsyncStorage.getItem(KEYS.readReceipts);
      if (ls) setLastSeen(ls);
      if (ab) setAbout(ab);
      if (rr) setReadReceipts(rr === 'true');
    })();
  }, []);

  const updateLocalSetting = async (key: string, value: string, setter: any) => {
    setter(value);
    await AsyncStorage.setItem(key, value);
    setActivePicker(null);
  };

  const toggleReadReceipts = async (val: boolean) => {
    setReadReceipts(val);
    await AsyncStorage.setItem(KEYS.readReceipts, val.toString());
  };

  const toggleDbSetting = async (key: keyof typeof settings, value: boolean) => {
    if (!profile?.id) return;
    setLoading(true);
    
    const newSettings = { ...settings, [key]: value };
    
    // If Master Switch is turned on, default the sub-toggles to ON
    if (key === 'is_private' && value === true) {
      newSettings.hide_posts = true;
      newSettings.hide_reels = true;
      newSettings.hide_profile_pic = true;
      newSettings.allow_link_sharing = false;
    }

    // If Master Switch is turned off, force all sub-toggles to OFF
    if (key === 'is_private' && value === false) {
      newSettings.auto_approve_follows = true;
      newSettings.hide_posts = false;
      newSettings.hide_reels = false;
      newSettings.hide_profile_pic = false;
      newSettings.allow_link_sharing = true;
    }

    setSettings(newSettings);

    const { error } = await supabase.from('profiles').update({
      is_private: newSettings.is_private,
      auto_approve_follows: newSettings.auto_approve_follows,
      hide_profile_pic: newSettings.hide_profile_pic,
      hide_posts: newSettings.hide_posts,
      hide_reels: newSettings.hide_reels,
      allow_link_sharing: newSettings.allow_link_sharing,
    }).eq('id', profile.id);

    if (error) {
      Alert.alert('Error', error.message);
      setSettings(settings);
    } else if (reloadProfile) {
      reloadProfile();
    }
    setLoading(false);
  };

  // Helper: Stepper Row with Toggle
  const StepperToggleRow = ({ title, desc, value, onChange, isLast, disabled }: any) => (
    <View style={styles.stepperRow}>
      <View style={styles.stepperLineWrap}>
        <View style={[styles.stepperDot, value && { backgroundColor: '#ef4444', borderColor: '#ef4444' }]} />
        {!isLast && <View style={[styles.stepperLine, { backgroundColor: value ? '#ef4444' : '#1f1f1f' }]} />}
      </View>
      <View style={styles.stepperContent}>
        <View style={styles.settingTitleRow}>
          <Text style={[styles.settingTitle, disabled && { color: '#6d7382' }]}>{title}</Text>
          <Switch
            value={value}
            onValueChange={onChange}
            trackColor={{ false: '#1f1f1f', true: '#ef4444' }}
            thumbColor="#fff"
            disabled={disabled || loading}
          />
        </View>
        <Text style={[styles.settingDesc, disabled && { color: '#3f3f46' }]}>{desc}</Text>
      </View>
    </View>
  );

  // Helper: Stepper Row with Chevron (for navigation / modals)
  const StepperLinkRow = ({ title, desc, onPress, isLast }: any) => (
    <View style={styles.stepperRow}>
      <View style={styles.stepperLineWrap}>
        <View style={styles.stepperDot} />
        {!isLast && <View style={styles.stepperLine} />}
      </View>
      <TouchableOpacity style={styles.stepperContent} onPress={onPress} activeOpacity={0.7}>
        <View style={styles.settingTitleRow}>
          <View>
            <Text style={styles.settingTitle}>{title}</Text>
            <Text style={styles.settingDesc}>{desc}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#6d7382" style={{ marginTop: -10 }} />
        </View>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <TopBar title="PRIVACY" showBack={true} onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={{ paddingBottom: 100 + insets.bottom }} showsVerticalScrollIndicator={false}>
        
        <View style={styles.hero}>
          <Image source={require('../../assets/images/icon.png')} style={styles.logo} />
          <Text style={styles.heroTitle}>Account Privacy</Text>
          <Text style={styles.heroSub}>Control who sees your content and how they interact with you.</Text>
        </View>

        {/* ================= STEPPER 1: ACCOUNT & CONTENT ================= */}
        <Text style={styles.sectionHeader}>ACCOUNT & CONTENT</Text>
        
        <StepperToggleRow
          title="Private Account"
          desc="When your account is private, only your approved followers can see your profile and content."
          value={settings.is_private}
          onChange={(v: boolean) => toggleDbSetting('is_private', v)}
        />
        
        <StepperToggleRow
          title="Auto-Approve Followers"
          desc={settings.is_private ? "If disabled, you must manually approve all followers." : "Enable Private Account to use this."}
          value={settings.auto_approve_follows}
          onChange={(v: boolean) => toggleDbSetting('auto_approve_follows', v)}
          disabled={!settings.is_private}
        />

        <StepperToggleRow
          title="Hide Profile Picture"
          desc="Only approved followers will see your avatar."
          value={settings.hide_profile_pic}
          onChange={(v: boolean) => toggleDbSetting('hide_profile_pic', v)}
          disabled={!settings.is_private}
        />

        <StepperToggleRow
          title="Hide Posts"
          desc="Only approved followers can view your posts on your profile and feed."
          value={settings.hide_posts}
          onChange={(v: boolean) => toggleDbSetting('hide_posts', v)}
          disabled={!settings.is_private}
        />

        <StepperToggleRow
          title="Hide Reels"
          desc="Only approved followers can view your video reels."
          value={settings.hide_reels}
          onChange={(v: boolean) => toggleDbSetting('hide_reels', v)}
          disabled={!settings.is_private}
        />

        <StepperToggleRow
          title="Allow Link Sharing"
          desc="If disabled, others cannot generate share links for your posts."
          value={settings.allow_link_sharing}
          onChange={(v: boolean) => toggleDbSetting('allow_link_sharing', v)}
          isLast={true}
          disabled={!settings.is_private}
        />

        {loading && <ActivityIndicator color="#ef4444" style={{ marginVertical: 10 }} />}

        {/* ================= STEPPER 2: PERSONAL INFO & SECURITY ================= */}
        <Text style={[styles.sectionHeader, { marginTop: 20 }]}>PERSONAL INFO & SECURITY</Text>

        <StepperLinkRow
          title="Last seen & Online"
          desc={lastSeen}
          onPress={() => setActivePicker({ key: KEYS.lastSeen, value: lastSeen })}
        />

        <StepperLinkRow
          title="About"
          desc={about}
          onPress={() => setActivePicker({ key: KEYS.about, value: about })}
        />

        <View style={styles.stepperRow}>
          <View style={styles.stepperLineWrap}>
            <View style={[styles.stepperDot, readReceipts && { backgroundColor: '#22c55e', borderColor: '#22c55e' }]} />
            <View style={[styles.stepperLine, { backgroundColor: readReceipts ? '#22c55e' : '#1f1f1f' }]} />
          </View>
          <View style={styles.stepperContent}>
            <View style={styles.settingTitleRow}>
              <Text style={styles.settingTitle}>Read Receipts</Text>
              <Switch value={readReceipts} onValueChange={toggleReadReceipts} trackColor={{ false: '#1f1f1f', true: '#22c55e' }} thumbColor="#fff" />
            </View>
            <Text style={styles.settingDesc}>If turned off, you won't send or receive read receipts.</Text>
          </View>
        </View>

        <StepperLinkRow
          title="Blocked Contacts"
          desc="Manage blocked accounts"
          onPress={() => navigation.navigate('BlockedUsers')}
        />

        <StepperLinkRow
          title="App Lock"
          desc="Require fingerprint to open app"
          onPress={() => navigation.navigate('BiometricSettingsScreen')}
          isLast={true}
        />

      </ScrollView>

      {/* MODAL FOR LOCAL SETTINGS */}
      <Modal visible={!!activePicker} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Who can see this?</Text>
              <TouchableOpacity onPress={() => setActivePicker(null)}><Ionicons name="close" size={24} color="#fff" /></TouchableOpacity>
            </View>
            {PRIVACY_OPTIONS.map((opt) => (
              <TouchableOpacity key={opt} style={styles.modalRow} onPress={() => {
                if (activePicker?.key === KEYS.lastSeen) updateLocalSetting(KEYS.lastSeen, opt, setLastSeen);
                if (activePicker?.key === KEYS.about) updateLocalSetting(KEYS.about, opt, setAbout);
              }}>
                <Ionicons name={activePicker?.value === opt ? "radio-button-on" : "radio-button-off"} size={24} color={activePicker?.value === opt ? "#22c55e" : "#6d7382"} />
                <Text style={{ color: '#fff', fontSize: 16, marginLeft: 12 }}>{opt}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 20, marginBottom: 30, paddingHorizontal: 20 },
  logo: { width: 80, height: 80, borderRadius: 20, marginBottom: 16 },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 6 },
  heroSub: { color: '#a1a1aa', fontSize: 13, textAlign: 'center', lineHeight: 18 },
  
  sectionHeader: { color: '#6d7382', fontSize: 12, fontWeight: '800', letterSpacing: 1, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  
  // STEPPER STYLES
  stepperRow: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 24 },
  stepperLineWrap: { width: 24, alignItems: 'center', marginTop: 4, marginRight: 8 },
  stepperDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#1f1f1f', backgroundColor: '#000', zIndex: 2 },
  stepperLine: { position: 'absolute', top: 18, bottom: -28, width: 2, backgroundColor: '#1f1f1f', zIndex: 1 },
  stepperContent: { flex: 1 },
  settingTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  settingTitle: { color: '#fff', fontSize: 16, fontWeight: '600' },
  settingDesc: { color: '#a1a1aa', fontSize: 13, lineHeight: 20, paddingRight: 10, marginTop: 2 },

  // MODAL STYLES
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: '#141414', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  modalRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' },
});
