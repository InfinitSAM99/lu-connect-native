import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export default function BlockedChatScreen({ route, navigation }: any) {
  const { conversationId, otherUser, iBlockedThem: initialIBlockedThem } = route.params;
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();
  const myId = profile?.id;
  
  const [loading, setLoading] = useState(false);
  const [amIBlocker, setAmIBlocker] = useState(initialIBlockedThem || false);

  const handleUnblock = async () => {
    setLoading(true);
    await supabase.from('blocked_users').delete().eq('blocker_id', myId).eq('blocked_id', otherUser.id);
    setLoading(false);
    navigation.goBack(); // Return to messages, where chat will now appear normally
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6, marginRight: 6 }}>
          <Ionicons name="chevron-back" size={26} color="#fff" />
        </TouchableOpacity>
        <Text style={{ flex: 1, color: '#fff', fontSize: 18, fontWeight: '700' }}>Chat</Text>
        <TouchableOpacity onPress={() => navigation.navigate('ChatInfoScreen', { conversationId, otherUser })} style={{ padding: 8 }}>
          <Ionicons name="settings" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Body */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 }}>
        {amIBlocker ? (
          <>
            <Ionicons name="lock-closed" size={80} color="#ef4444" style={{ marginBottom: 24 }} />
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '700', textAlign: 'center', marginBottom: 12 }}>You blocked this user.</Text>
            <Text style={{ color: '#6d7382', fontSize: 15, textAlign: 'center', marginBottom: 40 }}>You can't message them or see their profile. Unblock them to restore access.</Text>
            <TouchableOpacity onPress={handleUnblock} disabled={loading} style={{ backgroundColor: '#ef4444', paddingVertical: 16, paddingHorizontal: 40, borderRadius: 30, flexDirection: 'row', alignItems: 'center' }}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Unblock User</Text>}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Ionicons name="ban" size={80} color="#6d7382" style={{ marginBottom: 24 }} />
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '700', textAlign: 'center', marginBottom: 12 }}>You are blocked</Text>
            <Text style={{ color: '#6d7382', fontSize: 15, textAlign: 'center', marginBottom: 40 }}>This user has blocked you. You can't message them or see their profile. You can choose to block them too.</Text>
            <TouchableOpacity onPress={() => navigation.navigate('ChatInfoScreen', { conversationId, otherUser })} style={{ backgroundColor: '#1f1f1f', borderWidth: 1, borderColor: '#3f3f46', paddingVertical: 16, paddingHorizontal: 40, borderRadius: 30 }}>
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Manage in Chat Info</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' },
});
