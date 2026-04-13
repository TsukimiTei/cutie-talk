import { create } from 'zustand';
import type { Agent, Message, Toast } from '../types';

interface AppState {
  // Agents
  agents: Agent[];
  selectedAgentId: string | null;
  loadAgents: () => Promise<void>;
  selectAgent: (id: string | null) => void;

  // Messages
  messages: Message[];
  loadMessages: (agentId: string) => Promise<void>;
  addMessage: (msg: Message) => void;
  updateMessage: (id: string, data: Partial<Message>) => void;

  // Sending state
  isSending: boolean;
  setIsSending: (v: boolean) => void;

  // UI
  view: 'chat' | 'settings' | 'create-agent' | 'edit-agent';
  setView: (v: AppState['view']) => void;
  editingAgentId: string | null;
  setEditingAgentId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  showImagePreview: string | null;
  setShowImagePreview: (src: string | null) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;

  // Toasts
  toasts: Toast[];
  addToast: (message: string, type?: Toast['type']) => void;
  removeToast: (id: string) => void;

  // Avatar URL cache
  avatarUrls: Record<string, string>;

  // Live2D expression
  currentExpression: string;
  setCurrentExpression: (expr: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  // Agents
  agents: [],
  selectedAgentId: null,

  loadAgents: async () => {
    const agents = await window.api.agent.list();
    // Resolve avatar URLs for agents that have avatarImage filenames
    const urls: Record<string, string> = {};
    await Promise.all(
      agents.map(async (a) => {
        if (a.avatarImage) {
          const url = await window.api.avatar.url(a.avatarImage);
          if (url) urls[a.id] = url;
        }
      })
    );
    set({ agents, avatarUrls: urls });
  },

  selectAgent: (id) => {
    set({ selectedAgentId: id, messages: [] });
    if (id) {
      get().loadMessages(id);
    }
  },

  // Messages
  messages: [],

  loadMessages: async (agentId) => {
    const messages = await window.api.message.list(agentId, 200);
    set({ messages });
  },

  addMessage: (msg) => {
    set((state) => {
      // Deduplicate by ID
      if (state.messages.some((m) => m.id === msg.id)) return state;
      return { messages: [...state.messages, msg] };
    });
  },

  updateMessage: (id, data) => {
    set((state) => ({
      messages: state.messages.map((m) => (m.id === id ? { ...m, ...data } : m)),
    }));
  },

  // Sending
  isSending: false,
  setIsSending: (v) => set({ isSending: v }),

  // UI
  view: 'chat',
  setView: (v) => set({ view: v }),
  editingAgentId: null,
  setEditingAgentId: (id) => set({ editingAgentId: id }),
  searchQuery: '',
  setSearchQuery: (q) => set({ searchQuery: q }),
  showImagePreview: null,
  setShowImagePreview: (src) => set({ showImagePreview: src }),
  sidebarCollapsed: false,
  setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),

  // Toasts
  toasts: [],
  addToast: (message, type = 'info') => {
    const id = Date.now().toString();
    set((state) => ({
      toasts: [...state.toasts, { id, message, type }],
    }));
    setTimeout(() => get().removeToast(id), 4000);
  },
  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  // Avatar URLs
  avatarUrls: {},

  // Live2D
  currentExpression: 'idle',
  setCurrentExpression: (expr) => set({ currentExpression: expr }),
}));
