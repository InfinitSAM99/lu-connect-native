import React, { useState } from 'react';
import { 
  View, Text, StyleSheet, ScrollView, Image, ActivityIndicator, 
  TouchableOpacity, Alert, Modal, TextInput, KeyboardAvoidingView, Platform 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import TopBar from '../components/TopBar';

const renderPreviewText = (text: string) => {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, index) => {
    if (part.match(urlRegex)) {
      return <Text key={index} style={{ color: '#3b82f6' }}>{part}</Text>;
    }
    return <Text key={index}>{part}</Text>;
  });
};

export default function AnnouncementsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth(); 
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState<'my_uni' | 'admin'>('my_uni');
  
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', description: '' });
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isPosting, setIsPosting] = useState(false);

  const queryKey = ['announcements', activeTab, profile?.university_id];

  const loadAnnouncements = async () => {
    let query = supabase
      .from('announcements')
      .select('*')
      .eq('is_published', true)
      .order('is_pinned', { ascending: false })
      .order('published_at', { ascending: false });

    if (activeTab === 'my_uni') {
      if (!profile?.university_id) return [];
      // My University: specific university, NOT admin
      query = query.eq('university_id', profile.university_id).eq('is_admin', false);
    } else {
      // Admin Tab: ONLY admin posts (no university filter)
      query = query.eq('is_admin', true);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const authorIds = [...new Set((data || []).map((a) => a.author_id).filter(Boolean))];
    let authorMap: Record<string, any> = {};
    if (authorIds.length > 0) {
      const { data: profiles } = await supabase.from('profiles').select('id, full_name, avatar_url, is_verified').eq('is_bot', false).in('id', authorIds);
      (profiles || []).forEach((p) => { authorMap[p.id] = p; });
    }

    return (data || []).map((a) => ({ ...a, profiles: authorMap[a.author_id] || null }));
  };

  const annQuery = useQuery({ queryKey, staleTime: 5 * 60 * 1000, queryFn: loadAnnouncements });
  const items = annQuery.data || [];
  const loading = annQuery.isLoading;
  const error = annQuery.error?.message || '';

  const handleDelete = (id: string) => {
    Alert.alert('Delete Announcement', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          const { error } = await supabase.from('announcements').delete().eq('id', id);
          if (error) Alert.alert('Error', error.message);
          else queryClient.invalidateQueries({ queryKey: ['announcements'] });
      }}
    ]);
  };

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.7,
    });
    if (!result.canceled) setSelectedImage(result.assets[0].uri);
  };

  const handlePost = async () => {
    if (!form.title.trim() || !form.description.trim()) return Alert.alert('Error', 'Title and description required.');
    setIsPosting(true);

    try {
      let imageUrl = null;
      if (selectedImage) {
        const fileExt = selectedImage.split('.').pop();
        const fileName = `${Date.now()}.${fileExt}`;
        const filePath = `announcements/${fileName}`;

        const response = await fetch(selectedImage);
        const blob = await response.blob();
        const arrayBuffer = await new Response(blob).arrayBuffer();

        const { error: uploadError } = await supabase.storage.from('announcements').upload(filePath, arrayBuffer, { contentType: `image/${fileExt}` });
        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage.from('announcements').getPublicUrl(filePath);
        imageUrl = publicUrl;
      }

      // Insert as Student (is_admin: false) with their university
      const { error: insertError } = await supabase.from('announcements').insert({
        title: form.title,
        description: form.description,
        author_id: profile.id,
        university_id: profile.university_id,
        is_admin: false,
        is_published: true,
        image_url: imageUrl,
        published_at: new Date().toISOString(),
      });

      if (insertError) throw insertError;

      setShowCreate(false);
      setForm({ title: '', description: '' });
      setSelectedImage(null);
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    } catch (e: any) {
      Alert.alert('Failed to post', e.message);
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <TopBar centeredHero title="Announcements" subtitle={activeTab === 'admin' ? 'Updates from LU Connect Admin' : 'Updates from your university'} showBack={false} centerIcon={<Ionicons name="megaphone" size={72} color="#ef4444" />} />

      {/* TABS */}
      <View style={styles.tabContainer}>
        <TouchableOpacity style={[styles.tab, activeTab === 'my_uni' && styles.activeTab]} onPress={() => setActiveTab('my_uni')}>
          <Text style={[styles.tabText, activeTab === 'my_uni' && styles.activeTabText]}>{profile?.university_name || 'My University'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === 'admin' && styles.activeTab]} onPress={() => setActiveTab('admin')}>
          <Text style={[styles.tabText, activeTab === 'admin' && styles.activeTabText]}>Admin</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 + insets.bottom }}>
        {loading ? (
          <ActivityIndicator color="#ef4444" style={{ marginTop: 32 }} />
        ) : error ? (
          <View style={styles.emptyBox}><Ionicons name="alert-circle" size={40} color="#ef4444" /><Text style={styles.emptyTitle}>Failed to load</Text><Text style={styles.emptySub}>{error}</Text></View>
        ) : items.length === 0 ? (
          <View style={styles.emptyBox}><Ionicons name="megaphone-outline" size={40} color="#6d7382" /><Text style={styles.emptyTitle}>No announcements yet</Text><Text style={styles.emptySub}>Check back later</Text></View>
        ) : (
          items.map((a: any) => {
            const isOwner = a.author_id === profile?.id;
            // Admin posts use the LU logo, Student posts use their uploaded image
            const imageSource = a.image_url 
              ? { uri: a.image_url } 
              : require('../../assets/images/infinit_logo.png');

            return (
              <TouchableOpacity key={a.id} style={styles.feedItem} activeOpacity={0.8} onPress={() => navigation.navigate('AnnouncementDetail', { announcement: a })}>
                <View style={styles.imageContainer}>
                  <Image source={imageSource} style={styles.coverImage} resizeMode="cover" />
                  {a.is_pinned && <View style={styles.pinnedBadge}><Text style={styles.pinnedText}>PINNED</Text></View>}
                  {isOwner && (
                    <TouchableOpacity style={styles.deleteBtn} onPress={(e) => { e.stopPropagation(); handleDelete(a.id); }}>
                      <Ionicons name="trash-outline" size={20} color="#fff" />
                    </TouchableOpacity>
                  )}
                </View>

                <View style={styles.textContainer}>
                  <Text style={styles.cardTitle} numberOfLines={2}>{a.title}</Text>
                  <Text style={styles.cardDesc} numberOfLines={2}>{renderPreviewText(a.description)}</Text>
                  <View style={styles.cardFooter}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="person-circle-outline" size={16} color="#6d7382" />
                      <Text style={styles.authorText}>{a.profiles?.full_name || 'Admin'}</Text>
                    </View>
                    <Text style={{ fontSize: 12, color: '#6d7382' }}>{new Date(a.published_at).toLocaleDateString()}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* FAB BUTTON: ONLY shows on My University Tab */}
      {activeTab === 'my_uni' && (
        <TouchableOpacity style={[styles.fab, { bottom: insets.bottom + 20 }]} onPress={() => setShowCreate(true)}>
          <Ionicons name="add" size={32} color="#fff" />
        </TouchableOpacity>
      )}

      {/* CREATE MODAL */}
      <Modal visible={showCreate} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Announcement</Text>
              <TouchableOpacity onPress={() => setShowCreate(false)}><Ionicons name="close" size={28} color="#fff" /></TouchableOpacity>
            </View>
            <ScrollView>
              <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
                {selectedImage ? <Image source={{ uri: selectedImage }} style={styles.pickerImage} /> : <View style={styles.pickerPlaceholder}><Ionicons name="image-outline" size={40} color="#6d7382" /><Text style={{ color: '#6d7382', marginTop: 8 }}>Upload Cover Image</Text></View>}
              </TouchableOpacity>
              <TextInput style={styles.input} placeholder="Announcement Title" placeholderTextColor="#6d7382" value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} />
              <TextInput style={[styles.input, { height: 120, textAlignVertical: 'top' }]} placeholder="Details..." placeholderTextColor="#6d7382" multiline value={form.description} onChangeText={(t) => setForm({ ...form, description: t })} />
              <TouchableOpacity style={[styles.postBtn, isPosting && { opacity: 0.5 }]} onPress={handlePost} disabled={isPosting}>
                {isPosting ? <ActivityIndicator color="#000" /> : <Text style={styles.postBtnText}>Post to {profile?.university_name}</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  tabContainer: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 16, gap: 12 },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 12, backgroundColor: '#0a0a0a', borderWidth: 1, borderColor: '#1f1f1f' },
  activeTab: { backgroundColor: '#ef4444', borderColor: '#ef4444' },
  tabText: { color: '#6d7382', fontWeight: '600', fontSize: 14 },
  activeTabText: { color: '#fff', fontWeight: '700' },
  emptyBox: { alignItems: 'center', padding: 40, backgroundColor: '#0a0a0a', borderRadius: 14, marginTop: 12, borderWidth: 1, borderColor: '#1f1f1f' },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#fff', marginTop: 12 },
  emptySub: { fontSize: 13, color: '#6d7382', marginTop: 4, textAlign: 'center' },
  feedItem: { marginBottom: 24 },
  imageContainer: { position: 'relative', width: '100%', height: 180, borderRadius: 16, overflow: 'hidden', backgroundColor: '#1f1f1f', marginBottom: 12 },
  coverImage: { width: '100%', height: '100%' },
  pinnedBadge: { position: 'absolute', top: 12, left: 12, backgroundColor: '#ef4444', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  pinnedText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  deleteBtn: { position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(239, 68, 68, 0.9)', padding: 8, borderRadius: 20 },
  textContainer: { paddingHorizontal: 4 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#fff', marginBottom: 6, lineHeight: 24 },
  cardDesc: { fontSize: 14, color: '#aab0bd', lineHeight: 20, marginBottom: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  authorText: { fontSize: 13, color: '#fff', fontWeight: '600' },
  fab: { position: 'absolute', right: 20, width: 60, height: 60, borderRadius: 30, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center', elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#0a0a0a', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  imagePicker: { width: '100%', height: 180, backgroundColor: '#1f1f1f', borderRadius: 16, marginBottom: 16, overflow: 'hidden' },
  pickerImage: { width: '100%', height: '100%' },
  pickerPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: '#1f1f1f', borderRadius: 12, padding: 16, color: '#fff', fontSize: 16, marginBottom: 16 },
  postBtn: { backgroundColor: '#ef4444', padding: 16, borderRadius: 12, alignItems: 'center', marginBottom: 20 },
  postBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
