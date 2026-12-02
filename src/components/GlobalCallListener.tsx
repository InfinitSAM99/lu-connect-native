import { useEffect } from 'react';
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

          // Outgoing: caller navigates to call screen
          if (caller_id === profile.id) {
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

          // Incoming: ONLY show overlay. Overlay owns navigation on accept.
          if (receiver_id === profile.id) {
            const { data: callerProfile } = await supabase
              .from('profiles')
              .select('id, full_name, avatar_url')
              .eq('id', caller_id)
              .single();

            if (callerProfile) {
              setIncomingCall(true, { ...callerProfile, callId: id });
            }
          }
        }
      )
      .subscribe((status) => {
        console.log('GlobalCallListener Status:', status);
      });

    return () => { supabase.removeChannel(channel); };
  }, [profile?.id]);

  return null;
}
