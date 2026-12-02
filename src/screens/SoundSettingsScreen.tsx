import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Image, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import TopBar from '../components/TopBar';
import AudioTrimmer from '../components/AudioTrimmer';
import { STANDARD_RINGTONES, playSampleSound, stopSampleSound, uploadCustomSound } from '../lib/ringtoneSounds';

export default function SoundSettingsScreen({ navigation }: any) {
  const { profile, reloadProfile } = useAuth();
  const [customSounds, setCustomSounds] = useState<any[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  
  const [soundToTrim, setSoundToTrim] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.custom_sounds) setCustomSounds(profile.custom_sounds);
    return () => stopSampleSound();
  }, [profile]);

  const handlePlay = async (sound: any) => {
    if (playingId === sound.soundID) {
      stopSampleSound();
      setPlayingId(null);
    } else {
      stopSampleSound();
      await playSampleSound(sound, sound.startTime || 0, sound.endTime || 45, () => setPlayingId(null));
      setPlayingId(sound.soundID);
    }
  };

  const handleSelect = async (sound: any) => {
    try {
      await supabase.from('profiles').update({ 
        call_ringtone: sound.url,
        call_ringtone_start: sound.startTime || 0,
        call_ringtone_end: sound.endTime || 45
      }).eq('id', profile.id);
      await reloadProfile();
      stopSampleSound();
      setPlayingId(null);
    } catch (e) {
      console.log("Error selecting sound", e);
    }
  };

  const confirmDelete = (soundId: string) => {
    const soundToDelete = customSounds.find(s => s.soundID === soundId);
    if (profile.call_ringtone === soundToDelete?.url) {
      return alert("Cannot Delete: You cannot delete the sound that is currently active.");
    }
    setDeleteTarget(soundId);
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    const updated = customSounds.filter(s => s.soundID !== deleteTarget);
    await supabase.from('profiles').update({ custom_sounds: updated }).eq('id', profile.id);
    setCustomSounds(updated);
    setDeleteTarget(null);
    await reloadProfile();
  };

  const handleUpload = async () => {
    if (customSounds.length >= 5) return alert('Limit Reached: Max 5 sounds allowed.');
    setUploading(true);
    try {
      const newSound = await uploadCustomSound(profile.id);
      if (newSound) setSoundToTrim(newSound);
    } catch (e: any) {
      alert('Upload Failed: ' + e.message);
    } finally {
      setUploading(false);
    }
  };

  const saveTrim = async (start: number, end: number) => {
    if (!soundToTrim) return;
    const newSound = { ...soundToTrim, startTime: start, endTime: end };
    const updated = [...customSounds, newSound];
    await supabase.from('profiles').update({ custom_sounds: updated }).eq('id', profile.id);
    setCustomSounds(updated);
    await reloadProfile();
    setSoundToTrim(null);
  };

  const renderRow = (sound: any, isCustom = false) => {
    const isSelected = profile?.call_ringtone === sound.url;
    const isPlaying = playingId === sound.soundID;

    return (
      <TouchableOpacity 
        key={sound.soundID} 
        style={[styles.row, isSelected && styles.rowSelected]}
        onPress={() => handleSelect(sound)}
        onLongPress={() => isCustom && confirmDelete(sound.soundID)}
        delayLongPress={400}
      >
        <TouchableOpacity style={styles.playBtn} onPress={(e) => { e.stopPropagation(); handlePlay(sound); }}>
          <Ionicons name={isPlaying ? "pause" : "play"} size={20} color={isSelected ? "#000" : "#22c55e"} />
        </TouchableOpacity>

        <View style={{ flex: 1, marginLeft: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[styles.rowText, isSelected && { color: '#000', fontWeight: '800', flex: 1 }]} numberOfLines={1}>
              {sound.title}
            </Text>
            {isSelected && (
              <View style={styles.currentBadge}>
                <Text style={styles.currentBadgeText}>CURRENT</Text>
              </View>
            )}
          </View>
          <Text style={[styles.tapToSelect, isSelected && { color: '#000' }]}>
            {isSelected ? 'This is your active ringtone' : (isCustom ? 'Tap to set • Long press to delete' : 'Tap to set default')}
          </Text>
        </View>
        {isSelected && <Ionicons name="checkmark-circle" size={24} color="#000" />}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <TopBar title="Ringtone" showBack onBack={() => navigation.goBack()} />
      
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerArea}>
          <View style={{ flex: 1 }} />
          <View style={styles.logoContainer}>
            <Image source={require('../../assets/images/infinit_logo.png')} style={styles.logo} />
            <Text style={styles.premiumText}>Premium Sounds</Text>
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            {customSounds.length < 5 && (
              <TouchableOpacity onPress={handleUpload} disabled={uploading} style={styles.uploadBtn}>
                {uploading ? <ActivityIndicator size="small" color="#000" /> : <Ionicons name="add" size={20} color="#000" />}
              </TouchableOpacity>
            )}
          </View>
        </View>

        <Text style={styles.subtitle}>Default Call Sound</Text>
        {STANDARD_RINGTONES.map((sound) => renderRow(sound))}

        <Text style={[styles.subtitle, { marginTop: 30 }]}>My Uploaded Sounds ({customSounds.length}/5)</Text>
        <Text style={styles.guideText}>Tap to set default. Long press to delete.</Text>

        {customSounds.length === 0 ? (
          <Text style={styles.emptyText}>Tap the green + to upload.</Text>
        ) : (
          customSounds.map((sound) => renderRow(sound, true))
        )}
      </ScrollView>

      <AudioTrimmer 
        visible={!!soundToTrim} 
        sound={soundToTrim} 
        onClose={() => setSoundToTrim(null)} 
        onSave={saveTrim} 
      />

      {/* CUSTOM DELETE ALERT MODAL */}
      <Modal visible={!!deleteTarget} transparent animationType="fade">
        <View style={styles.alertOverlay}>
          <View style={styles.alertBox}>
            <Image source={require('../../assets/images/infinit_logo.png')} style={styles.alertLogo} />
            <Text style={styles.alertTitle}>Delete Sound</Text>
            <Text style={styles.alertSub}>Are you sure you want to delete this sound?</Text>
            
            <View style={styles.alertActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setDeleteTarget(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteBtn} onPress={executeDelete}>
                <Text style={styles.deleteText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40 },
  headerArea: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 30 },
  logoContainer: { alignItems: 'center', flex: 2 },
  logo: { width: 80, height: 80, borderRadius: 20, marginBottom: 10 },
  premiumText: { color: '#FFD700', fontSize: 18, fontWeight: '800', letterSpacing: 1 },
  uploadBtn: { backgroundColor: '#22c55e', width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  subtitle: { color: '#6d7382', fontSize: 13, fontWeight: '600', marginBottom: 16, marginTop: 10 },
  guideText: { color: '#6d7382', fontSize: 12, fontStyle: 'italic', marginBottom: 12 },
  emptyText: { color: '#6d7382', fontStyle: 'italic', fontSize: 14, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' },
  rowSelected: { backgroundColor: '#22c55e', borderRadius: 12, paddingHorizontal: 12, borderBottomWidth: 0, marginVertical: 4 },
  playBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: '#2a2a2a', alignItems: 'center', justifyContent: 'center' },
  rowText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  tapToSelect: { color: '#6d7382', fontSize: 11, marginTop: 4 },
  
  currentBadge: { backgroundColor: '#000', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  currentBadgeText: { color: '#22c55e', fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },

  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  alertBox: { width: '85%', backgroundColor: '#0a0a0a', borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: '#1f1f1f' },
  alertLogo: { width: 70, height: 70, marginBottom: 16 },
  alertTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  alertSub: { color: '#aab0bd', fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  alertActions: { flexDirection: 'row', gap: 12, width: '100%' },
  cancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#1f1f1f', alignItems: 'center' },
  cancelText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  deleteBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#ef4444', alignItems: 'center' },
  deleteText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
