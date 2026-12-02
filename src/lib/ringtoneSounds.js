import { NativeModules } from 'react-native';
const { LuConnectRingtone } = NativeModules;

export const playSampleSound = async (sound) => {
  if (sound && sound.url) {
    await LuConnectRingtone.playSound(sound.url);
  }
};

export const stopSampleSound = async () => {
  // Android RingtoneManager.stop() requires the specific ringtone instance. 
  // For simple sample playback, playing a new one overrides the previous.
};

const NotificationSounds = {
  getNotifications: async (type = 'notification') => {
    return await LuConnectRingtone.getNotifications(type);
  }
};

export default NotificationSounds;
