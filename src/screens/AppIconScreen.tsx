import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Image,
  ActivityIndicator, Dimensions, Animated, Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { setAlternateAppIcon } from 'expo-alternate-app-icons';
import { APP_ICONS } from '../lib/appIcons';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const ITEM_HEIGHT = 140;

export default function AppIconScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState(0);
  const [selectedIcon, setSelectedIcon] = useState<any>(APP_ICONS[0]);
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollY = useRef(new Animated.Value(0)).current;
  const flatListRef = useRef<Animated.FlatList<any>>(null);
  const HEADER_HEIGHT = 150;
  const CENTER_OFFSET = (SCREEN_H - HEADER_HEIGHT) / 2 - (ITEM_HEIGHT / 2);

  const handleApply = async () => {
    setStep(3);
    try {
      // Map your UI IDs to the exact names we put in app.json
      const idMap: any = {
        'default': null,     // null resets to the main app icon
        'gold': 'Icon2',
        'dark': 'Icon3',
        'vip': 'Icon4',
        'premium': 'Icon5',
        'vip2': 'Icon6'
      };

      const targetIconName = idMap[selectedIcon.id];

      // Call the native API
      await setAlternateAppIcon(targetIconName);
      
      // If successful, move to step 4 (Success screen)
      setStep(4);
    } catch (e: any) {
      setStep(2); // Go back to confirm screen if it fails
      Alert.alert('Error', 'Failed to change icon: ' + e.message);
    }
  };

  useEffect(() => {
    if (step === 1 && flatListRef.current) {
      setTimeout(() => {
        flatListRef.current?.scrollToOffset({
          offset: activeIndex * ITEM_HEIGHT,
          animated: true,
        });
      }, 100);
    }
  }, [step]);

  if (step === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>LU PRO ICONS</Text>
          <View style={{ width: 28 }} />
        </View>

        <View style={styles.centerContent}>
          <View style={styles.introIconWrap}>
            <Ionicons name="apps" size={60} color="#FFD700" />
          </View>
          <Text style={styles.introTitle}>Personalize your App</Text>
          <Text style={styles.introSub}>
            Choose from exclusive LU Connect icons to make your home screen stand out. Tap continue to pick your style.
          </Text>
        </View>

        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
          <TouchableOpacity onPress={() => setStep(1)}>
            <LinearGradient colors={['#FFDF00', '#D4AF37']} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Continue</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (step === 1) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setStep(0)} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>LU PRO ICONS</Text>
          <View style={{ width: 28 }} />
        </View>

        <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
          <Text style={styles.title}>Choose your style</Text>
          <Text style={styles.subtitle}>Scroll to browse and tap to select.</Text>
        </View>

        <View style={{ flex: 1 }}>
          <Animated.FlatList
            ref={flatListRef}
            data={APP_ICONS}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            snapToInterval={ITEM_HEIGHT}
            decelerationRate="fast"
            bounces={false}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              {
                useNativeDriver: true,
                listener: (event: any) => {
                  const index = Math.round(event.nativeEvent.contentOffset.y / ITEM_HEIGHT);
                  if (index >= 0 && index < APP_ICONS.length && index !== activeIndex) {
                    setActiveIndex(index);
                    setSelectedIcon(APP_ICONS[index]);
                  }
                },
              }
            )}
            scrollEventThrottle={16}
            contentContainerStyle={{
              paddingTop: CENTER_OFFSET,
              paddingBottom: CENTER_OFFSET,
              paddingHorizontal: 20
            }}
            renderItem={({ item, index }) => {
              const inputRange = [
                (index - 1) * ITEM_HEIGHT,
                index * ITEM_HEIGHT,
                (index + 1) * ITEM_HEIGHT,
              ];

              const opacity = scrollY.interpolate({
                inputRange,
                outputRange: [0.2, 1, 0.2],
                extrapolate: 'clamp',
              });

              const scale = scrollY.interpolate({
                inputRange,
                outputRange: [0.8, 1, 0.8],
                extrapolate: 'clamp',
              });

              const isSelected = selectedIcon.id === item.id;

              return (
                <Animated.View style={{
                  height: ITEM_HEIGHT,
                  opacity,
                  transform: [{ scale }],
                  justifyContent: 'center'
                }}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedIcon(item);
                      flatListRef.current?.scrollToOffset({
                        offset: index * ITEM_HEIGHT,
                        animated: true,
                      });
                    }}
                    style={[
                      styles.listCard,
                      isSelected && styles.listCardSelected
                    ]}
                  >
                    <View style={styles.imageContainer}>
                      <Image source={item.image} style={styles.listImage} />
                    </View>

                    <Text style={[
                      styles.listLabel,
                      isSelected && { color: '#FFD700' }
                    ]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                </Animated.View>
              );
            }}
          />
        </View>

        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
          <TouchableOpacity onPress={() => setStep(2)}>
            <LinearGradient colors={['#FFDF00', '#D4AF37']} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Apply {selectedIcon.name}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (step === 2) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setStep(1)} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>CONFIRM ICON</Text>
          <View style={{ width: 28 }} />
        </View>

        <View style={styles.centerContent}>
          <View style={styles.largeImageContainer}>
            <Image source={selectedIcon?.image} style={styles.largeImage} />
          </View>
          <Text style={styles.confirmTitle}>Apply {selectedIcon?.name}?</Text>
          <Text style={styles.confirmSub}>This will replace the LU Connect icon on your home screen.</Text>
        </View>

        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
          <TouchableOpacity onPress={handleApply}>
            <LinearGradient colors={['#FFDF00', '#D4AF37']} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Yes, Change Icon</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setStep(1)} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (step === 3) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#FFD700" />
        <Text style={styles.loadingTitle}>Changing Icon...</Text>
        <Text style={styles.loadingSub}>Please wait a moment</Text>
      </View>
    );
  }

  if (step === 4) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={60} color="#000" />
        </View>
        <Text style={styles.doneTitle}>Icon Applied!</Text>
        <Text style={styles.doneSub}>Your new LU Connect icon is ready on your home screen.</Text>

        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20, width: '100%' }]}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <LinearGradient colors={['#FFDF00', '#D4AF37']} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Done</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 },
  backBtn: { padding: 4 },
  headerTitle: { color: '#fff', fontSize: 14, fontWeight: '800', letterSpacing: 1.5 },

  title: { color: '#fff', fontSize: 24, fontWeight: '800', marginBottom: 8 },
  subtitle: { color: '#6d7382', fontSize: 14, lineHeight: 20 },

  centerContent: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },

  introIconWrap: { width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,215,0,0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 30, borderWidth: 2, borderColor: '#FFD700' },
  introTitle: { color: '#fff', fontSize: 28, fontWeight: '900', marginBottom: 10, textAlign: 'center' },
  introSub: { color: '#6d7382', fontSize: 15, textAlign: 'center', lineHeight: 22 },

  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0a0a0a',
    borderRadius: 20,
    padding: 12,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#1f1f1f',
    height: ITEM_HEIGHT - 10,
  },
  listCardSelected: {
    borderColor: '#FFD700',
    backgroundColor: 'rgba(255, 215, 0, 0.05)',
  },
  imageContainer: {
    width: 100,
    height: 100,
    borderRadius: 16,
    overflow: 'hidden',
    marginRight: 16,
    backgroundColor: '#000',
  },
  listImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  listLabel: {
    color: '#888',
    fontSize: 18,
    fontWeight: '700',
  },

  largeImageContainer: {
    width: 200,
    height: 200,
    borderRadius: 40,
    overflow: 'hidden',
    marginBottom: 30,
    borderWidth: 3,
    borderColor: '#FFD700',
  },
  largeImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  confirmTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginBottom: 10, textAlign: 'center' },
  confirmSub: { color: '#6d7382', fontSize: 15, textAlign: 'center', lineHeight: 22 },

  loadingTitle: { color: '#fff', fontSize: 20, fontWeight: '700', marginTop: 20 },
  loadingSub: { color: '#6d7382', fontSize: 14, marginTop: 8 },

  successIcon: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#FFD700', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  doneTitle: { color: '#fff', fontSize: 28, fontWeight: '900', marginBottom: 10 },
  doneSub: { color: '#6d7382', fontSize: 15, textAlign: 'center', paddingHorizontal: 20, lineHeight: 22 },

  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 16, backgroundColor: '#000' },
  primaryBtn: { paddingVertical: 18, borderRadius: 16, alignItems: 'center' },
  primaryBtnText: { color: '#000', fontSize: 16, fontWeight: '900' },
  secondaryBtn: { paddingVertical: 18, alignItems: 'center', marginTop: 8 },
  secondaryBtnText: { color: '#6d7382', fontSize: 16, fontWeight: '600' },
});
