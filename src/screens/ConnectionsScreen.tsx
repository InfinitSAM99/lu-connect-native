import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Image, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import TopNav from '../components/TopNav';
import { TopLoader } from '../components/TopLoader';
import { useLoader } from '../lib/loader';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import TopBar from '../components/TopBar';
import VerifiedBadge from '../components/VerifiedBadge';

const PAGE = 15;

async function loadFollowLists(profileId: string) {
  const [followingRes, followersRes, profileRes] = await Promise.all([
    supabase.from('follows').select('following_id, created_at').eq('follower_id', profileId).eq('status', 'accepted').order('created_at', { ascending: false }),
    supabase.from('follows').select('follower_id, created_at').eq('following_id', profileId).eq('status', 'accepted').order('created_at', { ascending: false }),
    supabase.from('public_profiles').select('id, full_name, avatar_url, is_verified, is_private, is_bot').eq('id', profileId).maybeSingle(),
  ]);

  const followingIds = (followingRes.data || []).map((r: any) => r.following_id);
  const followerIds = (followersRes.data || []).map((r: any) => r.follower_id);
  const allIds = [...new Set([...followingIds, ...followerIds])];

  let profileMap: Record<string, any> = {};
  if (allIds.length > 0) {
    const { data: profiles } = await supabase.from('public_profiles').select('id, full_name, avatar_url, year_of_study, is_verified, is_broadcast_only, is_private, is_bot').eq('is_bot', false).in('id', allIds);
    (profiles || []).forEach((p: any) => { profileMap[p.id] = p; });
  }

  const following = followingIds.map((id: string) => profileMap[id]).filter(Boolean);
  const followers = followerIds.map((id: string) => profileMap[id]).filter(Boolean);

  return { following, followers, owner: profileRes.data };
}

async function loadPendingFollows(profileId: string) {
  const { data: pendingReqs } = await supabase
    .from('follows')
    .select('id, follower_id, created_at')
    .eq('following_id', profileId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  const requesterIds = (pendingReqs || []).map((r: any) => r.follower_id);
  let profileMap: Record<string, any> = {};
  if (requesterIds.length > 0) {
    const { data: profiles } = await supabase.from('public_profiles').select('id, full_name, avatar_url, year_of_study, is_verified, is_broadcast_only, is_private').eq('is_bot', false).in('id', requesterIds);
    (profiles || []).forEach((p: any) => { profileMap[p.id] = p; });
  }

  return (pendingReqs || []).map((r: any) => ({ follow_id: r.id, profile: profileMap[r.follower_id], created_at: r.created_at })).filter((x: any) => x.profile);
}


async function loadDiscover(profileId: string, myProfile: any) {
  const [followsRes, profilesRes] = await Promise.all([
    supabase.from('follows').select('following_id').eq('follower_id', profileId),
    supabase.from('public_profiles').select('id, full_name, avatar_url, year_of_study, is_verified, is_private, is_bot, residence, faculty').eq('is_bot', false).neq('id', profileId).order('last_seen', { ascending: false }).limit(100)
  ]);

  if (profilesRes.error) console.error('[Discover] query failed:', profilesRes.error);

  const excludeIds = new Set((followsRes.data || []).map((f: any) => f.following_id));
  
  const filtered = (profilesRes.data || []).filter((p: any) => !excludeIds.has(p.id));

  // Rank based on similarity
  const scored = filtered.map((p: any) => {
    let score = 0;
    if (myProfile?.residence && p.residence && p.residence.toLowerCase() === myProfile.residence.toLowerCase()) score += 100;
    if (myProfile?.faculty && p.faculty && p.faculty.toLowerCase() === myProfile.faculty.toLowerCase()) score += 80;
    if (myProfile?.year_of_study && p.year_of_study && p.year_of_study === myProfile.year_of_study) score += 30;
    if (p.is_verified) score += 20;
    score += Math.floor(Math.random() * 10);
    return { ...p, _score: score };
  });

  scored.sort((a: any, b: any) => b._score - a._score);
  return scored;
}

export default function ConnectionsScreen({ navigation, route }: any) {
  const { profile, navType } = useAuth();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const myId = profile?.id || null;
  const targetId = route?.params?.userId || myId;
  const isMe = targetId === myId;

  const [tab, setTab] = useState<'discover' | 'followers' | 'following' | 'requests'>(route?.params?.initialTab || 'followers');
  const [visibleCount, setVisibleCount] = useState(PAGE);

  const listsQuery = useQuery({ queryKey: ['follow-lists', targetId], enabled: !!myId, staleTime: 30000, queryFn: () => loadFollowLists(targetId) });
  const pendingQuery = useQuery({ queryKey: ['follow-pending', targetId], enabled: !!myId, staleTime: 0, queryFn: () => loadPendingFollows(targetId!) });
  const discoverQuery = useQuery({ queryKey: ['discover-users', myId], enabled: !!myId, staleTime: 60000, queryFn: () => loadDiscover(myId!, profile) });

  const following = listsQuery.data?.following || [];
  const followers = listsQuery.data?.followers || [];
  const pending = pendingQuery.data || [];

  // Force refresh pending requests every time you open the Network screen
  useFocusEffect(
    React.useCallback(() => {
      if (isMe) {
        pendingQuery.refetch();
        listsQuery.refetch();
      }
    }, [isMe])
  );
  const discover = discoverQuery.data || [];
  const loading = listsQuery.isLoading || pendingQuery.isLoading;

  useEffect(() => {
    useLoader.getState().setLoading(listsQuery.isLoading || pendingQuery.isLoading);
  }, [listsQuery.isFetching, pendingQuery.isFetching]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['follow-lists', targetId] });
    queryClient.invalidateQueries({ queryKey: ['follow-pending', targetId] });
    queryClient.invalidateQueries({ queryKey: ['discover-users', myId] });
  };

  const approveFollow = async (followId: string, requesterId: string) => {
    const { error } = await supabase.rpc('accept_follow_request', { request_id: followId });
    if (error) return Alert.alert('Error', error.message);
    
    await supabase.from('notifications').insert({
      user_id: requesterId,
      actor_id: profile.id,
      type: 'follow_accepted',
      title: `${profile.full_name} accepted your follow request`,
      link: `/profile/${profile.id}`,
    });
    invalidate();
  };

  const rejectFollow = async (followId: string) => {
    const { error } = await supabase.rpc('decline_follow_request', { request_id: followId });
    if (error) return Alert.alert('Error', error.message);
    invalidate();
  };

  const unfollow = async (targetId: string) => {
    Alert.alert('Unfollow', 'Stop following this user?', [
      { text: 'No', style: 'cancel' },
      { text: 'Yes', style: 'destructive', onPress: async () => {
          await supabase.from('follows').delete().eq('follower_id', myId).eq('following_id', targetId);
          invalidate();
      }}
    ]);
  };

  
  const sendFollow = async (targetId: string) => {
    const { error } = await supabase.from('follows').insert({ follower_id: myId, following_id: targetId, status: 'accepted' });
    if (!error) {
      queryClient.setQueryData(['discover-users', myId], (old: any) => old ? old.filter((p: any) => p.id !== targetId) : old);
    }
  };

  const tabs = [
    ...(isMe ? [{ key: 'discover' as const, label: 'Discover', count: 0 }] : []),
    { key: 'followers' as const, label: 'Followers', count: followers.length },
    { key: 'following' as const, label: 'Following', count: following.length },
    ...(isMe ? [{ key: 'requests' as const, label: 'Requests', count: pending.length }] : []),
  ];

  const renderRow = (p: any, actions: React.ReactNode) => (
    <View key={p.id} style={styles.row}>
      <TouchableOpacity onPress={() => navigation.navigate('Profile', { id: p.id })}>
        {p.avatar_url && !p.is_private ? (
          <Image source={{ uri: p.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: '#141414', alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 20 }}>{p.full_name?.[0] || 'U'}</Text>
          </View>
        )}
      </TouchableOpacity>
      <View style={{ flex: 1, marginLeft: 14 }}>
        <TouchableOpacity onPress={() => navigation.navigate('Profile', { id: p.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Text style={{ color: '#fff', fontWeight: '600', fontSize: 16 }} numberOfLines={1}>{p.full_name}</Text>
          {p.is_verified && <VerifiedBadge size={15} />}
          {p.is_private && <Ionicons name="lock-closed" size={13} color="#6d7382" />}
        </TouchableOpacity>
        <Text style={{ fontSize: 13, color: '#6d7382', marginTop: 2 }}>
          {p.year_of_study ? `Year ${p.year_of_study}` : 'Student'}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>{actions}</View>
    </View>
  );

  const currentList = tab === 'discover' ? discover : tab === 'followers' ? followers : tab === 'following' ? following : [];
  const visibleList = currentList.slice(0, visibleCount);
  const hasMore = visibleCount < currentList.length;

  useEffect(() => { setVisibleCount(PAGE); }, [tab]);

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <TopLoader />
      <TopBar
        hero
        title="Network"
        subtitle="Your followers and following"
        showBack={false}
        rightComponent={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <TouchableOpacity onPress={() => navigation.navigate("QRScanner")}>
              <Ionicons name="qr-code-outline" size={32} color="#FFD700" />
            </TouchableOpacity>
            <Ionicons name="people" size={48} color="#ef4444" style={{ marginTop: 4 }} />
          </View>
        }
      />

      {navType === 'top' && <TopNav activeRoute="Connections" />}

      <View style={[styles.tabsContainer]}>
        {tabs.map((t) => (
          <TouchableOpacity key={t.key} onPress={() => setTab(t.key)} style={styles.tabBtn}>
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>
              {t.label}{t.count > 0 ? ` ${t.count}` : ''}
            </Text>
            {tab === t.key && <View style={styles.tabIndicator} />}
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        {loading ? (
          <ActivityIndicator color="#ef4444" style={{ marginTop: 32 }} />
        ) : (
          <>
            {tab === 'discover' && (
              <>
                {visibleList.length === 0 && (
                  <View style={{ padding: 32, alignItems: 'center' }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 6 }}>No new students</Text>
                    <Text style={{ color: '#6d7382', fontSize: 13, textAlign: 'center' }}>You've seen everyone for now.</Text>
                  </View>
                )}
                {visibleList.map((p: any) =>
                  renderRow(p, (
                    <TouchableOpacity onPress={() => sendFollow(p.id)} style={styles.pillPrimary}>
                      <Text style={styles.pillPrimaryText}>Follow</Text>
                    </TouchableOpacity>
                  ))
                )}
                {hasMore && (
                  <View style={{ alignItems: 'center', marginTop: 16, marginBottom: 24 }}>
                    <TouchableOpacity onPress={() => setVisibleCount((v) => v + PAGE)} style={styles.loadMoreBtn}>
                      <Text style={styles.pillPrimaryText}>Load more</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}

            {(tab === 'followers' || tab === 'following') && (
              <>
                {visibleList.length === 0 && (
                  <View style={{ padding: 32, alignItems: 'center' }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 6 }}>
                      No {tab === 'followers' ? 'followers' : 'following'} yet
                    </Text>
                    <Text style={{ color: '#6d7382', fontSize: 13, textAlign: 'center' }}>
                      {tab === 'followers'
                        ? "When people follow you, they'll appear here."
                        : 'Follow people from the Feed to see them here.'}
                    </Text>
                  </View>
                )}

                {visibleList.map((p: any) =>
                  renderRow(p, tab === 'following' ? (
                    <TouchableOpacity onPress={() => unfollow(p.id)} style={styles.pillGhost}>
                      <Text style={styles.pillGhostText}>Unfollow</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity onPress={() => navigation.navigate('Profile', { id: p.id })} style={styles.pillPrimary}>
                      <Text style={styles.pillPrimaryText}>View</Text>
                    </TouchableOpacity>
                  ))
                )}

                {hasMore && (
                  <View style={{ alignItems: 'center', marginTop: 16, marginBottom: 24 }}>
                    <TouchableOpacity onPress={() => setVisibleCount((v) => v + PAGE)} style={styles.loadMoreBtn}>
                      <Text style={styles.pillPrimaryText}>Load more</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {!hasMore && currentList.length > 0 && (
                  <Text style={{ color: '#6d7382', textAlign: 'center', padding: 20 }}>You've seen everyone.</Text>
                )}
              </>
            )}

            {tab === 'requests' && (
              <>
                {pending.length === 0 && (
                  <View style={{ padding: 32, alignItems: 'center' }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 6 }}>No pending requests</Text>
                    <Text style={{ color: '#6d7382', fontSize: 13, textAlign: 'center' }}>
                      When someone wants to follow you, they'll appear here for approval.
                    </Text>
                  </View>
                )}
                {pending.map((c: any) =>
                  renderRow(c.profile, (
                    <>
                      <TouchableOpacity onPress={() => approveFollow(c.follow_id, c.profile.id)} style={styles.pillPrimary}>
                        <Text style={styles.pillPrimaryText}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => rejectFollow(c.follow_id)} style={styles.pillGhost}>
                        <Text style={styles.pillGhostText}>Decline</Text>
                      </TouchableOpacity>
                    </>
                  ))
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 56, height: 56, borderRadius: 28 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20 },
  tabsContainer: { flexDirection: 'row', gap: 20, borderBottomWidth: 1, borderBottomColor: '#1f1f1f', paddingHorizontal: 20 },
  tabBtn: { paddingVertical: 10, position: 'relative' },
  tabText: { fontSize: 14, fontWeight: '500', color: '#6d7382' },
  tabTextActive: { color: '#ef4444', fontWeight: '700' },
  tabIndicator: { position: 'absolute', bottom: -1, left: 0, right: 0, height: 2, backgroundColor: '#ef4444' },
  pillPrimary: { backgroundColor: '#ef4444', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20 },
  pillPrimaryText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  pillGhost: { borderWidth: 1.5, borderColor: '#1f1f1f', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20 },
  pillGhostText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  loadMoreBtn: { backgroundColor: '#ef4444', paddingVertical: 12, paddingHorizontal: 28, borderRadius: 20 },
});
