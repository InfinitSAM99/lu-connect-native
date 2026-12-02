import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { LiveKitRoom, AudioSession, useLocalParticipant, useRNE2EEManager, useRoomContext } from '@livekit/react-native';
import { RoomEvent } from 'livekit-client'; // <--- FIXED CRASH
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { tapLight, tapHeavy } from '../lib/haptics';
import LULogo from '../components/LULogo';
import { useCallRingtone } from '../hooks/useCallRingtone';

const RENDER_BASE_URL = 'https://lu-connect-push.onrender.com';

export default function AudioCallScreen({ route, navigation }: any) {
  const { otherUser, isIncoming, callId: initialCallId, conversationId } = route.params || {};
  const { profile: me } = useAuth();
  const insets = useSafeAreaInsets();

  const [callStatus, setCallStatus] = useState<'ringing' | 'active' | 'ended'>(isIncoming ? 'active' : 'ringing');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  useCallRingtone(isIncoming && callStatus === 'ringing');

  const [callId, setCallId] = useState(initialCallId);
  const [livekitToken, setLivekitToken] = useState<string | null>(null);
  const [livekitUrl, setLivekitUrl] = useState<string | null>(null);
  const [sharedKey, setSharedKey] = useState<string | null>(null);

  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(pulseAnim, { toValue: 1, duration: 2000, easing: Easing.out(Easing.ease), useNativeDriver: true })
    ).start();
  }, []);

  useEffect(() => {
    (async () => { await AudioSession.startAudioSession(); })();
    return () => { AudioSession.stopAudioSession(); };
  }, []);

  useEffect(() => {
    if (!isIncoming && !callId && me?.id && otherUser?.id) {
      (async () => {
        const { data } = await supabase.from('active_calls').insert({
          caller_id: me.id, receiver_id: otherUser.id, status: 'ringing',
        }).select().single();
        if (data) setCallId(data.id);
      })();
    }
  }, [isIncoming, callId, me, otherUser]);

  const handleEndCall = async (finalStatus = 'ended') => {
    tapHeavy();
    setCallStatus('ended');
    setLivekitToken(null);
    setLivekitUrl(null);
    if (callId) await supabase.from('active_calls').update({ status: finalStatus }).eq('id', callId);
    if (conversationId) {
      const callMsg = finalStatus === 'declined' ? 'Declined Call' : (finalStatus === 'missed' ? 'Missed Call' : 'Audio Call');
      await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: isIncoming ? otherUser.id : me.id,
        content: callMsg, attachment_type: 'call',
      });
    }
    setTimeout(() => {
      if (navigation.canGoBack()) navigation.goBack();
      else navigation.navigate('Feed');
    }, 2000); // Wait 2 seconds before leaving so they see the error
  };

  // 30s timeout if caller is ringing
  useEffect(() => {
    if (isIncoming || callStatus !== 'ringing') return;
    const timeout = setTimeout(async () => {
      if (callStatus === 'ringing') {
        setConnectionError('User is not responding');
        if (callId) await supabase.from('active_calls').update({ status: 'missed' }).eq('id', callId);
        handleEndCall('missed');
      }
    }, 30000);
    return () => clearTimeout(timeout);
  }, [callStatus, isIncoming, callId]);

  useEffect(() => {
    if (!callId) return;
    const channel = supabase.channel(`call:${callId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'active_calls', filter: `id=eq.${callId}` }, (payload) => {
        if (payload.new.status === 'accepted') { setCallStatus('active'); tapLight(); }
        else if (payload.new.status === 'declined' || payload.new.status === 'ended' || payload.new.status === 'missed') {
          setConnectionError('Call declined or missed');
          handleEndCall('ended');
        }
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [callId]);

  // Poll fallback
  useEffect(() => {
    if (!callId || callStatus !== 'ringing') return;
    const interval = setInterval(async () => {
      const { data } = await supabase.from('active_calls').select('status').eq('id', callId).single();
      if (data?.status === 'accepted') setCallStatus('active');
      else if (data?.status === 'declined' || data?.status === 'ended' || data?.status === 'missed') {
        setConnectionError('Call ended');
        handleEndCall('ended');
      }
    }, 1500);
    return () => clearInterval(interval);
  }, [callId, callStatus]);

  // 15s LiveKit connection timeout
  useEffect(() => {
    if (callStatus !== 'active' || livekitToken) return;
    const timeout = setTimeout(() => {
      setConnectionError('Connection failed. The other user might be offline.');
      handleEndCall('ended');
    }, 15000);
    return () => clearTimeout(timeout);
  }, [callStatus, livekitToken]);

  useEffect(() => {
    if (callStatus !== 'active' || !me?.id || !callId || livekitToken) return;
    (async () => {
      try {
        const roomName = `call_${callId}`;
        const response = await fetch(`${RENDER_BASE_URL}/livekit-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomName, participantName: me.id, participantId: me.id }),
        });
        if (!response.ok) throw new Error(`Server ${response.status}`);
        const data = await response.json();
        if (data?.token && data?.url && data?.sharedKey) {
          setLivekitToken(data.token);
          setLivekitUrl(data.url);
          setSharedKey(data.sharedKey);
        } else {
          setConnectionError('Could not get LiveKit token.');
          handleEndCall('ended');
        }
      } catch (e: any) {
        setConnectionError(e.message);
        handleEndCall('ended');
      }
    })();
  }, [callStatus, me, callId, livekitToken]);

  const avatarUrl = otherUser?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${otherUser?.full_name || 'User'}`;
  const pulseScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] });
  const pulseOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] });

  if (callStatus === 'active' && livekitToken && livekitUrl && sharedKey) {
    return <ActiveRoom
      token={livekitToken}
      url={livekitUrl}
      sharedKey={sharedKey}
      otherUser={otherUser}
      avatarUrl={avatarUrl}
      onEndCall={() => handleEndCall('ended')}
    />;
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 }]}>
      <LinearGradient colors={['rgba(239,68,68,0.15)', '#000000', '#000000']} style={StyleSheet.absoluteFillObject} />
      <View style={styles.topBranding}><LULogo size={36} animate={false} /><Text style={styles.brandTitle}>LU CALL</Text></View>
      <View style={styles.header}>
        <View style={{ width: 160, height: 160, justifyContent: 'center', alignItems: 'center' }}>
          <Animated.View style={[styles.pulseRing, { transform: [{ scale: pulseScale }], opacity: pulseOpacity }]} />
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        </View>
        <Text style={styles.name}>{otherUser?.full_name || 'Unknown'}</Text>
        <View style={{ alignItems: 'center', height: 40 }}>
          {connectionError ? (
            <Text style={[styles.statusText, { color: '#ef4444', textAlign: 'center', fontWeight: 'bold' }]}>{connectionError}</Text>
          ) : (
            <Text style={[styles.statusText, callStatus === 'active' && { color: '#22c55e' }]}>
              {callStatus === 'ringing' && 'Ringing...'}
              {callStatus === 'active' && !livekitToken && 'Connecting to LiveKit...'}
              {callStatus === 'ended' && 'Call Ended'}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.controls}>
        <TouchableOpacity style={styles.endCallBtn} onPress={() => handleEndCall('ended')}>
          <Ionicons name="call" size={32} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function ActiveRoom({ token, url, sharedKey, otherUser, avatarUrl, onEndCall }: any) {
  const e2eeManager = useRNE2EEManager({ sharedKey, dataChannelEncryption: true });
  return (
    <LiveKitRoom 
      token={token} 
      serverUrl={url} 
      connect={true} 
      audio={true} 
      video={false} 
      options={{ e2ee: e2eeManager }}
      onDisconnected={onEndCall}
    >
      <ActiveCallView otherUser={otherUser} onEndCall={onEndCall} avatarUrl={avatarUrl} />
    </LiveKitRoom>
  );
}

function ActiveCallView({ otherUser, onEndCall, avatarUrl }: any) {
  const { isMicrophoneEnabled, localParticipant } = useLocalParticipant();
  const [isMuted, setIsMuted] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const room = useRoomContext();

  useEffect(() => {
    const handleDisconnect = () => onEndCall();
    room.on(RoomEvent.ParticipantDisconnected, handleDisconnect);
    return () => {
      room.off(RoomEvent.ParticipantDisconnected, handleDisconnect);
    };
  }, [room, onEndCall]);

  useEffect(() => {
    const interval = setInterval(() => setCallDuration(prev => prev + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const toggleMute = async () => {
    if (localParticipant) {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
      setIsMuted(!isMicrophoneEnabled);
    }
  };

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <View style={styles.container}>
      <LinearGradient colors={['rgba(34,197,94,0.15)', '#000000', '#000000']} style={StyleSheet.absoluteFillObject} />
      <View style={styles.topBranding}><LULogo size={36} animate={false} /><Text style={styles.brandTitle}>LU CALL</Text></View>
      <View style={styles.header}>
        <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        <Text style={styles.name}>{otherUser?.full_name || 'Unknown'}</Text>
        <Text style={[styles.statusText, { color: '#22c55e' }]}>{fmt(callDuration)}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, backgroundColor: 'rgba(34,197,94,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 }}>
          <Ionicons name="lock-closed" size={14} color="#22c55e" />
          <Text style={{ color: '#22c55e', fontSize: 12, fontWeight: '600', marginLeft: 6 }}>End-to-end encrypted</Text>
        </View>
      </View>
      <View style={styles.controls}>
        <View style={styles.optionRow}>
          <TouchableOpacity style={[styles.optionBtn, isMuted && { backgroundColor: '#fff' }]} onPress={toggleMute}>
            <Ionicons name={isMuted ? 'mic-off' : 'mic'} size={26} color={isMuted ? '#000' : '#fff'} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.endCallBtn} onPress={onEndCall}>
          <Ionicons name="call" size={32} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', justifyContent: 'space-between', alignItems: 'center', paddingTop: 40, paddingBottom: 40 },
  topBranding: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  brandTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 4 },
  header: { alignItems: 'center', marginTop: 40 },
  pulseRing: { position: 'absolute', width: 140, height: 140, borderRadius: 70, borderWidth: 2, borderColor: '#ef4444' },
  avatar: { width: 140, height: 140, borderRadius: 70, borderWidth: 3, borderColor: '#ef4444' },
  name: { color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 24, marginBottom: 8 },
  statusText: { color: '#a1a1aa', fontSize: 16, fontWeight: '600' },
  controls: { width: '100%', alignItems: 'center', paddingBottom: 40 },
  optionRow: { flexDirection: 'row', gap: 30, marginBottom: 40 },
  optionBtn: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#1f1f1f', alignItems: 'center', justifyContent: 'center' },
  endCallBtn: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center' },
});
