import './src/lib/cryptoPolyfill';
import { registerGlobals } from '@livekit/react-native';

// Initialize WebRTC Globals
registerGlobals();
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Linking, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import notifee, { EventType } from '@notifee/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './src/context/ThemeContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import AppLockScreen from './src/screens/AppLockScreen';
import GlobalCallListener from './src/components/GlobalCallListener';
import IncomingCallOverlay from './src/components/IncomingCallOverlay';
import OfflineBanner from './src/components/OfflineBanner';
import Toast from 'react-native-toast-message';
import { toastConfig } from './src/components/PremiumToast';
import { navigationRef } from './src/navigation/navigationRef';
import { TopLoader } from './src/components/TopLoader';
import { initPushNotifications } from './src/lib/notifications';
import { supabase } from './src/lib/supabase';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 60 * 24,
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      retry: 1,
    },
  },
});

function PushNotificationManager() {
  const { profile } = useAuth();

  useEffect(() => {
    if (profile?.id) {
      console.log('Requesting Push Notification Token for:', profile.id);
      initPushNotifications(profile.id);
    }
  }, [profile?.id]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(async (response) => {
      const actionId = response.actionIdentifier;
      const userText = response.userText;
      const data = response.notification.request.content.data;

      // 1. Handle Quick Reply
      if (actionId === 'reply' && userText) {
        console.log('Reply from notification:', userText);
        const receiverId = data?.referenceId;

        if (receiverId) {
          const { data: authData } = await supabase.auth.getUser();
          const senderId = authData?.user?.id;

          if (senderId) {
            await supabase.from('messages').insert({
              sender_id: senderId,
              receiver_id: receiverId,
              content: userText,
            });
          }
        }
        return; // Stop processing deep links if we just replied
      }

      // 2. Handle Deep Links (Expanded for all notification types)
      if (navigationRef.isReady()) {
        if (data?.link) {
          const link = String(data.link);
          
          if (link.startsWith('/post/') || link.startsWith('/posts/')) {
            navigationRef.navigate('PostDetail', { id: link.replace(/\/posts?\//, '') });
          } 
          else if (link.startsWith('/chat/')) {
            navigationRef.navigate('Conversation', { id: link.replace('/chat/', '') });
          }
          else if (link.startsWith('/profile/')) {
            navigationRef.navigate('Profile', { id: link.replace('/profile/', '') });
          }
          else if (link.startsWith('/group/')) {
            navigationRef.navigate('GroupDetail', { id: link.replace('/group/', '') });
          }
          else if (link.startsWith('/event/')) {
            navigationRef.navigate('EventDetail', { id: link.replace('/event/', '') });
          }
          else if (link === '/marketplace') {
            navigationRef.navigate('Marketplace');
          }
          else if (link === '/announcements') {
            navigationRef.navigate('Announcements');
          }
          else if (link === '/notifications') {
            navigationRef.navigate('Notifications');
          }
          else if (link === '/' && (data?.type === 'account' || data?.type === 'report_update')) {
            navigationRef.navigate('Notifications');
          }
          return;
        }

        // Fallback for Chat Messages sent via NTFY if link is missing
        if (data?.type === 'chat' || data?.tags?.includes('chat')) {
          if (data?.referenceId) {
            navigationRef.navigate('Conversation', { id: data.referenceId });
          } else {
            navigationRef.navigate('Messages');
          }
        } 
      }
    });
    return () => subscription.remove();
  }, []);

  return null;
}

// Handle Notifee background actions
notifee.onBackgroundEvent(async ({ type, detail }) => {
  const { notification, pressAction } = detail;

  if (type === EventType.ACTION_PRESS && notification?.data) {
    if (pressAction?.id === 'answer') {
      // Navigate to call screen when app opens
      const data = notification.data;
      // Use setTimeout to wait for navigation to be ready if app was cold started
      setTimeout(() => {
        if (navigationRef.isReady()) {
          navigationRef.navigate('AudioCallScreen', {
            callId: data.callId,
            isIncoming: true,
            otherUser: { 
              id: data.callerId, 
              full_name: data.callerName,
              avatar_url: data.callerAvatar 
            },
          });
        }
      }, 1000);
    } else if (pressAction?.id === 'decline') {
      await supabase.from('active_calls').update({ status: 'declined' }).eq('id', notification.data.callId);
    }
    await notifee.cancelNotification(notification.id);
  }
});

// Handle Notifee actions (Answer/Decline) when app is in background
notifee.onBackgroundEvent(async ({ type, detail }) => {
  const { notification, pressAction } = detail;
  if (!notification?.data) return;

  if (type === EventType.ACTION_PRESS) {
    if (pressAction?.id === 'answer') {
      await supabase.from('active_calls').update({ status: 'accepted' }).eq('id', notification.data.callId);
    } else if (pressAction?.id === 'decline') {
      await supabase.from('active_calls').update({ status: 'declined' }).eq('id', notification.data.callId);
    }
    await notifee.cancelNotification(notification.id);
  }
});

export default function App() {
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [checkingLock, setCheckingLock] = useState(true);

  // Handle Notifee actions when app is in FOREGROUND
  useEffect(() => {
    return notifee.onForegroundEvent(({ type, detail }) => {
      const { notification, pressAction } = detail;
      if (!notification?.data) return;

      if (type === EventType.ACTION_PRESS) {
        if (pressAction?.id === 'answer' && navigationRef.isReady()) {
          navigationRef.navigate('AudioCallScreen', {
            callId: notification.data.callId,
            isIncoming: true,
            otherUser: { 
              id: notification.data.callerId, 
              full_name: notification.data.callerName,
              avatar_url: notification.data.callerAvatar 
            },
          });
        } else if (pressAction?.id === 'decline') {
          supabase.from('active_calls').update({ status: 'declined' }).eq('id', notification.data.callId);
        }
        notifee.cancelNotification(notification.id);
      }
    });
  }, []);

  useEffect(() => {
    const handleDeepLink = async (event: any) => {
      const url = event.url;
      if (!url) return;

      // 1. Handle Incoming Call from NTFY
      if (url.includes('auth-callback') && url.includes('callId=')) {
        const query = url.split('?')[1];
        const params = new URLSearchParams(query);
        const callId = params.get('callId');
        const callerId = params.get('callerId');

        if (callId && callerId) {
          const { data: callerProfile } = await supabase.from('profiles').select('id, full_name, avatar_url').eq('id', callerId).single();
          if (navigationRef.isReady()) {
            navigationRef.navigate('AudioCallScreen', {
              callId: callId,
              isIncoming: true,
              otherUser: callerProfile || { id: callerId, full_name: 'Unknown' },
            });
          }
        }
        return;
      }

      // 2. Handle Auth Callback from Web Login
      if (url.includes('auth-callback')) {
        const params = new URLSearchParams(url.split('#')[1]);
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');

        if (accessToken && refreshToken) {
          try {
            await AsyncStorage.removeItem('lu:cachedProfile');
            await AsyncStorage.removeItem('lu:cachedUser');
            
            await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          } catch (e) {
            console.error('Auth callback error:', e);
          }
        }
        return; // Stop processing navigation for auth links
      }

      // 3. Handle Standard Deep Links (Browser Links)
      if (!navigationRef.isReady()) return;

      const path = url.replace('https://luconnect.app', '').replace('luconnect://', '');
      const parts = path.split('/').filter(Boolean);

      if (parts[0] === 'profile' && parts[1]) navigationRef.navigate('Profile', { id: parts[1] });
      else if (parts[0] === 'reel' && parts[1]) navigationRef.navigate('Video', { startReelId: parts[1] });
      else if (parts[0] === 'post' && parts[1]) navigationRef.navigate('PostDetail', { id: parts[1] });
      else if (parts[0] === 'reset-password') navigationRef.navigate('ResetPassword');
    };

    const handleInitialURL = async () => {
      const initialURL = await Linking.getInitialURL();
      if (initialURL) handleDeepLink({ url: initialURL });
    };
    handleInitialURL();
    const subscription = Linking.addEventListener('url', handleDeepLink);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    (async () => {
      const lockEnabled = await AsyncStorage.getItem('pref_app_lock');
      if (lockEnabled === 'true') setIsAppLocked(true);
      setCheckingLock(false);
    })();
  }, []);

  if (checkingLock) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  if (isAppLocked) return <AppLockScreen onUnlock={() => setIsAppLocked(false)} />;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <PushNotificationManager />
            <OfflineBanner />
            <TopLoader />
            <AppNavigator />
            <GlobalCallListener />
            <IncomingCallOverlay />
            <Toast config={toastConfig} />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
