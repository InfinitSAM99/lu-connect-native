import notifee, { AndroidImportance, AndroidCategory } from '@notifee/react-native';
import { Platform } from 'react-native';

export async function displayIncomingCallNotification(callerName: string, callId: string, callerId: string, callerAvatar?: string) {
  try {
    if (Platform.OS !== 'android') return;
    const channelId = await notifee.createChannel({
      id: 'incoming_calls_v3', name: 'Incoming Calls', importance: AndroidImportance.HIGH, sound: 'default', vibration: true, vibrationPattern: [300, 500, 300, 500], bypassDnd: true, lockscreenVisibility: 1,
    });
    await notifee.displayNotification({
      title: `Incoming Call`, body: `${callerName} is calling on LU Connect`,
      data: { type: 'incoming_call', callId, callerId, callerName, callerAvatar: callerAvatar || '' },
      android: {
        channelId, category: AndroidCategory.CALL, importance: AndroidImportance.HIGH,
        fullScreenAction: { id: 'default', mainComponent: 'com.infinitsam.luconnectnative.MainActivity' },
        actions: [{ title: 'Decline', pressAction: { id: 'decline' } }, { title: 'Answer', pressAction: { id: 'answer' } }],
        ongoing: true, autoCancel: false, color: '#ef4444', timeoutAfter: 60000,
      },
    });
  } catch (e) { console.log("Failed to display call notification:", e); }
}
