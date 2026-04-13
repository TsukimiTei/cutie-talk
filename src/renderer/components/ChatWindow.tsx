import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useAppStore } from '../stores/app-store';
import MessageBubble from './MessageBubble';
import ChatInput from './ChatInput';
import Live2DAvatar from './Live2DAvatar';
import type { Agent } from '../types';

export default function ChatWindow() {
  const {
    selectedAgentId, agents, messages,
    isSending, setIsSending,
    loadAgents, addToast,
    setView, setEditingAgentId,
    setCurrentExpression,
    currentExpression,
    avatarUrls,
  } = useAppStore();

  const agent = agents.find((a) => a.id === selectedAgentId) as Agent;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [showLargeAvatar, setShowLargeAvatar] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const handleSend = useCallback(async (content: string, attachments?: string[]) => {
    if (!content.trim() || !selectedAgentId || isSending) return;
    setIsSending(true);
    // Expression is now driven by App.tsx via message:stream/update events
    setCurrentExpression('thinking');

    try {
      await window.api.chat.send(selectedAgentId, content, attachments);
      loadAgents();
    } catch (err: any) {
      addToast(err.message || '发送失败', 'error');
    } finally {
      setIsSending(false);
    }
  }, [selectedAgentId, isSending]);

  const handleRetry = useCallback(async (messageId: string) => {
    const idx = messages.findIndex((m) => m.id === messageId);
    if (idx < 0) return;
    let userContent = '';
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i].role === 'user') { userContent = messages[i].content; break; }
    }
    if (!userContent) return;
    await window.api.message.delete(messageId);
    useAppStore.getState().loadMessages(selectedAgentId!);
    handleSend(userContent);
  }, [messages, selectedAgentId, handleSend]);

  if (!agent) return null;
  const hasLive2D = !!agent.live2dModelPath;

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
      {/* Chat content — overflow:hidden constrains flex layout */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Header */}
        <header className="titlebar-no-drag" style={{
          paddingTop: 48, paddingLeft: 20, paddingRight: 16, paddingBottom: 10,
          borderBottom: '1px solid var(--color-border)',
          background: 'var(--color-bg-secondary)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 30, height: 30, borderRadius: 9,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontWeight: 600, fontSize: 12, flexShrink: 0, overflow: 'hidden',
              background: avatarUrls[agent.id] ? 'transparent' : `linear-gradient(135deg, ${agent.avatarColor}, ${adjustColor(agent.avatarColor, -25)})`,
              boxShadow: 'var(--shadow-sm)',
            }}>
              {avatarUrls[agent.id]
                ? <img src={avatarUrls[agent.id]} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : agent.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--color-text-primary)', letterSpacing: '-0.01em', lineHeight: 1.2 }}>{agent.name}</h2>
              <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                {agent.backendType === 'openrouter' ? 'OpenRouter' : 'Claude Code'}
                {isSending && (
                  <span style={{ color: 'var(--color-accent)', marginLeft: 4 }}>思考中...</span>
                )}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {hasLive2D && (
              <HeaderBtn
                active={showLargeAvatar}
                onClick={() => setShowLargeAvatar(!showLargeAvatar)}
                title={showLargeAvatar ? '隐藏 Live2D' : '显示 Live2D'}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="12" cy="10" r="3" />
                  <path d="M7 21v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2" />
                </svg>
              </HeaderBtn>
            )}
            <HeaderBtn
              onClick={() => { setEditingAgentId(agent.id); setView('edit-agent'); }}
              title="编辑 Agent"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </HeaderBtn>
          </div>
        </header>

        {/* Messages */}
        <div ref={containerRef} style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingTop: 24, paddingBottom: 16, paddingLeft: 28, paddingRight: 28 }}>
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
                style={{ background: `linear-gradient(135deg, ${agent.avatarColor}22, ${agent.avatarColor}08)` }}>
                <span className="text-2xl" style={{ color: agent.avatarColor }}>
                  {agent.name.charAt(0).toUpperCase()}
                </span>
              </div>
              <p className="text-[13px] text-[var(--color-text-muted)] mb-1">与 <span className="text-[var(--color-text-secondary)] font-medium">{agent.name}</span> 开始对话</p>
              <p className="text-[11px] text-[var(--color-text-faint)]">发送一条消息开始吧</p>
            </div>
          )}

          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              agentName={agent.name}
              agentColor={agent.avatarColor}
              agentAvatarImage={avatarUrls[agent.id]}
              onRetry={msg.status === 'error' ? () => handleRetry(msg.id) : undefined}
            />
          ))}
          <div ref={messagesEndRef} />
        </div>

        <ChatInput onSend={handleSend} disabled={isSending} />
      </div>

      {/* Live2D — outside overflow:hidden wrapper so it's not clipped */}
      {hasLive2D && showLargeAvatar && (
        <Live2DOverlay agent={agent} currentExpression={currentExpression} setCurrentExpression={setCurrentExpression} />
      )}
    </div>
  );
}

function HeaderBtn({ onClick, title, children, active }: {
  onClick: () => void; title: string; children: React.ReactNode; active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`p-2 rounded-lg transition-all duration-150 active:scale-95 ${
        active
          ? 'bg-[var(--color-accent-muted)] text-[var(--color-accent)]'
          : 'hover:bg-[var(--color-bg-hover)] text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
      }`}
    >
      {children}
    </button>
  );
}

function expressionLabel(expr: string): string {
  const labels: Record<string, string> = {
    idle: '待机', attention: '注意', thinking: '思考中',
    happy: '开心', sad: '难过', angry: '生气', surprised: '惊讶', bored: '无聊',
  };
  return labels[expr] || expr;
}

function adjustColor(hex: string, amount: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amount));
  const b = Math.min(255, Math.max(0, (num & 0x0000FF) + amount));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
}

/* =====================================================
   Live2D Floating Overlay — character stands on top of
   the UI, anchored to the bottom-right of the window.
   No panel, no border, no controls — just the character.
   ===================================================== */
function Live2DOverlay({ agent, currentExpression }: {
  agent: Agent; currentExpression: string; setCurrentExpression: (e: string) => void;
}) {
  return (
    <div style={{
      position: 'absolute',
      top: 0,
      bottom: 0,
      right: -10,
      width: 360,
      zIndex: 10,
      pointerEvents: 'none',
      overflow: 'visible',
    }}>
      <div style={{
        width: '100%', height: '100%',
        pointerEvents: 'auto',
        filter: 'drop-shadow(-4px 2px 20px rgba(0,0,0,0.10))',
        overflow: 'visible',
      }}>
        <Live2DAvatar
          modelPath={agent.live2dModelPath!}
          width={360}
          height={900}
          expression={currentExpression}
        />
      </div>
    </div>
  );
}
