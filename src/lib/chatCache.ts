import * as SQLite from 'expo-sqlite';

let db: SQLite.SQLiteDatabase | null = null;

export async function initChatCache() {
  if (!db) {
    db = await SQLite.openDatabaseAsync('lu_chat_cache.db');
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT,
        sender_id TEXT,
        content TEXT,
        attachment_url TEXT,
        attachment_type TEXT,
        attachment_name TEXT,
        is_deleted INTEGER,
        read_at TEXT,
        created_at TEXT,
        parent_id TEXT,
        sender_json TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages (conversation_id, created_at);
    `);
  }
  return db;
}

export async function cacheMessages(conversationId: string, messages: any[]) {
  if (!db) await initChatCache();
  if (!db) return;
  
  // Save last 60 messages
  const toSave = messages.slice(-60);
  for (const m of toSave) {
    await db.runAsync(
      `INSERT OR REPLACE INTO messages (id, conversation_id, sender_id, content, attachment_url, attachment_type, attachment_name, is_deleted, read_at, created_at, parent_id, sender_json) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m.id, m.conversation_id, m.sender_id, m.content || '', m.attachment_url, m.attachment_type, m.attachment_name, m.is_deleted ? 1 : 0, m.read_at, m.created_at, m.parent_id, JSON.stringify(m.sender)]
    );
  }
}

export async function getCachedMessages(conversationId: string) {
  if (!db) await initChatCache();
  if (!db) return [];
  
  const rows = await db.getAllAsync(`SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC`, [conversationId]);
  return rows.map((r: any) => ({
    ...r,
    is_deleted: r.is_deleted === 1,
    sender: r.sender_json ? JSON.parse(r.sender_json) : null,
    parent: null, // Skip parent for cache simplicity
  }));
}

export async function clearCache() {
  if (!db) await initChatCache();
  if (!db) return;
  await db.execAsync(`DELETE FROM messages;`);
}
