import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export function useBlockedUsers() {
  const { profile } = useAuth();
  const myId = profile?.id;
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());

  const refresh = async () => {
    if (!myId) return;
    const { data } = await supabase.from('blocked_users').select('blocked_id, blocker_id').or(`blocker_id.eq.${myId},blocked_id.eq.${myId}`);
    if (data) {
      const ids = new Set<string>();
      data.forEach((row: any) => {
        if (row.blocker_id !== myId) ids.add(row.blocker_id);
        if (row.blocked_id !== myId) ids.add(row.blocked_id);
      });
      setBlockedIds(ids);
    }
  };

  useEffect(() => {
    refresh();
  }, [myId]);

  return { blockedIds, refresh };
}
