import { NativeModules, Platform } from 'react-native';
import { createAudioPlayer } from 'expo-audio';
import { supabase } from './supabase';
import * as DocumentPicker from 'expo-document-picker';

const { LuConnectRingtone } = NativeModules;

export const STANDARD_RINGTONES = [
  { title: 'Samsung Call Sound', url: 'samsung.mp3', asset: require('../../assets/sounds/samsung.mp3'), soundID: 'samsung' },
];

let currentPlayer = null;
let currentTimer = null;

export const playSampleSound = async (sound, startTime = 0, endTime = 45, onComplete = () => {}) => {
  try {
    if (currentPlayer) {
      currentPlayer.remove();
      currentPlayer = null;
    }
    if (currentTimer) {
      clearTimeout(currentTimer);
      currentTimer = null;
    }

    const source = sound.asset ? sound.asset : { uri: sound.url };
    currentPlayer = createAudioPlayer(source);
    
    if (startTime > 0) {
      await currentPlayer.seekTo(startTime);
    }
    currentPlayer.play();

    // Auto-stop exactly at endTime
    if (endTime && endTime > startTime) {
      const durationMs = (endTime - startTime) * 1000;
      currentTimer = setTimeout(() => {
        stopSampleSound();
        onComplete();
      }, durationMs);
    }
  } catch (e) {
    console.log('Play error:', e);
  }
};

export const stopSampleSound = async () => {
  if (currentTimer) {
    clearTimeout(currentTimer);
    currentTimer = null;
  }
  if (currentPlayer) {
    try {
      currentPlayer.pause();
      currentPlayer.remove();
      currentPlayer = null;
    } catch (e) {}
  }
};

export const uploadCustomSound = async (userId) => {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    copyToCacheDirectory: true,
  });

  if (result.canceled) return null;

  const file = result.assets[0];
  const fileExt = file.name.split('.').pop();
  const fileName = `${userId}_${Date.now()}.${fileExt}`;
  const filePath = `user_ringtones/${fileName}`;

  const response = await fetch(file.uri);
  const blob = await response.blob();
  const arrayBuffer = await new Response(blob).arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from('announcements')
    .upload(filePath, arrayBuffer, { contentType: `audio/${fileExt}` });

  if (uploadError) throw uploadError;

  const { data: { publicUrl } } = supabase.storage.from('announcements').getPublicUrl(filePath);

  return { title: file.name, url: publicUrl, soundID: fileName };
};
