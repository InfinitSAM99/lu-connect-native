import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { createAudioPlayer } from 'expo-audio';

interface Props {
  visible: boolean;
  sound: any;
  onClose: () => void;
  onSave: (start: number, end: number) => void;
}

export default function AudioTrimmer({ visible, sound, onClose, onSave }: Props) {
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(45);
  const [isPlaying, setIsPlaying] = useState(false);
  
  const playerRef = useRef<any>(null);
  const timerRef = useRef<any>(null);
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      stopAudio();
      setStartTime(0);
      setEndTime(45);
    }
  }, [visible]);

  const stopAudio = () => {
    if (playerRef.current) {
      playerRef.current.pause();
      playerRef.current.remove();
      playerRef.current = null;
    }
    if (timerRef.current) clearInterval(timerRef.current);
    setIsPlaying(false);
    progressAnim.stopAnimation();
    progressAnim.setValue(0);
  };

  const togglePlay = async () => {
    if (isPlaying) {
      stopAudio();
    } else {
      stopAudio();
      try {
        const source = sound.asset ? sound.asset : { uri: sound.url };
        playerRef.current = createAudioPlayer(source);
        await playerRef.current.seekTo(startTime);
        playerRef.current.play();
        setIsPlaying(true);

        const durationMs = (endTime - startTime) * 1000;
        
        // Animate the ring
        progressAnim.setValue(0);
        Animated.timing(progressAnim, {
          toValue: 1,
          duration: durationMs,
          easing: Easing.linear,
          useNativeDriver: false,
        }).start();

        // Stop when it reaches the end
        timerRef.current = setTimeout(() => {
          stopAudio();
        }, durationMs);
      } catch (e) {
        console.log('Playback error:', e);
      }
    }
  };

  const handleStartChange = (val: number) => {
    setStartTime(val);
    if (val + 45 > endTime) {
      setEndTime(val + 45);
    }
  };

  const handleEndChange = (val: number) => {
    if (val - startTime > 45) {
      setEndTime(startTime + 45);
    } else if (val <= startTime) {
      setEndTime(startTime + 1);
    } else {
      setEndTime(val);
    }
  };

  // Helper to draw the circular progress using border width trick
  const ringRotation = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>Trim Sound</Text>
            <TouchableOpacity onPress={() => { stopAudio(); onClose(); }}>
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.topTimeBox}>
            <Text style={styles.topTimeText}>{Math.floor(endTime - startTime)}s</Text>
          </View>

          <View style={styles.waveformContainer}>
            <View style={styles.waveformLine} />
            <View style={[styles.waveformBox, { width: 50 + (endTime - startTime) * 3 }]}>
              <Text style={{ color: '#000', fontWeight: '800' }}>
                {Math.floor(startTime)}s - {Math.floor(endTime)}s
              </Text>
            </View>
          </View>

          <Text style={styles.timeLabel}>{Math.floor(startTime)}s - {Math.floor(endTime)}s</Text>

          <Text style={styles.sliderLabel}>Start Time</Text>
          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={300}
            value={startTime}
            onValueChange={handleStartChange}
            minimumTrackTintColor="#22c55e"
            maximumTrackTintColor="#1f1f1f"
            thumbTintColor="#22c55e"
          />

          <Text style={styles.sliderLabel}>End Time</Text>
          <Slider
            style={styles.slider}
            minimumValue={startTime + 1}
            maximumValue={startTime + 45}
            value={endTime}
            onValueChange={handleEndChange}
            minimumTrackTintColor="#22c55e"
            maximumTrackTintColor="#1f1f1f"
            thumbTintColor="#22c55e"
          />

          {/* PLAY BUTTON WITH PROGRESS RING */}
          <TouchableOpacity style={styles.playBtn} onPress={togglePlay}>
            <View style={{ width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }}>
              {/* Background Ring */}
              <View style={styles.progressRingBg} />
              
              {/* Animated Progress Ring */}
              <Animated.View style={[
                styles.progressRing, 
                { transform: [{ rotate: ringRotation }] }
              ]}>
                <View style={styles.progressRingHalf} />
              </Animated.View>
              
              <Ionicons name={isPlaying ? "pause" : "play"} size={20} color="#22c55e" style={{ position: 'absolute' }} />
            </View>
            <Text style={styles.playBtnText}>{isPlaying ? 'Playing...' : 'Play Preview'}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.saveBtn} onPress={() => { stopAudio(); onSave(startTime, endTime); }}>
            <Text style={styles.saveText}>Save & Add to List</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'flex-end' },
  container: { backgroundColor: '#0a0a0a', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { color: '#fff', fontSize: 20, fontWeight: '800' },
  topTimeBox: { alignSelf: 'center', backgroundColor: '#1f1f1f', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, marginBottom: 20 },
  topTimeText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  waveformContainer: { height: 80, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  waveformLine: { position: 'absolute', width: '100%', height: 40, backgroundColor: '#1f1f1f', borderRadius: 8 },
  waveformBox: { height: 50, borderRadius: 12, borderWidth: 2, borderColor: '#fff', backgroundColor: '#22c55e', justifyContent: 'center', alignItems: 'center' },
  timeLabel: { color: '#22c55e', fontSize: 24, fontWeight: '800', textAlign: 'center', marginBottom: 20 },
  sliderLabel: { color: '#aab0bd', fontSize: 14, marginBottom: 8 },
  slider: { width: '100%', height: 40, marginBottom: 20 },
  
  playBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(34, 197, 94, 0.1)', padding: 16, borderRadius: 12, marginBottom: 16 },
  playBtnText: { color: '#22c55e', fontSize: 16, fontWeight: '700', marginLeft: 12 },
  
  progressRingBg: { position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#1f1f1f' },
  progressRing: { position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#22c55e', borderLeftColor: 'transparent', borderBottomColor: 'transparent' },
  progressRingHalf: { width: '100%', height: '100%' },

  saveBtn: { backgroundColor: '#22c55e', padding: 16, borderRadius: 12, alignItems: 'center' },
  saveText: { color: '#000', fontSize: 16, fontWeight: '800' },
});
