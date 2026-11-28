import React, { useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useCallStore } from '../lib/globalState';
import { navigationRef } from '../navigation/navigationRef';

export default function GlobalCallListener() {
  const { profile } = useAuth();
  const { setIncomingCall } = useCallStore();

  useEffect(() => {
    if (!profile?.id) return;
    console.log('GlobalCallListener: Listening for calls on', profile.id);

    const channel = supabase.channel('global_calls_listener')
      .on(
        'postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'active_calls' }, 
        async (payload) => {
          const { caller_id, receiver_id, id } = payload.new;

          // 1. If I am the caller, navigate to the call screen immediately
          if (caller_id === profile.id) {
            console.log('📞 Outgoing call started, navigating...');
            
            const { data: receiverProfile } = await supabase
              .from('profiles')
              .select('id, full_name, avatar_url')
              .eq('id', receiver_id)
              .single();

            if (navigationRef.isReady()) {
              navigationRef.navigate('AudioCallScreen', {
                callId: id,
                isIncoming: false,
                otherUser: receiverProfile || { id: receiver_id, full_name: 'Unknown' }, 
              });
            }
            return;
          }

          // 2. If I am the receiver, trigger the incoming call store
          if (receiver_id === profile.id) {
            console.log('🔥 DB Trigger: Incoming call received!', payload);

            const { data: callerProfile } = await supabase
              .from('profiles')
              .select('id, full_name, avatar_url')
              .eq('id', caller_id)
              .single();

            if (callerProfile) {
              setIncomingCall(true, {
                ...callerProfile,
                callId: id
              });
              
              // Optionally, auto-navigate to the AudioCall screen
              if (navigationRef.isReady()) {
                 navigationRef.navigate('AudioCallScreen', {
                  callId: id,
                  isIncoming: true,
                  otherUser: callerProfile,
                });
              }
            }
          }
        }
      )
      .subscribe((status) => {
        console.log('GlobalCallListener Status:', status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.id]);

  return null;
}
