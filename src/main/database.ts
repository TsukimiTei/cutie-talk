import BetterSqlite3 from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';

export interface Agent {
  id: string;
  name: string;
  backendType: 'openrouter' | 'claude-code';
  backendConfig: string; // JSON string
  soulPrompt?: string;
  live2dModelPath?: string;
  avatarColor: string;
  skills?: string; // JSON string
  avatarImage?: string;
  soulMode: 'prompt' | 'soulmd';
  soulMdPath?: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  lastMessageAt?: string;
}

export interface Message {
  id: string;
  agentId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments?: string; // JSON string of file paths
  status: 'sent' | 'pending' | 'error';
  createdAt: string;
}

export class Database {
  private db: BetterSqlite3.Database;

  constructor(dbPath: string) {
    this.db = new BetterSqlite3(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.init();
  }

  private init() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        backendType TEXT NOT NULL CHECK(backendType IN ('openrouter', 'claude-code')),
        backendConfig TEXT NOT NULL DEFAULT '{}',
        soulPrompt TEXT,
        live2dModelPath TEXT,
        avatarColor TEXT NOT NULL DEFAULT '#6366f1',
        skills TEXT DEFAULT '[]',
        isArchived INTEGER NOT NULL DEFAULT 0,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        lastMessageAt TEXT
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        agentId TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
        content TEXT NOT NULL DEFAULT '',
        attachments TEXT,
        status TEXT NOT NULL DEFAULT 'sent' CHECK(status IN ('sent', 'pending', 'error')),
        createdAt TEXT NOT NULL,
        FOREIGN KEY (agentId) REFERENCES agents(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messages_agent_time ON messages(agentId, createdAt);
      CREATE INDEX IF NOT EXISTS idx_agents_last_message ON agents(lastMessageAt DESC);

      -- soul mode: 'prompt' (inline text) or 'soulmd' (external .md file)
      -- soulMdPath: path to the external soul.md file when mode is 'soulmd'

      CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts USING fts5(
        content,
        content_rowid='rowid',
        tokenize='unicode61'
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

    // Migrate: add soulMdPath and soulMode columns if missing
    const cols = this.db.pragma('table_info(agents)') as { name: string }[];
    const colNames = new Set(cols.map(c => c.name));
    if (!colNames.has('avatarImage')) {
      this.db.exec(`ALTER TABLE agents ADD COLUMN avatarImage TEXT`);
    }
    if (!colNames.has('soulMdPath')) {
      this.db.exec(`ALTER TABLE agents ADD COLUMN soulMdPath TEXT`);
    }
    if (!colNames.has('soulMode')) {
      this.db.exec(`ALTER TABLE agents ADD COLUMN soulMode TEXT DEFAULT 'prompt'`);
    }

    // Set up FTS triggers
    this.db.exec(`
      CREATE TRIGGER IF NOT EXISTS messages_ai AFTER INSERT ON messages BEGIN
        INSERT INTO messages_fts(rowid, content) VALUES (NEW.rowid, NEW.content);
      END;
      CREATE TRIGGER IF NOT EXISTS messages_au AFTER UPDATE OF content ON messages BEGIN
        UPDATE messages_fts SET content = NEW.content WHERE rowid = NEW.rowid;
      END;
      CREATE TRIGGER IF NOT EXISTS messages_ad AFTER DELETE ON messages BEGIN
        DELETE FROM messages_fts WHERE rowid = OLD.rowid;
      END;
    `);
  }

  // ---- Agents ----
  getAgents(): Agent[] {
    return this.db
      .prepare('SELECT * FROM agents WHERE isArchived = 0 ORDER BY lastMessageAt DESC NULLS LAST, createdAt DESC')
      .all() as Agent[];
  }

  getAgent(id: string): Agent | undefined {
    return this.db.prepare('SELECT * FROM agents WHERE id = ?').get(id) as Agent | undefined;
  }

  createAgent(data: Partial<Agent>): Agent {
    const now = new Date().toISOString();
    const agent: Agent = {
      id: uuidv4(),
      name: data.name || 'New Agent',
      backendType: data.backendType || 'openrouter',
      backendConfig: data.backendConfig || '{}',
      soulPrompt: data.soulPrompt || null as any,
      soulMode: data.soulMode || 'prompt',
      soulMdPath: data.soulMdPath || null as any,
      avatarImage: data.avatarImage || null as any,
      live2dModelPath: data.live2dModelPath || null as any,
      avatarColor: data.avatarColor || this.randomColor(),
      skills: data.skills || '[]',
      isArchived: 0 as any,
      createdAt: now,
      updatedAt: now,
      lastMessageAt: null as any,
    };

    this.db
      .prepare(
        `INSERT INTO agents (id, name, backendType, backendConfig, soulPrompt, soulMode, soulMdPath, avatarImage, live2dModelPath, avatarColor, skills, isArchived, createdAt, updatedAt, lastMessageAt)
         VALUES (@id, @name, @backendType, @backendConfig, @soulPrompt, @soulMode, @soulMdPath, @avatarImage, @live2dModelPath, @avatarColor, @skills, @isArchived, @createdAt, @updatedAt, @lastMessageAt)`
      )
      .run(agent);

    return agent;
  }

  updateAgent(id: string, data: Partial<Agent>): void {
    const fields: string[] = [];
    const values: any = { id };

    for (const [key, value] of Object.entries(data)) {
      if (key !== 'id' && value !== undefined) {
        fields.push(`${key} = @${key}`);
        // SQLite only accepts numbers, strings, bigints, buffers, and null
        values[key] = typeof value === 'boolean' ? (value ? 1 : 0) : value;
      }
    }

    if (fields.length === 0) return;
    fields.push('updatedAt = @updatedAt');
    values.updatedAt = new Date().toISOString();

    this.db.prepare(`UPDATE agents SET ${fields.join(', ')} WHERE id = @id`).run(values);
  }

  deleteAgent(id: string): void {
    this.db.prepare('UPDATE agents SET isArchived = 1, updatedAt = ? WHERE id = ?').run(
      new Date().toISOString(),
      id
    );
  }

  // ---- Messages ----
  getMessages(agentId: string, limit = 100, before?: string): Message[] {
    if (before) {
      return this.db
        .prepare(
          'SELECT * FROM messages WHERE agentId = ? AND createdAt < ? ORDER BY createdAt DESC LIMIT ?'
        )
        .all(agentId, before, limit) as Message[];
    }
    return this.db
      .prepare('SELECT * FROM messages WHERE agentId = ? ORDER BY createdAt ASC LIMIT ?')
      .all(agentId, limit) as Message[];
  }

  createMessage(data: Partial<Message>): Message {
    const msg: Message = {
      id: uuidv4(),
      agentId: data.agentId!,
      role: data.role || 'user',
      content: data.content || '',
      attachments: data.attachments,
      status: data.status || 'sent',
      createdAt: new Date().toISOString(),
    };

    this.db
      .prepare(
        `INSERT INTO messages (id, agentId, role, content, attachments, status, createdAt)
         VALUES (@id, @agentId, @role, @content, @attachments, @status, @createdAt)`
      )
      .run(msg);

    return msg;
  }

  updateMessage(id: string, data: Partial<Message>): void {
    const fields: string[] = [];
    const values: any = { id };

    for (const [key, value] of Object.entries(data)) {
      if (key !== 'id' && value !== undefined) {
        fields.push(`${key} = @${key}`);
        // SQLite only accepts numbers, strings, bigints, buffers, and null
        values[key] = typeof value === 'boolean' ? (value ? 1 : 0) : value;
      }
    }

    if (fields.length === 0) return;
    this.db.prepare(`UPDATE messages SET ${fields.join(', ')} WHERE id = @id`).run(values);
  }

  deleteMessage(id: string): void {
    this.db.prepare('DELETE FROM messages WHERE id = ?').run(id);
  }

  deleteMessagesForAgent(agentId: string): void {
    this.db.prepare('DELETE FROM messages WHERE agentId = ?').run(agentId);
  }

  searchMessages(query: string, agentId?: string): Message[] {
    if (agentId) {
      return this.db
        .prepare(
          `SELECT m.* FROM messages m
           JOIN messages_fts ON m.rowid = messages_fts.rowid
           WHERE messages_fts MATCH ? AND m.agentId = ?
           ORDER BY m.createdAt DESC LIMIT 100`
        )
        .all(query, agentId) as Message[];
    }
    return this.db
      .prepare(
        `SELECT m.* FROM messages m
         JOIN messages_fts ON m.rowid = messages_fts.rowid
         WHERE messages_fts MATCH ?
         ORDER BY m.createdAt DESC LIMIT 100`
      )
      .all(query) as Message[];
  }

  exportMessages(agentId: string, format: 'markdown' | 'json'): string {
    const messages = this.db
      .prepare('SELECT * FROM messages WHERE agentId = ? ORDER BY createdAt ASC')
      .all(agentId) as Message[];

    const agent = this.getAgent(agentId);

    if (format === 'json') {
      return JSON.stringify({ agent: agent?.name, messages }, null, 2);
    }

    // Markdown
    let md = `# Chat with ${agent?.name || 'Unknown Agent'}\n\n`;
    for (const msg of messages) {
      const time = new Date(msg.createdAt).toLocaleString();
      const sender = msg.role === 'user' ? 'You' : agent?.name || 'Agent';
      md += `### ${sender} — ${time}\n\n${msg.content}\n\n---\n\n`;
    }
    return md;
  }

  // ---- Settings ----
  getSettings(): Record<string, string> {
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as {
      key: string;
      value: string;
    }[];
    const settings: Record<string, string> = {};
    for (const row of rows) settings[row.key] = row.value;
    return settings;
  }

  setSetting(key: string, value: string): void {
    this.db
      .prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
      .run(key, value);
  }

  // ---- Utilities ----
  getDbSize(): number {
    try {
      const stat = fs.statSync(this.db.name);
      return stat.size;
    } catch {
      return 0;
    }
  }

  close(): void {
    this.db.close();
  }

  private randomColor(): string {
    const colors = [
      '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
      '#ec4899', '#f43f5e', '#ef4444', '#f97316',
      '#eab308', '#22c55e', '#14b8a6', '#06b6d4',
      '#3b82f6', '#2563eb',
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  }
}
