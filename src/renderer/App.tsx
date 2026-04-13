import React, { useEffect } from 'react';
import { useAppStore } from './stores/app-store';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import AgentForm from './components/AgentForm';
import SettingsPage from './components/SettingsPage';
import ImagePreview from './components/ImagePreview';
import ToastContainer from './components/ToastContainer';
import { detectStreamingSentiment, detectSentiment } from './hooks/useSentiment';
import logoSrc from './assets/logo.jpg';

export default function App() {
  const { view, loadAgents, selectedAgentId, showImagePreview } = useAppStore();

  useEffect(() => {
    loadAgents();

    const unsub1 = window.api.on('message:new', (msg) => {
      const store = useAppStore.getState();
      if (msg.agentId === store.selectedAgentId) {
        store.addMessage(msg);
      }
    });

    // Streaming: analyze partial content and update expression in real-time
    const unsub2 = window.api.on('message:stream', (data) => {
      const store = useAppStore.getState();
      store.updateMessage(data.id, { content: data.content });
      // Live expression during streaming
      const expr = detectStreamingSentiment(data.content);
      store.setCurrentExpression(expr);
    });

    // Final message: analyze complete content for final expression
    const unsub3 = window.api.on('message:update', (data) => {
      const store = useAppStore.getState();
      store.updateMessage(data.id, data);
      if (data.status === 'sent' && data.content) {
        const expr = detectSentiment(data.content);
        store.setCurrentExpression(expr);
        // Return to idle after a delay
        setTimeout(() => {
          useAppStore.getState().setCurrentExpression('idle');
        }, 5000);
      } else if (data.status === 'error') {
        store.setCurrentExpression('sad');
        setTimeout(() => {
          useAppStore.getState().setCurrentExpression('idle');
        }, 4000);
      }
    });

    return () => { unsub1(); unsub2(); unsub3(); };
  }, []);

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', overflow: 'hidden', background: 'var(--color-bg-primary)' }}>
      {/* macOS titlebar drag region */}
      <div className="titlebar-drag" style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 40, pointerEvents: 'none', height: 38 }} />

      <Sidebar />

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
        {view === 'chat' && selectedAgentId && <ChatWindow />}
        {view === 'chat' && !selectedAgentId && <EmptyState />}
        {(view === 'create-agent' || view === 'edit-agent') && <AgentForm />}
        {view === 'settings' && <SettingsPage />}
      </main>

      {showImagePreview && <ImagePreview />}
      <ToastContainer />
    </div>
  );
}

function EmptyState() {
  const { setView } = useAppStore();
  return (
    <div className="flex-1 flex flex-col items-center justify-center">
      {/* Logo */}
      <div className="relative mb-8 animate-float">
        <div
          className="absolute rounded-3xl blur-2xl"
          style={{ inset: -12, background: 'var(--color-accent)', opacity: 0.08 }}
        />
        <img
          src={logoSrc}
          alt="CutieAgent"
          className="relative rounded-3xl"
          style={{ width: 96, height: 96, boxShadow: 'var(--shadow-md)', border: '1px solid var(--color-border)' }}
        />
      </div>

      <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 8, letterSpacing: '-0.01em' }}>
        欢迎使用 CutieAgent
      </h2>
      <p style={{ fontSize: 14, color: 'var(--color-text-muted)', marginBottom: 28, maxWidth: 280, textAlign: 'center', lineHeight: 1.6 }}>
        选择一个 Agent 开始对话，或创建一个新的智能伙伴
      </p>
      <button
        onClick={() => setView('create-agent')}
        className="titlebar-no-drag"
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '10px 24px', borderRadius: 14,
          background: 'var(--color-accent)', color: '#fff',
          fontSize: 14, fontWeight: 500, border: 'none', cursor: 'pointer',
          boxShadow: '0 2px 12px rgba(232,97,140,0.25)',
          transition: 'all 0.15s',
        }}
        onMouseOver={(e) => (e.currentTarget.style.background = 'var(--color-accent-hover)')}
        onMouseOut={(e) => (e.currentTarget.style.background = 'var(--color-accent)')}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        创建 Agent
      </button>
    </div>
  );
}
