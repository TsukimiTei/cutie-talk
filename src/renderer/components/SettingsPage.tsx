import React, { useEffect, useState } from 'react';
import { useAppStore } from '../stores/app-store';
import logoSrc from '../assets/logo.jpg';

export default function SettingsPage() {
  const { setView } = useAppStore();
  const [stats, setStats] = useState<{ dbSize: number; imageSize: number; total: number } | null>(null);

  useEffect(() => {
    window.api.storage.stats().then(setStats);
  }, []);

  const fmt = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
    return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <header
        className="titlebar-no-drag"
        style={{
          paddingTop: 52, paddingLeft: 24, paddingRight: 24, paddingBottom: 16,
          borderBottom: '1px solid var(--color-border)',
          background: 'var(--color-bg-secondary)',
          display: 'flex', alignItems: 'center', gap: 12,
        }}
      >
        <button
          onClick={() => setView('chat')}
          style={{
            padding: 6, borderRadius: 8, border: 'none', cursor: 'pointer',
            background: 'transparent', color: 'var(--color-text-muted)',
            display: 'flex', alignItems: 'center', transition: 'all 0.15s',
          }}
          onMouseOver={(e) => { e.currentTarget.style.background = 'var(--color-bg-hover)'; }}
          onMouseOut={(e) => { e.currentTarget.style.background = 'transparent'; }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <h2 style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--color-text-primary)' }}>
          设置
        </h2>
      </header>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 24px' }}>
        <div style={{ maxWidth: 560, margin: '0 auto' }}>

          {/* ============ 存储空间 ============ */}
          <Section title="存储空间">
            {stats ? (
              <div>
                <Row label="数据库" value={fmt(stats.dbSize)} />
                <Row label="图片缓存" value={fmt(stats.imageSize)} />
                <div style={{ height: 1, background: 'var(--color-border)', margin: '12px 0' }} />
                <Row label="总计" value={fmt(stats.total)} bold />

                {/* Bar */}
                <div style={{
                  width: '100%', height: 6, background: 'var(--color-bg-primary)',
                  borderRadius: 3, overflow: 'hidden', marginTop: 14,
                  display: 'flex',
                }}>
                  <div style={{
                    height: '100%', background: 'var(--color-accent)',
                    borderRadius: '3px 0 0 3px', transition: 'width 0.3s',
                    width: stats.total > 0 ? `${(stats.dbSize / stats.total) * 100}%` : '0%',
                  }} />
                  <div style={{
                    height: '100%', background: '#a78bfa',
                    borderRadius: '0 3px 3px 0', transition: 'width 0.3s',
                    width: stats.total > 0 ? `${(stats.imageSize / stats.total) * 100}%` : '0%',
                  }} />
                </div>

                {/* Legend */}
                <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
                  <Legend color="var(--color-accent)" label="数据库" />
                  <Legend color="#a78bfa" label="图片" />
                </div>
              </div>
            ) : (
              <div className="animate-shimmer" style={{ height: 80, borderRadius: 8 }} />
            )}
          </Section>

          {/* ============ 数据导出 ============ */}
          <Section title="数据导出">
            <p style={{ fontSize: 13, color: 'var(--color-text-muted)', lineHeight: 1.6 }}>
              在对话窗口右键菜单中，可将聊天记录导出为 Markdown 或 JSON 格式。
            </p>
          </Section>

          {/* ============ 关于 ============ */}
          <Section title="关于">
            {/* Logo + name */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
              <img
                src={logoSrc}
                alt="CutieAgent"
                style={{
                  width: 56, height: 56, borderRadius: 14,
                  boxShadow: 'var(--shadow-md)',
                  border: '1px solid var(--color-border)',
                }}
              />
              <div>
                <div style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--color-text-primary)' }}>
                  CutieAgent
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                  AI Agent 聊天伙伴
                </div>
              </div>
            </div>

            <Row label="版本" value="1.0.0" />
            <Row label="运行环境" value="macOS / Electron" />
            <Row label="渲染引擎" value="React + PIXI.js" />
            <Row label="数据库" value="SQLite (better-sqlite3)" />
          </Section>
        </div>
      </div>
    </div>
  );
}

/* ===================== Sub-components ===================== */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <h3 style={{
        fontSize: 11, fontWeight: 600, color: 'var(--color-text-faint)',
        marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.08em',
      }}>
        {title}
      </h3>
      <div style={{
        background: 'var(--color-bg-secondary)',
        borderRadius: 16,
        border: '1px solid var(--color-border)',
        padding: 20,
      }}>
        {children}
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '6px 0',
    }}>
      <span style={{
        fontSize: 13,
        fontWeight: bold ? 500 : 400,
        color: bold ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
      }}>
        {label}
      </span>
      <span style={{
        fontSize: 13,
        fontFamily: 'SF Mono, JetBrains Mono, monospace',
        fontVariantNumeric: 'tabular-nums',
        fontWeight: bold ? 600 : 400,
        color: bold ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
      }}>
        {value}
      </span>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--color-text-faint)' }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
      {label}
    </span>
  );
}
