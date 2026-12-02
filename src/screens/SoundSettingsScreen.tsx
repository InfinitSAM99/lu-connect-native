import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import NotificationSounds, { playSampleSound, stopSampleSound } from 'react-native-notification-sounds';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import TopBar from '../components/TopBar';

export default function SoundSettingsScreen({ navigation }: any) {
  const { profile, reloadProfile } = useAuth();
  const [sounds, setSounds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchSounds() {
      try {
        if (Platform.OS === 'android') {
          const list = await NotificationSounds.getNotifications('notification');
          setSounds(list);
        }
      } catch (e) {
        console.log('Failed to fetch sounds:', e);
      } finally {
        setLoading(false);
      }
    }
    fetchSounds();
    return () => stopSampleSound();
  }, []);

  const handlePlay = (sound: any) => {
    if (playingId === sound.soundID) {
      stopSampleSound();
      setPlayingId(null);
    } else {
      playSampleSound(sound);
      setPlayingId(sound.soundID);
    }
  };

  const handleSelect = async (sound: any) => {
    if (!profile?.is_pro) {
      Alert.alert('LU Pro Required', 'Upgrade to LU Pro to change your call ringtone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Upgrade', onPress: () => navigation.navigate('SubscriptionScreen') }
      ]);
      return;
    }

    setSaving(true);
    // Save the URI of the selected sound to the database
    await supabase.from('profiles').update({ call_ringtone: sound.url }).eq('id', profile.id);
    await reloadProfile();
    setSaving(false);
    stopSampleSound();
    setPlayingId(null);
  };

  return (
    <View style={styles.container}>
      <TopBar title="Ringtone" showBack onBack={() => navigation.goBack()} />
      
      {loading ? (
        <ActivityIndicator size="large" color="#ef4444" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.subtitle}>Standard ringtones</Text>
          
          {sounds.map((sound) => {
            const isSelected = profile?.call_ringtone === sound.url;
            const isPlaying = playingId === sound.soundID;

            return (
              <TouchableOpacity 
                key={sound.soundID} 
                style={styles.row}
                onPress={() => handleSelect(sound)}
                activeOpacity={0.7}
              >
                <View style={styles.rowLeft}>
                  <TouchableOpacity 
                    style={styles.playBtn} 
                    onPress={(e) => {
                      e.stopPropagation();
                      handlePlay(sound);
                    }}
                  >
                    <Ionicons name={isPlaying ? "pause" : "play"} size={20} color="#22c55e" />
                  </TouchableOpacity>
                  <Text style={[styles.rowText, isSelected && { color: '#ef4444' }]} numberOfLines={1}>
                    {sound.title}
                  </Text>
                </View>
                {isSelected && (
                  <Ionicons name="checkmark" size={24} color="#22c55e" />
                )}
              </TouchableOpacity>
            );
          })}
          
          {!profile?.is_pro && (
            <View style={styles.proBanner}>
              <Text style={styles.proBannerText}>Upgrade to LU Pro to unlock custom ringtones.</Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40 },
  subtitle: { color: '#6d7382', fontSize: 13, fontWeight: '600', marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 16, flex: 1 },
  playBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: '#2a2a2a', alignItems: 'center', justifyContent: 'center' },
  rowText: { color: '#fff', fontSize: 16, fontWeight: '500', flex: 1 },
  proBanner: { marginTop: 40, padding: 20, backgroundColor: 'rgba(255, 215, 0, 0.1)', borderRadius: 12, borderWidth: 1, borderColor: '#FFD700', alignItems: 'center' },
  proBannerText: { color: '#FFD700', fontSize: 14, fontWeight: '600', textAlign: 'center' }
});
