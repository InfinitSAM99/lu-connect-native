import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Image, Alert, Modal, TextInput, KeyboardAvoidingView, Platform, Animated, Dimensions, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import ChatThemePicker from '../components/ChatThemePicker';
import { THEMES } from '../lib/chatThemes';

const { width: SCREEN_W } = Dimensions.get('window');

// Right Drawer Component for the Report Screen
function RightDrawer({ open, onClose, children }: any) {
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
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)', opacity: fadeAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View style={[styles.drawerContainer, { transform: [{ translateX: slideAnim }] }]}>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

export default function ChatInfoScreen({ route, navigation }: any) {
  const { conversationId, otherUser, isBlocked: initialBlocked } = route.params;
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();
  const myId = profile?.id;

  const [isBlocked, setIsBlocked] = useState(initialBlocked || false);
  const [disappearing, setDisappearing] = useState('off');
  const [showDisappearingList, setShowDisappearingList] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState('classic');
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [showBlockAction, setShowBlockAction] = useState(false);

  // Report Drawer State
  const [reportDrawerOpen, setReportDrawerOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    loadSettings();
    
    const ch = supabase.channel(`chat-info-${conversationId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversations', filter: `id=eq.${conversationId}` }, (payload: any) => {
        const secs = payload.new.disappearing_ttl_seconds;
        if (!secs) setDisappearing('off');
        else if (secs === 43200) setDisappearing('12 hours');
        else if (secs === 86400) setDisappearing('24 hours');
        else if (secs === 172800) setDisappearing('48 hours');
      })
      .subscribe();

    return () => { supabase.removeChannel(ch); };
  }, [conversationId, myId]);

  const loadSettings = async () => {
    if (!myId) return;
    const [memberRes, convRes] = await Promise.all([
      supabase.from('conversation_members').select('theme').eq('conversation_id', conversationId).eq('user_id', myId).maybeSingle(),
      supabase.from('conversations').select('disappearing_ttl_seconds').eq('id', conversationId).maybeSingle()
    ]);
    
    if (memberRes.data) setActiveTheme(memberRes.data.theme || 'classic');
    if (convRes.data && convRes.data.disappearing_ttl_seconds) {
      const secs = convRes.data.disappearing_ttl_seconds;
      if (secs === 43200) setDisappearing('12 hours');
      else if (secs === 86400) setDisappearing('24 hours');
      else if (secs === 172800) setDisappearing('48 hours');
      else setDisappearing('off');
    } else {
      setDisappearing('off');
    }
  };

  const handleBlockToggle = async () => {
    if (!myId || !otherUser?.id) return;
    const newStatus = !isBlocked;
    setIsBlocked(newStatus);
    setShowBlockAction(false);

    try {
      if (newStatus) {
        await supabase.from('blocked_users').insert({ blocker_id: myId, blocked_id: otherUser.id });
      } else {
        await supabase.from('blocked_users').delete().eq('blocker_id', myId).eq('blocked_id', otherUser.id);
      }
      navigation.goBack();
    } catch (e: any) {
      setIsBlocked(!newStatus);
      Alert.alert('Error', e.message);
    }
  };

  const handleDisappearingSelect = async (val: string, label: string) => {
    setDisappearing(val);
    setShowDisappearingList(false);
    let secs = null;
    if (val === '12 hours') secs = 43200;
    else if (val === '24 hours') secs = 86400;
    else if (val === '48 hours') secs = 172800;
    
    // 1. Update the conversation setting
    await supabase.from('conversations').update({ 
      disappearing_ttl_seconds: secs,
      last_timer_updated_by: myId 
    }).eq('id', conversationId);

    // 2. Insert the system message directly into the chat
    let text = '';
    if (!secs) text = 'You turned off disappearing messages.';
    else if (secs === 43200) text = 'You changed disappearing messages to 12 hours.';
    else if (secs === 86400) text = 'You changed disappearing messages to 24 hours.';
    else if (secs === 172800) text = 'You changed disappearing messages to 48 hours.';
    
    await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: myId,
      content: text,
      attachment_type: 'system'
    });
  };

  const submitReport = async () => {
    if (!reportReason.trim() || !myId || !otherUser?.id) return;
    setSubmittingReport(true);
    try {
      const { error } = await supabase.from('reports').insert({
        reporter_id: myId,
        target_type: 'user',
        target_id: otherUser.id,
        reason: reportReason.trim(),
        status: 'pending'
      });
      if (error) throw error;
      setReportDrawerOpen(false);
      setReportReason('');
      Alert.alert('Report Sent', 'Thank you. Our team will review this report.');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to submit report');
    } finally {
      setSubmittingReport(false);
    }
  };

  const avatarUrl = otherUser?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${otherUser?.full_name || 'U'}`;
  const displayName = isBlocked ? 'LU Connect User' : otherUser?.full_name;

  const getDisappearingLabel = (val: string) => {
    if (val === 'off') return 'Off';
    if (val === '12 hours') return '12 Hours';
    if (val === '24 hours') return '24 Hours';
    if (val === '48 hours') return '48 Hours';
    return val;
  };

  // Stepper Row Component
  const StepperRow = ({ icon, title, desc, onPress, isLast, destructive, expanded, onToggleExpand, showList }: any) => (
    <View style={{ marginBottom: 0 }}>
      <TouchableOpacity style={styles.stepperRow} onPress={onPress || onToggleExpand} activeOpacity={0.7}>
        <View style={styles.stepperLineWrap}>
          <View style={[styles.stepperDot, destructive && { borderColor: isBlocked ? '#22c55e' : '#ef4444' }]} />
          {!isLast && <View style={[styles.stepperLine, destructive && { backgroundColor: isBlocked ? '#22c55e' : '#ef4444' }]} />}
        </View>
        <View style={styles.stepperContent}>
          <View style={styles.rowHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <View style={styles.iconBg}>
                <Ionicons name={icon} size={24} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, destructive && { color: isBlocked ? '#22c55e' : '#ef4444' }]}>{title}</Text>
                {desc && <Text style={styles.rowDesc}>{desc}</Text>}
              </View>
            </View>
          </View>
        </View>
      </TouchableOpacity>
      
      {/* Expanding Block Button */}
      {destructive && expanded && (
        <View style={{ paddingHorizontal: 20, paddingBottom: 20, paddingLeft: 60 }}>
          <TouchableOpacity onPress={handleBlockToggle} style={{ backgroundColor: isBlocked ? '#22c55e' : '#ef4444', paddingVertical: 16, borderRadius: 12, alignItems: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>{isBlocked ? 'Unblock User' : 'Block User'}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Expanding Disappearing Messages List */}
      {showList && expanded && (
        <View style={{ paddingLeft: 60, paddingBottom: 20, paddingRight: 20 }}>
          {['off', '12 hours', '24 hours', '48 hours'].map((val) => (
            <TouchableOpacity
              key={val}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' }}
              onPress={() => handleDisappearingSelect(val, getDisappearingLabel(val))}
            >
              <Text style={{ color: disappearing === val ? '#22c55e' : '#fff', fontSize: 16, fontWeight: disappearing === val ? '700' : '500' }}>
                {getDisappearingLabel(val)}
              </Text>
              {disappearing === val && <Ionicons name="checkmark-circle" size={22} color="#22c55e" />}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 4, marginRight: 12 }}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>Chat Info Settings</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        
        {/* PROFILE HEADER */}
        <View style={{ alignItems: 'center', paddingVertical: 30 }}>
          <TouchableOpacity onPress={() => setImageModalOpen(true)} disabled={isBlocked}>
            {isBlocked ? (
              <View style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: '#1f1f1f', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="person" size={40} color="#3f3f46" />
              </View>
            ) : (
              <Image source={{ uri: avatarUrl }} style={{ width: 100, height: 100, borderRadius: 50, borderWidth: 2, borderColor: '#1f1f1f' }} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Profile', { id: otherUser.id })} disabled={isBlocked}>
            <Text style={{ color: '#fff', fontSize: 24, fontWeight: '700', marginTop: 14 }}>{displayName}</Text>
          </TouchableOpacity>
        </View>

        {/* THIN DIVIDER */}
        <View style={{ height: 1, backgroundColor: '#1f1f1f', marginHorizontal: 20, marginBottom: 10 }} />

        {/* SINGLE LONG VERTICAL STEPPER */}
        <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
          
          <StepperRow
            icon="color-palette"
            title="Change Theme"
            onPress={() => setThemePickerOpen(true)}
          />

          <StepperRow
            icon="timer-outline"
            title="Disappearing Messages"
            desc={`Currently ${getDisappearingLabel(disappearing)}`}
            showList={true}
            onToggleExpand={() => setShowDisappearingList(!showDisappearingList)}
            expanded={showDisappearingList}
          />

          <StepperRow
            icon={isBlocked ? "lock-open" : "lock-closed"}
            title={isBlocked ? "Unblock User" : "Block User"}
            desc={isBlocked ? "You cannot message each other" : "They will not be able to message you"}
            destructive={true}
            onToggleExpand={() => setShowBlockAction(!showBlockAction)}
            expanded={showBlockAction}
          />

          <StepperRow
            icon="warning"
            title="Report User"
            desc="Send a report to the admin team"
            onPress={() => setReportDrawerOpen(true)}
            isLast={true}
          />
        </View>
      </ScrollView>

      {/* IMAGE VIEWER MODAL */}
      <Modal visible={imageModalOpen} transparent animationType="fade" onRequestClose={() => setImageModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity style={{ position: 'absolute', top: 50, right: 20, zIndex: 10 }} onPress={() => setImageModalOpen(false)}>
            <Ionicons name="close" size={30} color="#fff" />
          </TouchableOpacity>
          <Image source={{ uri: avatarUrl }} style={{ width: '100%', height: '80%' }} resizeMode="contain" />
        </View>
      </Modal>

      {/* FULL SCREEN REPORT DRAWER */}
      <RightDrawer open={reportDrawerOpen} onClose={() => setReportDrawerOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View style={styles.drawerHeader}>
            <TouchableOpacity onPress={() => setReportDrawerOpen(false)} style={{ padding: 4 }}><Ionicons name="close" size={26} color="#fff" /></TouchableOpacity>
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#fff', flex: 1, textAlign: 'center', marginRight: 26 }}>Report User</Text>
          </View>

          <ScrollView contentContainerStyle={{ padding: 24 }}>
            <View style={{ alignItems: 'center', marginBottom: 24 }}>
              <Image source={require('../../assets/images/infinit_logo.png')} style={{ width: 100, height: 40, resizeMode: 'contain' }} />
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 16 }}>Report an Issue</Text>
              <Text style={{ color: '#a1a1aa', fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 }}>
                Please describe why you are reporting this user. The LU Connect Admin team will review this immediately.
              </Text>
            </View>

            <View style={{ backgroundColor: '#0a0a0a', borderRadius: 16, borderWidth: 1, borderColor: '#1f1f1f', padding: 16, marginBottom: 24 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                 <Ionicons name="person-circle-outline" size={26} color="#ef4444" />
                 <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>{displayName}</Text>
              </View>
              
              <TextInput
                style={{ color: '#fff', fontSize: 16, minHeight: 150, textAlignVertical: 'top' }}
                placeholder="Type your reason here..."
                placeholderTextColor="#3f3f46"
                multiline
                value={reportReason}
                onChangeText={setReportReason}
              />
            </View>

            <TouchableOpacity 
              style={{ backgroundColor: '#ef4444', padding: 18, borderRadius: 16, alignItems: 'center', opacity: (!reportReason.trim() || submittingReport) ? 0.5 : 1 }}
              onPress={submitReport}
              disabled={!reportReason.trim() || submittingReport}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>{submittingReport ? 'Sending...' : 'Submit Report'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </RightDrawer>

      <ChatThemePicker
        open={themePickerOpen}
        current={activeTheme}
        onNavigate={(screen) => navigation.navigate(screen)}
        onSelect={(themeId) => {
          setThemePickerOpen(false);
          const isPremium = profile?.subscription_tier === 'premium';
          const isLocked = !isPremium && themeId !== 'default' && themeId !== 'classic';
          if (isLocked) { Alert.alert('Premium Required'); return; }
          const selectedTheme = THEMES[themeId as keyof typeof THEMES];
          if (selectedTheme) navigation.navigate('ThemeCustomizerScreen', { theme: selectedTheme, conversationId });
        }}
        onClose={() => setThemePickerOpen(false)}
        isPremium={profile?.subscription_tier === 'premium'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' },
  
  stepperRow: { flexDirection: 'row', paddingVertical: 20 }, 
  stepperLineWrap: { width: 28, alignItems: 'center', marginTop: 10, marginRight: 8 },
  stepperDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: '#22c55e', backgroundColor: '#000', zIndex: 2 },
  stepperLine: { position: 'absolute', top: 24, bottom: -28, width: 2, backgroundColor: '#22c55e', zIndex: 1 },
  stepperContent: { flex: 1 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconBg: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { color: '#fff', fontSize: 17, fontWeight: '600' },
  rowDesc: { color: '#6d7382', fontSize: 14, marginTop: 6, lineHeight: 20 },

  drawerContainer: { position: 'absolute', top: 0, right: 0, bottom: 0, width: SCREEN_W * 0.90, backgroundColor: '#050505', borderTopLeftRadius: 24, borderBottomLeftRadius: 24, shadowColor: '#000', shadowOffset: { width: -4, height: 0 }, shadowOpacity: 0.5, shadowRadius: 10, elevation: 20 },
  drawerHeader: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' },
});
