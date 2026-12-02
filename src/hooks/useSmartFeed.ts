import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { enrichPosts } from '../lib/postEnrichment';
import { subscribePosts, subscribeReactions, subscribeComments } from '../lib/feedRealtime';

const MAX_POSTS = 100;
const AI_FEED_URL = 'https://lu-connect-ai-feed.onrender.com/api/feed';

export function useSmartFeed(myId: string | null) {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadInitial = useCallback(
    async (isRefresh: boolean) => {
      if (!myId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        // Call the new Render AI Backend
        const response = await fetch(`${AI_FEED_URL}?user_id=${myId}&limit=20`);
        const json = await response.json();

        if (!json.success) throw new Error(json.error || 'Failed to fetch AI feed');

        // The AI returns a clean array of { id, content, score }
        // We need to fetch the full post data (with media, likes, etc) for these IDs
        const postIds = json.feed.map((p: any) => p.id);

        if (postIds.length === 0) {
          setPosts([]);
          return;
        }

        const { data: fullPosts, error: fetchError } = await supabase
          .from('posts')
          .select('*, post_media(*)')
          .in('id', postIds);

        if (fetchError) throw fetchError;

        // Enrich the posts to get likes, comment counts, my_vote, etc.
        const enriched = await enrichPosts(fullPosts || [], myId);

        // Order them exactly as the AI returned them
        const ordered = postIds
          .map((id: string) => enriched.find((p: any) => p.id === id))
          .filter(Boolean);

        setPosts(ordered);

      } catch (e: any) {
        setError(e?.message || 'Failed to load AI feed');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [myId]
  );

  // Initial load
  useEffect(() => {
    if (!myId) return;
    loadInitial(false);
  }, [myId, loadInitial]);

  // Realtime subscriptions (Keep the UI live)
  useEffect(() => {
    if (!myId) return;

    const unsubPosts = subscribePosts(async (payload: any) => {
      if (payload.eventType !== 'INSERT') return;
      const newRow = payload.new;
      if (!newRow || newRow.is_deleted || newRow.shared_post_id) return;

      const { data } = await supabase
        .from('posts')
        .select('*, post_media(*)')
        .eq('id', newRow.id)
        .maybeSingle();

      if (!data) return;
      const [enriched] = await enrichPosts([data], myId);
      if (!enriched) return;

      // Add new post to the top of the feed
      setPosts((old) => {
        if (old.find((p) => p.id === enriched.id)) return old;
        return [enriched, ...old].slice(0, MAX_POSTS);
      });
    });

    const unsubReactions = subscribeReactions((payload: any) => {
      const postId = payload.new?.post_id || payload.old?.post_id;
      if (!postId) return;
      setPosts((old) => {
        let changed = false;
        const next = old.map((p) => {
          if (p.id !== postId) return p;
          changed = true;
          // ... (keep your exact same logic as useFeed.ts for reactions)
          const isMine = myId && (payload.new?.user_id === myId || payload.old?.user_id === myId);
          if (isMine) return { ...p, my_vote: payload.eventType === 'INSERT' ? payload.new.reaction_type : null };
          const reactionType = payload.new?.reaction_type || payload.old?.reaction_type;
          let delta = payload.eventType === 'INSERT' ? 1 : -1;
          if (reactionType === 'up') return { ...p, upvotes: Math.max(0, (p.upvotes || 0) + delta) };
          if (reactionType === 'down') return { ...p, downvotes: Math.max(0, (p.downvotes || 0) + delta) };
          return p;
        });
        return changed ? next : old;
      });
    });

    const unsubComments = subscribeComments((payload: any) => {
      const postId = payload.new?.post_id || payload.old?.post_id;
      if (!postId) return;
      setPosts((old) => {
        let changed = false;
        const next = old.map((p) => {
          if (p.id !== postId) return p;
          changed = true;
          let delta = payload.eventType === 'INSERT' ? 1 : -1;
          return { ...p, comment_count: Math.max(0, (p.comment_count || 0) + delta) };
        });
        return changed ? next : old;
      });
    });

    return () => { unsubPosts(); unsubReactions(); unsubComments(); };
  }, [myId]);

  const refresh = useCallback(() => loadInitial(true), [loadInitial]);
  const updatePost = useCallback((postId: string, updates: any) => setPosts((old) => old.map((p) => (p.id === postId ? { ...p, ...updates } : p))), []);
  const deletePost = useCallback((postId: string) => setPosts((old) => old.filter((p) => p.id !== postId)), []);

  return { posts, loading, error, refreshing, refresh, updatePost, deletePost };
}
