import React, { useMemo, useState } from 'react';
import { useAppStore } from '../stores/app-store';
import type { Agent } from '../types';
import logoSrc from '../assets/logo.jpg';

export default function Sidebar() {
  const {
    agents, selectedAgentId, selectAgent,
    searchQuery, setSearchQuery,
    setView, setEditingAgentId,
    view,
    sidebarCollapsed, setSidebarCollapsed,
  } = useAppStore();

  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; agent: Agent } | null>(null);

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return agents;
    const q = searchQuery.toLowerCase();
    return agents.filter((a) => a.name.toLowerCase().includes(q));
  }, [agents, searchQuery]);

  const handleDelete = async (agent: Agent) => {
    setCtxMenu(null);
    if (confirm(`确定要删除「${agent.name}」吗？\n\n聊天记录将被保留在归档中。`)) {
      await window.api.agent.delete(agent.id);
      if (selectedAgentId === agent.id) selectAgent(null);
      useAppStore.getState().loadAgents();
    }
  };

  // ===== Collapsed sidebar: avatar-only strip =====
  if (sidebarCollapsed) {
    return (
      <aside
        className="flex flex-col items-center h-screen"
        style={{
          width: 68, minWidth: 68, background: 'var(--sidebar-bg)',
          borderRight: '1px solid var(--color-border)',
        }}
      >
        {/* macOS traffic light space */}
        <div style={{ height: 38, minHeight: 38, flexShrink: 0 }} />
        {/* Expand button */}
        <div className="titlebar-no-drag" style={{ padding: '4px 0 8px', flexShrink: 0 }}>
          <IconButton onClick={() => setSidebarCollapsed(false)} title="展开侧栏">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <line x1="9" y1="3" x2="9" y2="21" />
              <polyline points="13 8 16 12 13 16" />
            </svg>
          </IconButton>
        </div>

        {/* Divider */}
        <div style={{ width: 32, height: 1, background: 'var(--color-border)', marginBottom: 8 }} />

        {/* Agent avatars */}
        <div className="flex-1 overflow-y-auto flex flex-col items-center gap-2" style={{ padding: '0 0 8px', width: '100%' }}>
          {filtered.map((agent) => (
            <CollapsedAgentItem
              key={agent.id}
              agent={agent}
              isSelected={selectedAgentId === agent.id && view === 'chat'}
              onClick={() => { selectAgent(agent.id); setView('chat'); }}
              onContextMenu={(e) => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY, agent }); }}
            />
          ))}
        </div>

        {/* Bottom: new + settings */}
        <div className="titlebar-no-drag" style={{ padding: '8px 0 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <IconButton onClick={() => setView('create-agent')} title="新建 Agent">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </IconButton>
          <IconButton onClick={() => setView('settings')} title="设置">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </IconButton>
        </div>

        {/* Context menu (same as expanded) */}
        {ctxMenu && <ContextMenu ctxMenu={ctxMenu} setCtxMenu={setCtxMenu} handleDelete={handleDelete} setEditingAgentId={setEditingAgentId} setView={setView} />}
      </aside>
    );
  }

  // ===== Expanded sidebar =====
  return (
    <aside
      className="flex flex-col h-screen"
      style={{
        width: 'var(--sidebar-width)', minWidth: 'var(--sidebar-width)',
        background: 'var(--sidebar-bg)', borderRight: '1px solid var(--color-border)',
      }}
    >
      {/* macOS traffic light space */}
      <div style={{ height: 38, minHeight: 38, flexShrink: 0 }} />
      {/* Header row */}
      <div className="titlebar-no-drag" style={{ padding: '0 16px 10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src={logoSrc} alt="Logo" style={{ width: 32, height: 32, borderRadius: 9, boxShadow: 'var(--shadow-sm)' }} />
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text-primary)', letterSpacing: '-0.01em' }}>CutieAgent</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <IconButton onClick={() => setSidebarCollapsed(true)} title="收起侧栏">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <line x1="9" y1="3" x2="9" y2="21" />
              <polyline points="16 8 13 12 16 16" />
            </svg>
          </IconButton>
          <IconButton onClick={() => setView('settings')} title="设置">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </IconButton>
          <IconButton onClick={() => setView('create-agent')} title="新建 Agent">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </IconButton>
        </div>
      </div>

      {/* Search */}
      <div className="titlebar-no-drag" style={{ padding: '0 12px 8px' }}>
        <div style={{ position: 'relative' }}>
          <svg style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-faint)' }}
            width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input type="text" placeholder="搜索 Agent..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%', paddingLeft: 34, paddingRight: 12, paddingTop: 7, paddingBottom: 7,
              background: 'var(--color-bg-secondary)', borderRadius: 10, fontSize: 13,
              color: 'var(--color-text-primary)', outline: 'none',
              border: '1px solid var(--color-border-subtle)', transition: 'all 0.2s',
            }}
            onFocus={(e) => { e.target.style.borderColor = 'var(--color-accent)'; e.target.style.boxShadow = '0 0 0 3px var(--color-accent-muted)'; }}
            onBlur={(e) => { e.target.style.borderColor = 'var(--color-border-subtle)'; e.target.style.boxShadow = 'none'; }}
          />
        </div>
      </div>

      <div style={{ margin: '0 12px', height: 1, background: 'var(--color-border)' }} />

      {/* Agent list */}
      <div className="flex-1 overflow-y-auto" style={{ padding: '8px 6px 12px' }}>
        {filtered.length === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 48, paddingLeft: 16, paddingRight: 16 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--color-bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12, border: '1px solid var(--color-border-subtle)' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-faint)" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <p style={{ fontSize: 13, color: 'var(--color-text-muted)', textAlign: 'center', lineHeight: 1.5 }}>
              {searchQuery ? '未找到匹配的 Agent' : '还没有 Agent'}
            </p>
            {!searchQuery && (
              <button onClick={() => setView('create-agent')} style={{ marginTop: 10, fontSize: 12, color: 'var(--color-accent)', background: 'none', border: 'none', cursor: 'pointer' }}>
                创建第一个 Agent
              </button>
            )}
          </div>
        )}
        {filtered.map((agent) => (
          <AgentItem key={agent.id} agent={agent}
            isSelected={selectedAgentId === agent.id && view === 'chat'}
            onClick={() => { selectAgent(agent.id); setView('chat'); }}
            onContextMenu={(e) => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY, agent }); }}
          />
        ))}
      </div>

      {ctxMenu && <ContextMenu ctxMenu={ctxMenu} setCtxMenu={setCtxMenu} handleDelete={handleDelete} setEditingAgentId={setEditingAgentId} setView={setView} />}
    </aside>
  );
}

// ===== Collapsed avatar item =====
function CollapsedAgentItem({ agent, isSelected, onClick, onContextMenu }: {
  agent: Agent; isSelected: boolean; onClick: () => void; onContextMenu: (e: React.MouseEvent) => void;
}) {
  const { avatarUrls } = useAppStore();
  const avatarUrl = avatarUrls[agent.id];
  const initial = agent.name.charAt(0).toUpperCase();

  return (
    <div
      onClick={onClick}
      onContextMenu={onContextMenu}
      className="titlebar-no-drag"
      title={agent.name}
      style={{
        width: 44, height: 44, borderRadius: 14, cursor: 'pointer', overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontWeight: 600, fontSize: 15, flexShrink: 0,
        background: avatarUrl ? 'transparent' : `linear-gradient(135deg, ${agent.avatarColor}, ${adj(agent.avatarColor, -25)})`,
        boxShadow: isSelected ? `0 2px 8px ${agent.avatarColor}33` : 'var(--shadow-sm)',
        outline: isSelected ? '2.5px solid var(--color-accent)' : '2.5px solid transparent',
        outlineOffset: 2,
        transition: 'all 0.15s',
      }}
      onMouseOver={(e) => { if (!isSelected) e.currentTarget.style.outline = '2.5px solid var(--color-border-strong)'; }}
      onMouseOut={(e) => { if (!isSelected) e.currentTarget.style.outline = '2.5px solid transparent'; }}
    >
      {avatarUrl
        ? <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : initial}
    </div>
  );
}

// ===== Expanded agent item =====
function AgentItem({ agent, isSelected, onClick, onContextMenu }: {
  agent: Agent; isSelected: boolean; onClick: () => void; onContextMenu: (e: React.MouseEvent) => void;
}) {
  const { avatarUrls } = useAppStore();
  const avatarUrl = avatarUrls[agent.id];
  const initial = agent.name.charAt(0).toUpperCase();
  const lastTime = agent.lastMessageAt ? formatTime(agent.lastMessageAt) : '';
  const modelLabel = agent.backendType === 'openrouter' ? (() => {
    try { return JSON.parse(agent.backendConfig).model?.split('/').pop() || 'OpenRouter'; } catch { return 'OpenRouter'; }
  })() : 'Claude Code';

  return (
    <div onClick={onClick} onContextMenu={onContextMenu} className="titlebar-no-drag"
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px',
        borderRadius: 12, cursor: 'pointer', transition: 'all 0.15s', marginBottom: 2,
        background: isSelected ? 'var(--color-accent-muted)' : 'transparent',
        border: isSelected ? '1px solid rgba(232,97,140,0.15)' : '1px solid transparent',
      }}
      onMouseOver={(e) => { if (!isSelected) e.currentTarget.style.background = 'var(--color-bg-hover)'; }}
      onMouseOut={(e) => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
    >
      <div style={{
        width: 40, height: 40, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontWeight: 600, fontSize: 14, flexShrink: 0, overflow: 'hidden',
        background: avatarUrl ? 'transparent' : `linear-gradient(135deg, ${agent.avatarColor}, ${adj(agent.avatarColor, -25)})`,
        boxShadow: isSelected ? `0 2px 8px ${agent.avatarColor}33` : 'var(--shadow-sm)',
      }}>
        {avatarUrl
          ? <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : initial}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: isSelected ? 'var(--color-accent-hover)' : 'var(--color-text-primary)' }}>
            {agent.name}
          </span>
          {lastTime && <span style={{ fontSize: 11, color: 'var(--color-text-faint)', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{lastTime}</span>}
        </div>
        <p style={{ fontSize: 11, color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 2 }}>
          {modelLabel}
        </p>
      </div>
    </div>
  );
}

// ===== Context menu (shared) =====
function ContextMenu({ ctxMenu, setCtxMenu, handleDelete, setEditingAgentId, setView }: {
  ctxMenu: { x: number; y: number; agent: Agent };
  setCtxMenu: (v: null) => void;
  handleDelete: (agent: Agent) => void;
  setEditingAgentId: (id: string) => void;
  setView: (v: any) => void;
}) {
  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 50 }} onClick={() => setCtxMenu(null)} />
      <div className="animate-fade-in-scale" style={{
        position: 'fixed', zIndex: 50, left: ctxMenu.x, top: ctxMenu.y,
        background: 'var(--color-bg-secondary)', border: '1px solid var(--color-border-strong)',
        borderRadius: 12, boxShadow: 'var(--shadow-lg)', padding: '6px 4px', minWidth: 150,
      }}>
        <CtxBtn onClick={() => { setCtxMenu(null); setEditingAgentId(ctxMenu.agent.id); setView('edit-agent'); }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
          编辑
        </CtxBtn>
        <div style={{ margin: '4px 8px', height: 1, background: 'var(--color-border)' }} />
        <CtxBtn onClick={() => handleDelete(ctxMenu.agent)} danger>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
          删除
        </CtxBtn>
      </div>
    </>
  );
}

function IconButton({ onClick, title, children }: { onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} title={title}
      style={{
        padding: 6, borderRadius: 8, border: 'none', cursor: 'pointer',
        background: 'transparent', color: 'var(--color-text-muted)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s',
      }}
      onMouseOver={(e) => { e.currentTarget.style.background = 'var(--color-bg-hover)'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
      onMouseOut={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-muted)'; }}
    >{children}</button>
  );
}

function CtxBtn({ onClick, children, danger }: { onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button onClick={onClick}
      style={{
        width: '100%', padding: '6px 12px', fontSize: 13, textAlign: 'left',
        display: 'flex', alignItems: 'center', gap: 10, borderRadius: 8,
        border: 'none', cursor: 'pointer', transition: 'background 0.1s', background: 'transparent',
        color: danger ? 'var(--color-error)' : 'var(--color-text-primary)',
      }}
      onMouseOver={(e) => { e.currentTarget.style.background = danger ? 'var(--color-error-muted)' : 'var(--color-bg-hover)'; }}
      onMouseOut={(e) => { e.currentTarget.style.background = 'transparent'; }}
    >{children}</button>
  );
}

function adj(hex: string, amount: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xFF) + amount));
  const b = Math.min(255, Math.max(0, (n & 0xFF) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function formatTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return '刚刚';
  if (m < 60) return `${m}分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}小时前`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}天前`;
  return new Date(iso).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
}
