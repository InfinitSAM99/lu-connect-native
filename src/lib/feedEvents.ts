/**
 * feedEvents.ts
 * ---------------------------------------------------------------------------
 * Central behavioural event tracking for the LuConnect AI feed.
 *
 * ONE function to call everywhere: trackEvent({...})
 *
 * - Batches events in memory
 * - Persists unsent events in AsyncStorage (survives app kill)
 * - Flushes every FLUSH_INTERVAL_MS, on AppState background, and on reconnect
 * - Never throws — a tracking failure must never break a user interaction
 * - Sends to the AI backend ONLY: https://lu-connect-ai-feed.onrender.com
 * - Never touches existing tracking tables (reel_views, reel_watch_events, etc.)
 * ---------------------------------------------------------------------------
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, AppStateStatus } from 'react-native';
import { supabase } from './supabase';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const AI_BACKEND_BASE = 'https://lu-connect-ai-feed.onrender.com';
const EVENTS_ENDPOINT = `${AI_BACKEND_BASE}/api/events`;

const SESSION_KEY = 'lu_feed_session_id';
const QUEUE_KEY = 'lu_feed_event_queue';

const FLUSH_INTERVAL_MS = 5000;
const MAX_BATCH_SIZE = 20;
const MAX_QUEUE_SIZE = 500;
const REQUEST_TIMEOUT_MS = 8000;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ContentType = 'post' | 'reel' | 'story' | 'academic';

export type EventType =
  | 'impression'
  | 'view'
  | 'open'
  | 'dwell'
  | 'like'
  | 'dislike'
  | 'comment'
  | 'share'
  | 'save'
  | 'hide'
  | 'skip'
  | 'complete'
  | 'replay'
  | 'reply';

export interface TrackEventInput {
  content_id: string;
  content_type: ContentType;
  event_type: EventType;
  duration_ms?: number;
  completion_percentage?: number;
  metadata?: Record<string, any>;
}

interface QueuedEvent extends TrackEventInput {
  id: string;
  user_id: string;
  session_id: string;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Module state
// ---------------------------------------------------------------------------

let sessionId: string | null = null;
let queue: QueuedEvent[] = [];
let flushing = false;
let flushTimer: ReturnType<typeof setInterval> | null = null;
let appStateSub: { remove: () => void } | null = null;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function genId(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

async function getSessionId(): Promise<string> {
  if (sessionId) return sessionId;
  try {
    const stored = await AsyncStorage.getItem(SESSION_KEY);
    if (stored) {
      sessionId = stored;
      return stored;
    }
  } catch {}
  const fresh = genId();
  sessionId = fresh;
  try {
    await AsyncStorage.setItem(SESSION_KEY, fresh);
  } catch {}
  return fresh;
}

async function persistQueue(): Promise<void> {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {}
}

async function restoreQueue(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      queue = parsed.slice(-MAX_QUEUE_SIZE);
    }
  } catch {}
}

async function getAuth(): Promise<{ userId: string | null; token: string | null }> {
  try {
    const { data } = await supabase.auth.getSession();
    const session = data?.session;
    return {
      userId: session?.user?.id ?? null,
      token: session?.access_token ?? null,
    };
  } catch {
    return { userId: null, token: null };
  }
}

// ---------------------------------------------------------------------------
// Flush
// ---------------------------------------------------------------------------

async function flush(): Promise<void> {
  if (flushing) return;
  if (queue.length === 0) return;

  const { userId, token } = await getAuth();
  if (!userId) {
    queue = [];
    await persistQueue();
    return;
  }

  flushing = true;
  const batch = queue.splice(0, MAX_BATCH_SIZE);
  await persistQueue();

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutHandle = controller
    ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    : null;

  try {
    const res = await fetch(EVENTS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ events: batch }),
      signal: controller ? controller.signal : undefined,
    });

    if (!res.ok) {
      queue = [...batch, ...queue].slice(-MAX_QUEUE_SIZE);
      await persistQueue();
    }
  } catch {
    queue = [...batch, ...queue].slice(-MAX_QUEUE_SIZE);
    await persistQueue();
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
    flushing = false;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function trackEvent(input: TrackEventInput): Promise<void> {
  try {
    const { userId } = await getAuth();
    if (!userId) return;

    const sid = await getSessionId();

    const evt: QueuedEvent = {
      id: genId(),
      user_id: userId,
      session_id: sid,
      created_at: new Date().toISOString(),
      content_id: input.content_id,
      content_type: input.content_type,
      event_type: input.event_type,
      ...(input.duration_ms != null ? { duration_ms: input.duration_ms } : {}),
      ...(input.completion_percentage != null
        ? { completion_percentage: input.completion_percentage }
        : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
    };

    queue.push(evt);
    if (queue.length > MAX_QUEUE_SIZE) queue = queue.slice(-MAX_QUEUE_SIZE);
    await persistQueue();

    if (queue.length >= MAX_BATCH_SIZE) void flush();
  } catch {}
}

export async function flushFeedEvents(): Promise<void> {
  try {
    await flush();
  } catch {}
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

let started = false;

export async function startFeedEvents(): Promise<void> {
  if (started) return;
  started = true;

  await restoreQueue();
  await getSessionId();

  if (!flushTimer) {
    flushTimer = setInterval(() => void flush(), FLUSH_INTERVAL_MS);
  }

  if (!appStateSub) {
    appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'background' || state === 'inactive') void flush();
    });
  }
}

export function stopFeedEvents(): void {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  if (appStateSub) {
    appStateSub.remove();
    appStateSub = null;
  }
  started = false;
}
