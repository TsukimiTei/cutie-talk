export interface Agent {
  id: string;
  name: string;
  backendType: 'openrouter' | 'claude-code';
  backendConfig: string;
  soulPrompt?: string;
  soulMode: 'prompt' | 'soulmd';
  soulMdPath?: string;
  avatarImage?: string;
  live2dModelPath?: string;
  avatarColor: string;
  skills?: string;
  isArchived: number;
  createdAt: string;
  updatedAt: string;
  lastMessageAt?: string;
}

export interface Message {
  id: string;
  agentId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments?: string;
  status: 'sent' | 'pending' | 'error';
  createdAt: string;
}

export interface ParsedBackendConfig {
  // OpenRouter
  apiKey?: string;
  model?: string;
  // Claude Code
  cliPath?: string;
  workingDirectory?: string;
}

export type ExpressionEvent = 'idle' | 'attention' | 'thinking' | 'happy' | 'sad' | 'angry' | 'surprised' | 'bored';

export interface ExpressionMapping {
  [event: string]: string; // event -> expression file name
}

export interface Toast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

declare global {
  interface Window {
    api: {
      agent: {
        list: () => Promise<Agent[]>;
        get: (id: string) => Promise<Agent | undefined>;
        create: (agent: Partial<Agent>) => Promise<Agent>;
        update: (id: string, data: Partial<Agent>) => Promise<void>;
        delete: (id: string, deleteMessages?: boolean) => Promise<void>;
      };
      message: {
        list: (agentId: string, limit?: number, before?: string) => Promise<Message[]>;
        create: (msg: Partial<Message>) => Promise<Message>;
        update: (id: string, data: Partial<Message>) => Promise<void>;
        delete: (id: string) => Promise<void>;
        search: (query: string, agentId?: string) => Promise<Message[]>;
        export: (agentId: string, format: 'markdown' | 'json') => Promise<string>;
      };
      chat: {
        send: (agentId: string, content: string, attachments?: string[]) => Promise<any>;
      };
      image: {
        save: (agentId: string, imageData: ArrayBuffer, ext: string) => Promise<string>;
        getPath: (relativePath: string) => Promise<string>;
      };
      dialog: {
        openFile: (options?: any) => Promise<any>;
        openDirectory: (options?: any) => Promise<any>;
      };
      avatar: {
        save: (sourcePath: string) => Promise<string>;
        url: (filename: string) => Promise<string | null>;
      };
      settings: {
        get: () => Promise<Record<string, string>>;
        set: (key: string, value: string) => Promise<void>;
      };
      storage: {
        stats: () => Promise<{ dbSize: number; imageSize: number; total: number }>;
      };
      shell: {
        openExternal: (url: string) => Promise<void>;
      };
      clipboard: {
        writeText: (text: string) => Promise<void>;
      };
      cli: {
        detectClaude: () => Promise<string | null>;
      };
      workspace: {
        copyLive2d: (sourcePath: string, workingDir: string) => Promise<string>;
        writeSoulMd: (workingDir: string, content: string) => Promise<string>;
        readFile: (filePath: string) => Promise<string>;
        init: (workingDir: string) => Promise<void>;
      };
      live2d: {
        prepare: (modelDir: string) => Promise<string | null>;
        expressionMap: (modelDir: string) => Promise<Record<string, string | null>>;
      };
      on: (channel: string, callback: (...args: any[]) => void) => () => void;
    };
  }
}
