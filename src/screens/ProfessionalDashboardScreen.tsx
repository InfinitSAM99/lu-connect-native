import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions, ActivityIndicator, Image, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LineChart, BarChart, PieChart } from 'react-native-gifted-charts';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { TopLoader } from '../components/TopLoader';
import { useLoader } from '../lib/loader';

const { width: SCREEN_W } = Dimensions.get('window');

const FILTERS = [
  { label: 'Last 24 Hours', value: '24h', days: 1 },
  { label: 'Last 7 Days', value: '7d', days: 7 },
  { label: 'Last 28 Days', value: '28d', days: 28 },
  { label: 'Last 90 Days', value: '90d', days: 90 },
  { label: 'Last Year', value: '1y', days: 365 },
];

const TABS = ['Overview', 'Audience', 'Content', 'Payout'];

export default function ProfessionalDashboardScreen({ navigation }: any) {
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState('Overview');
  const [filter, setFilter] = useState(FILTERS[1]); // Default to 7 days
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  const [loading, setLoading] = useState(true);
  
  // Real Data States
  const [totals, setTotals] = useState({ reach: 0, likes: 0, comments: 0, followers: 0, following: 0 });
  const [earnings, setEarnings] = useState({ total: 0, growth: 0, engagement: 0 });
  
  // Graph Data States
  const [reachChart, setReachChart] = useState<any[]>([]);
  const [engagementChart, setEngagementChart] = useState<any[]>([]);
  const [followerChart, setFollowerChart] = useState<any[]>([]);
  const [genderChart, setGenderChart] = useState<any[]>([]);
  const [topPostsData, setTopPostsData] = useState<any[]>([]);

  useEffect(() => {
    useLoader.getState().setLoading(loading);
  }, [loading]);

  const fetchData = async () => {
    if (!profile?.id) return;
    setLoading(true);
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - filter.days);
    const isoStart = startDate.toISOString();

    try {
      // 1. Base Totals
      const { count: followersCount } = await supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', profile.id);
      const { count: followingCount } = await supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', profile.id);

      // 2. Real Reach & Engagement
      const { data: userPosts } = await supabase.from('posts').select('id, content').eq('author_id', profile.id).eq('is_deleted', false);
      const postIds = userPosts?.map(p => p.id) || [];

      let totalLikes = 0;
      let totalComments = 0;
      let totalReach = 0;

      // 1. Get REAL Lifetime Likes from leaderboard_view (Matches Profile)
      const { data: leaderboardData } = await supabase
        .from('leaderboard_view')
        .select('likes')
        .eq('id', profile.id)
        .maybeSingle();

      if (leaderboardData && leaderboardData.likes) {
        totalLikes = leaderboardData.likes;
      }

      // 2. Comments & Reach from real tables
      if (postIds.length > 0) {
        const { count: cCount } = await supabase.from('comments').select('*', { count: 'exact', head: true }).in('post_id', postIds);
        totalComments = cCount || 0;
        
        const { data: views } = await supabase.from('post_views').select('id').in('post_id', postIds).gte('created_at', isoStart);
        totalReach = views?.length || 0;
      }

      // Reach still uses real views within timeframe
      if (postIds.length > 0) {
        const { data: views } = await supabase.from('post_views').select('id').in('post_id', postIds).gte('created_at', isoStart);
        totalReach = views?.length || 0;
      }

      // 3. Real Earnings
      const { data: payoutData } = await supabase.from('payouts').select('amount, type').eq('user_id', profile.id).eq('status', 'completed');
      let totalPaid = 0, growthPaid = 0, engagementPaid = 0;
      if (payoutData) {
        payoutData.forEach(p => {
          totalPaid += p.amount;
          if (p.type === 'growth') growthPaid += p.amount;
          if (p.type === 'engagement') engagementPaid += p.amount;
        });
      }

      // 4. Audience Demographics (Gender)
      const { data: followerData } = await supabase.from('follows').select('profiles!follower_id(gender)').eq('following_id', profile.id);
      const genders = { male: 0, female: 0, other: 0 };
      followerData?.forEach(f => {
        const g = (f.profiles as any)?.gender?.toLowerCase();
        if (g === 'male') genders.male++;
        else if (g === 'female') genders.female++;
        else genders.other++;
      });
      
      setGenderChart([
        { value: genders.male, color: '#3b82f6', text: `${genders.male}` },
        { value: genders.female, color: '#ec4899', text: `${genders.female}` },
        { value: genders.other, color: '#6d7382', text: `${genders.other}` },
      ]);

      // 5. Top Posts (Real Likes)
      const postPerformance = await Promise.all((userPosts || []).slice(0, 5).map(async (p) => {
        const { count } = await supabase.from('reactions').select('*', { count: 'exact', head: true }).eq('post_id', p.id);
        return { label: p.content ? p.content.substring(0, 5) + '...' : 'Post', value: count || 0 };
      }));
      // Sort and take top 5
      postPerformance.sort((a, b) => b.value - a.value);
      setTopPostsData(postPerformance.length > 0 ? postPerformance : [{ label: 'No', value: 0 }]);

      // 6. Daily Charts (Reach & Followers)
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const realFollowerChart = [];
      const realReachChart = [];
      const chartDays = Math.min(filter.days, 7); // Max 7 points for UI sanity

      for (let i = chartDays - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayLabel = days[d.getDay()];
        
        const dayStart = new Date(d.setHours(0,0,0,0)).toISOString();
        const dayEnd = new Date(d.setHours(23,59,59,999)).toISOString();

        const { count: dayFollows } = await supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', profile.id).gte('created_at', dayStart).lte('created_at', dayEnd);
        const { count: dayViews } = await supabase.from('post_views').select('*', { count: 'exact', head: true }).in('post_id', postIds).gte('created_at', dayStart).lte('created_at', dayEnd);

        realFollowerChart.push({ value: dayFollows || 0, label: dayLabel });
        realReachChart.push({ value: dayViews || 0, label: dayLabel });
      }

      setFollowerChart(realFollowerChart);
      setReachChart(realReachChart);
      setEngagementChart([
        { value: totalLikes, label: 'Likes', frontColor: '#a855f7' },
        { value: totalComments, label: 'Comments', frontColor: '#3b82f6' },
      ]);

      setTotals({ reach: totalReach, likes: totalLikes, comments: totalComments, followers: followersCount || 0, following: followingCount || 0 });
      setEarnings({ total: totalPaid, growth: growthPaid, engagement: engagementPaid });

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [profile?.id, filter]);

  if (!profile) return <View style={styles.center}><ActivityIndicator color="#a855f7" /></View>;

  const renderContent = () => {
    if (loading) return null;

    switch (activeTab) {
      case 'Overview':
        return (
          <ScrollView showsVerticalScrollIndicator={false}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statsScroll}>
              <View style={styles.statCard}><Ionicons name="eye" size={20} color="#a855f7" /><Text style={styles.statValue}>{totals.reach}</Text><Text style={styles.statLabel}>Reach</Text></View>
              <View style={styles.statCard}><Ionicons name="heart" size={20} color="#ec4899" /><Text style={styles.statValue}>{totals.likes}</Text><Text style={styles.statLabel}>Likes</Text></View>
              <View style={styles.statCard}><Ionicons name="chatbubble" size={20} color="#3b82f6" /><Text style={styles.statValue}>{totals.comments}</Text><Text style={styles.statLabel}>Comments</Text></View>
            </ScrollView>

            {/* GRAPH 1: Reach Line Chart */}
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Reach Overview</Text>
              <Text style={styles.chartSub}>Views over {filter.label}</Text>
              <View style={{ marginTop: 20, marginLeft: -10 }}>
                <LineChart
                  data={reachChart.length > 0 ? reachChart : [{ value: 0, label: '-' }]}
                  color="#a855f7"
                  areaChart
                  startFillColor="#a855f7"
                  startOpacity={0.3}
                  endOpacity={0}
                  hideDataPoints
                  thickness={3}
                  yAxisColor="transparent"
                  xAxisColor="#1f1f1f"
                  rulesColor="#1f1f1f"
                  spacing={(SCREEN_W - 100) / Math.max(reachChart.length, 1)}
                  height={150}
                  showVerticalLines
                  verticalLinesColor="#1f1f1f"
                  xAxisLabelTextStyle={{ color: '#6d7382', fontSize: 10 }}
                />
              </View>
            </View>

            {/* GRAPH 2: Engagement Bar Chart */}
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Engagement</Text>
              <Text style={styles.chartSub}>Likes vs Comments</Text>
              <View style={{ marginTop: 20, alignItems: 'center' }}>
                <BarChart
                  data={engagementChart}
                  barWidth={40}
                  noOfSections={3}
                  barBorderRadius={4}
                  frontColor="#a855f7"
                  yAxisThickness={0}
                  xAxisThickness={0}
                  rulesColor="#1f1f1f"
                  yAxisTextStyle={{ color: '#6d7382' }}
                  xAxisLabelTextStyle={{ color: '#fff' }}
                  height={150}
                />
              </View>
            </View>
          </ScrollView>
        );

      case 'Audience':
        return (
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* GRAPH 3: Follower Growth Line Chart */}
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Follower Growth</Text>
              <Text style={styles.chartSub}>New followers over {filter.label}</Text>
              <View style={{ marginTop: 20, marginLeft: -10 }}>
                <LineChart
                  data={followerChart.length > 0 ? followerChart : [{ value: 0, label: '-' }]}
                  color="#3b82f6"
                  areaChart
                  startFillColor="#3b82f6"
                  startOpacity={0.3}
                  endOpacity={0}
                  hideDataPoints
                  thickness={3}
                  yAxisColor="transparent"
                  xAxisColor="#1f1f1f"
                  rulesColor="#1f1f1f"
                  spacing={(SCREEN_W - 100) / Math.max(followerChart.length, 1)}
                  height={150}
                  showVerticalLines
                  verticalLinesColor="#1f1f1f"
                  xAxisLabelTextStyle={{ color: '#6d7382', fontSize: 10 }}
                />
              </View>
            </View>

            {/* GRAPH 4: Demographics Pie Chart */}
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Audience Demographics</Text>
              <Text style={styles.chartSub}>Gender breakdown</Text>
              <View style={{ alignItems: 'center', marginTop: 20 }}>
                <PieChart
                  data={genderChart}
                  donut
                  radius={80}
                  innerRadius={50}
                  innerCircleColor="#0a0a0a"
                  centerLabelComponent={() => (
                    <View style={{ justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ fontSize: 20, color: '#fff', fontWeight: '700' }}>{totals.followers}</Text>
                      <Text style={{ fontSize: 12, color: '#6d7382' }}>Total</Text>
                    </View>
                  )}
                />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 20 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#3b82f6' }} /><Text style={{ color: '#fff', fontSize: 12 }}>Male</Text></View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#ec4899' }} /><Text style={{ color: '#fff', fontSize: 12 }}>Female</Text></View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#6d7382' }} /><Text style={{ color: '#fff', fontSize: 12 }}>Other</Text></View>
              </View>
            </View>
          </ScrollView>
        );

      case 'Content':
        return (
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* GRAPH 5: Top Post Performance Bar Chart */}
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Top Post Performance</Text>
              <Text style={styles.chartSub}>Most liked posts</Text>
              <View style={{ marginTop: 20, alignItems: 'center' }}>
                <BarChart
                  data={topPostsData}
                  barWidth={30}
                  noOfSections={3}
                  barBorderRadius={4}
                  frontColor="#ec4899"
                  yAxisThickness={0}
                  xAxisThickness={0}
                  rulesColor="#1f1f1f"
                  yAxisTextStyle={{ color: '#6d7382' }}
                  xAxisLabelTextStyle={{ color: '#fff', fontSize: 10 }}
                  height={150}
                />
              </View>
            </View>
          </ScrollView>
        );

      case 'Payout':
        return (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.chartCard}>
              <View style={{ alignItems: 'center', marginBottom: 20 }}>
                <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(168, 85, 247, 0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                  <Ionicons name="wallet" size={32} color="#a855f7" />
                </View>
                <Text style={{ color: '#fff', fontSize: 32, fontWeight: '800' }}>KSh {earnings.total.toLocaleString()}</Text>
                <Text style={{ color: '#6d7382', fontSize: 14, marginTop: 4 }}>Total Paid Out</Text>
              </View>

              <View style={{ backgroundColor: '#121212', padding: 16, borderRadius: 12, marginBottom: 20 }}>
                <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700', marginBottom: 12 }}>Real Earnings Breakdown</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={{ color: '#6d7382', fontSize: 13 }}>Growth Payouts</Text>
                  <Text style={{ color: '#22c55e', fontSize: 13, fontWeight: '600' }}>KSh {earnings.growth}</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#6d7382', fontSize: 13 }}>Engagement Payouts</Text>
                  <Text style={{ color: '#22c55e', fontSize: 13, fontWeight: '600' }}>KSh {earnings.engagement}</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation.navigate('PaymentMethods')}>
                <Text style={styles.primaryBtnText}>Manage Payouts</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        );
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <TopLoader />

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Ionicons name="arrow-back" size={28} color="#fff" /></TouchableOpacity>
        <Text style={styles.headerTitle}>Insights</Text>
        <TouchableOpacity style={styles.datePicker} onPress={() => setShowFilterMenu(true)}>
          <Text style={styles.dateText}>{filter.label}</Text>
          <Ionicons name="chevron-down" size={16} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabsContainer}>
        {TABS.map(tab => (
          <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} style={styles.tabBtn}>
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tab}</Text>
            {activeTab === tab && <View style={styles.tabIndicator} />}
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ flex: 1, paddingHorizontal: 0 }}>
        {renderContent()}
      </View>

      <Modal visible={showFilterMenu} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowFilterMenu(false)}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Timeframe</Text>
            {FILTERS.map((f) => (
              <TouchableOpacity key={f.value} style={[styles.modalItem, filter.value === f.value && { backgroundColor: '#2a1b3d' }]} onPress={() => { setFilter(f); setShowFilterMenu(false); }}>
                <Text style={[styles.modalItemText, filter.value === f.value && { color: '#a855f7', fontWeight: '700' }]}>{f.label}</Text>
                {filter.value === f.value && <Ionicons name="checkmark" size={20} color="#a855f7" />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 10 },
  backBtn: { padding: 4 },
  headerTitle: { color: '#fff', fontSize: 24, fontWeight: '800' },
  datePicker: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#1f1f1f', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  dateText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  tabsContainer: { flexDirection: 'row', paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#1f1f1f', marginBottom: 20, marginTop: 10 },
  tabBtn: { marginRight: 24, paddingBottom: 10, position: 'relative' },
  tabText: { color: '#6d7382', fontSize: 14, fontWeight: '600' },
  tabTextActive: { color: '#a855f7' },
  tabIndicator: { position: 'absolute', bottom: -1, left: 0, right: 0, height: 2, backgroundColor: '#a855f7' },
  statsScroll: { paddingHorizontal: 20, gap: 12, marginBottom: 20 },
  statCard: { width: 130, backgroundColor: '#0a0a0a', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#1f1f1f', alignItems: 'flex-start' },
  statValue: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 4, marginTop: 12 },
  statLabel: { color: '#6d7382', fontSize: 12 },
  chartCard: { marginHorizontal: 20, backgroundColor: '#0a0a0a', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#1f1f1f', marginBottom: 24 },
  chartTitle: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 4 },
  chartSub: { color: '#6d7382', fontSize: 12 },
  sectionHeader: { color: '#fff', fontSize: 18, fontWeight: '700', paddingHorizontal: 20, marginBottom: 16, marginTop: 10 },
  postCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0a0a0a', marginHorizontal: 20, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#1f1f1f', marginBottom: 24 },
  postImagePlaceholder: { width: 50, height: 50, borderRadius: 8, backgroundColor: '#1f1f1f', alignItems: 'center', justifyContent: 'center' },
  postContent: { color: '#fff', fontSize: 14, fontWeight: '600' },
  followerRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1f1f1f' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#1f1f1f' },
  badge: { backgroundColor: 'rgba(168, 85, 247, 0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { color: '#a855f7', fontSize: 12, fontWeight: '800' },
  primaryBtn: { backgroundColor: '#a855f7', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 16, borderRadius: 12, marginTop: 20, gap: 8 },
  primaryBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '80%', backgroundColor: '#121212', borderRadius: 20, padding: 20 },
  modalTitle: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 16 },
  modalItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 8 },
  modalItemText: { color: '#fff', fontSize: 15 },
});
