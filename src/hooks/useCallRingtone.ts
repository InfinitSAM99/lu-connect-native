import { useEffect, useRef } from 'react';
import { createAudioPlayer } from 'expo-audio';
import { useAuth } from '../context/AuthContext';

export function useCallRingtone(isIncomingCall: boolean) {
  const { profile } = useAuth();
  const playerRef = useRef<any>(null);

  useEffect(() => {
    if (isIncomingCall) {
      const playRingtone = async () => {
        try {
          // If no custom ringtone is set, default to the Samsung sound
          const ringtoneUrl = profile?.call_ringtone || 'samsung.mp3';
          const startTime = profile?.call_ringtone_start || 0;

          let source;
          if (ringtoneUrl === 'samsung.mp3') {
            source = require('../../assets/sounds/samsung.mp3');
          } else {
            source = { uri: ringtoneUrl };
          }

          playerRef.current = createAudioPlayer(source);
          
          if (startTime > 0) {
            await playerRef.current.seekTo(startTime);
          }
          
          playerRef.current.play();
          playerRef.current.loop = true; // Loop while ringing
        } catch (e) {
          console.log('Incoming ringtone error:', e);
        }
      };
      playRingtone();
    } else {
      // Stop ringing when call is answered, declined, or overlay closes
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch (e) {}
        playerRef.current = null;
      }
    }

    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch (e) {}
        playerRef.current = null;
      }
    };
  }, [isIncomingCall, profile?.call_ringtone, profile?.call_ringtone_start]);
}
