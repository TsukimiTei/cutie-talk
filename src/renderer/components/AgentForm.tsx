import React, { useState, useEffect, CSSProperties } from 'react';
import { useAppStore } from '../stores/app-store';
import type { Agent, ParsedBackendConfig } from '../types';

const AVATAR_COLORS = [
  '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e', '#ef4444', '#f97316',
  '#eab308', '#22c55e', '#14b8a6', '#06b6d4',
  '#3b82f6', '#2563eb',
];

const POPULAR_MODELS = [
  'anthropic/claude-opus-4.6',
  'anthropic/claude-sonnet-4.6',
  'anthropic/claude-haiku-4.5',
  'openai/gpt-5.4',
];

const inputStyle: CSSProperties = {
  width: '100%', padding: '9px 14px',
  background: 'var(--color-bg-tertiary)', borderRadius: 12,
  fontSize: 13.5, outline: 'none',
  border: '1px solid var(--color-border-subtle)',
  color: 'var(--color-text-primary)', transition: 'all 0.2s',
};

const btnSecondary: CSSProperties = {
  padding: '9px 16px', background: 'var(--color-bg-tertiary)',
  borderRadius: 12, fontSize: 13, border: '1px solid var(--color-border-subtle)',
  color: 'var(--color-text-primary)', cursor: 'pointer', flexShrink: 0,
  transition: 'all 0.15s', whiteSpace: 'nowrap',
};

export default function AgentForm() {
  const { view, editingAgentId, agents, setView, selectAgent, loadAgents, addToast, avatarUrls } = useAppStore();
  const isEditing = view === 'edit-agent';
  const existingAgent = isEditing ? agents.find((a) => a.id === editingAgentId) : undefined;

  const [name, setName] = useState('');
  const [backendType, setBackendType] = useState<'openrouter' | 'claude-code'>('openrouter');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('anthropic/claude-sonnet-4.6');
  const [cliPath, setCliPath] = useState('claude');
  const [workingDir, setWorkingDir] = useState('');
  const [soulPrompt, setSoulPrompt] = useState('');
  const [soulMode, setSoulMode] = useState<'prompt' | 'soulmd'>('prompt');
  const [soulMdPath, setSoulMdPath] = useState('');
  const [soulMdPreview, setSoulMdPreview] = useState('');
  const [soulMdLoading, setSoulMdLoading] = useState(false);
  const [avatarImage, setAvatarImage] = useState('');       // filename stored in DB
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState(''); // resolved HTTP URL
  const [live2dPath, setLive2dPath] = useState('');
  const [avatarColor, setAvatarColor] = useState(
    AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]
  );
  const [cliDetecting, setCliDetecting] = useState(false);
  const [cliDetected, setCliDetected] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [live2dCopying, setLive2dCopying] = useState(false);

  useEffect(() => {
    if (backendType === 'claude-code' && !existingAgent && !cliDetected) detectCli();
  }, [backendType]);

  useEffect(() => {
    if (existingAgent) {
      setName(existingAgent.name);
      setBackendType(existingAgent.backendType);
      setSoulPrompt(existingAgent.soulPrompt || '');
      setSoulMode(existingAgent.soulMode || 'prompt');
      setSoulMdPath(existingAgent.soulMdPath || '');
      setAvatarImage(existingAgent.avatarImage || '');
      setAvatarPreviewUrl(avatarUrls[existingAgent.id] || '');
      setLive2dPath(existingAgent.live2dModelPath || '');
      setAvatarColor(existingAgent.avatarColor);
      try {
        const cfg: ParsedBackendConfig = JSON.parse(existingAgent.backendConfig);
        setApiKey(cfg.apiKey || ''); setModel(cfg.model || 'anthropic/claude-sonnet-4.6');
        setCliPath(cfg.cliPath || 'claude'); setWorkingDir(cfg.workingDirectory || '');
        if (cfg.cliPath) setCliDetected(true);
      } catch {}
    }
  }, [existingAgent]);

  // Load preview when soulMdPath is set (editing existing agent)
  useEffect(() => {
    if (soulMode === 'soulmd' && soulMdPath && !soulMdPreview) {
      loadSoulMdFile(soulMdPath);
    }
  }, [soulMode, soulMdPath]);

  const loadSoulMdFile = async (filePath: string) => {
    setSoulMdLoading(true);
    try {
      const content = await window.api.workspace.readFile(filePath);
      setSoulMdPreview(content);
      addToast('Soul MD 已加载', 'success');
    } catch (err: any) {
      addToast(err.message || '读取文件失败', 'error');
      setSoulMdPreview('');
    } finally {
      setSoulMdLoading(false);
    }
  };

  const handleSoulMdBrowse = async () => {
    const r = await window.api.dialog.openFile({
      title: '选择 Soul MD 文件',
      filters: [{ name: 'Markdown', extensions: ['md'] }],
      properties: ['openFile'],
    });
    if (r.canceled || !r.filePaths[0]) return;
    const filePath = r.filePaths[0];
    setSoulMdPath(filePath);
    await loadSoulMdFile(filePath);
  };

  const detectCli = async () => {
    setCliDetecting(true);
    try {
      const detected = await window.api.cli.detectClaude();
      if (detected) { setCliPath(detected); setCliDetected(true); addToast(`已检测到 Claude CLI: ${detected}`, 'success'); }
      else addToast('未检测到 Claude CLI，请手动输入路径', 'info');
    } catch { addToast('检测失败，请手动输入路径', 'error'); }
    finally { setCliDetecting(false); }
  };

  const copyToClipboard = async (text: string) => {
    await window.api.clipboard.writeText(text); setCopiedPath(true);
    addToast('已复制到剪贴板', 'success'); setTimeout(() => setCopiedPath(false), 2000);
  };

  const handleLive2dUpload = async () => {
    if (!workingDir.trim()) { addToast('请先设置工作目录', 'error'); return; }
    const r = await window.api.dialog.openDirectory({ title: '选择 Live2D 模型文件夹' });
    if (r.canceled || !r.filePaths[0]) return;
    setLive2dCopying(true);
    try {
      const destPath = await window.api.workspace.copyLive2d(r.filePaths[0], workingDir);
      setLive2dPath(destPath); addToast('Live2D 模型已复制到 Appearance 目录', 'success');
    } catch (err: any) { addToast(err.message || '复制模型失败', 'error'); }
    finally { setLive2dCopying(false); }
  };

  const handleSubmit = async () => {
    if (!name.trim()) { addToast('请输入 Agent 名称', 'error'); return; }
    const backendConfig: ParsedBackendConfig = {};
    if (backendType === 'openrouter') {
      if (!apiKey.trim()) { addToast('请输入 OpenRouter API Key', 'error'); return; }
      backendConfig.apiKey = apiKey; backendConfig.model = model;
    } else {
      backendConfig.cliPath = cliPath || 'claude';
      backendConfig.workingDirectory = workingDir || undefined;
    }
    const data: Partial<Agent> = {
      name: name.trim(), backendType, backendConfig: JSON.stringify(backendConfig),
      soulPrompt: soulMode === 'soulmd' ? (soulMdPreview || undefined) : (soulPrompt.trim() || undefined),
      soulMode, soulMdPath: soulMode === 'soulmd' ? soulMdPath : undefined,
      avatarImage: avatarImage || undefined,
      live2dModelPath: live2dPath || undefined, avatarColor,
    };
    try {
      const wd = backendType === 'claude-code' ? workingDir : undefined;
      if (wd) await window.api.workspace.init(wd);
      const finalSoul = soulMode === 'soulmd' ? soulMdPreview : soulPrompt.trim();
      if (wd && finalSoul) await window.api.workspace.writeSoulMd(wd, finalSoul);
      if (isEditing && editingAgentId) { await window.api.agent.update(editingAgentId, data); addToast('Agent 已更新', 'success'); }
      else { const a = await window.api.agent.create(data); selectAgent(a.id); addToast('Agent 已创建', 'success'); }
      await loadAgents(); setView('chat');
    } catch (err: any) { addToast(err.message || '操作失败', 'error'); }
  };

  const onFocus = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    e.target.style.borderColor = 'var(--color-accent)';
    e.target.style.boxShadow = '0 0 0 3px var(--color-accent-muted)';
    e.target.style.background = 'var(--color-bg-secondary)';
  };
  const onBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    e.target.style.borderColor = 'var(--color-border-subtle)';
    e.target.style.boxShadow = 'none';
    e.target.style.background = 'var(--color-bg-tertiary)';
  };
  const hoverIn = (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = 'var(--color-bg-hover)'; };
  const hoverOut = (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = 'var(--color-bg-tertiary)'; };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <header className="titlebar-no-drag" style={{
        paddingTop: 52, paddingLeft: 24, paddingRight: 24, paddingBottom: 16,
        borderBottom: '1px solid var(--color-border)', background: 'var(--color-bg-secondary)',
        display: 'flex', alignItems: 'center', gap: 12,
      }}>
        <button onClick={() => setView('chat')} style={{
          padding: 6, borderRadius: 8, border: 'none', cursor: 'pointer',
          background: 'transparent', color: 'var(--color-text-muted)', display: 'flex',
        }}
          onMouseOver={e => { e.currentTarget.style.background = 'var(--color-bg-hover)'; }}
          onMouseOut={e => { e.currentTarget.style.background = 'transparent'; }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-primary)' }}>
          {isEditing ? '编辑 Agent' : '创建 Agent'}
        </h2>
      </header>

      {/* Scroll area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 24px' }}>
        <div style={{ maxWidth: 560, margin: '0 auto' }}>

          {/* 名称 + 头像 */}
          <Field label="名称" required>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {/* 可点击的头像区域 */}
              <div
                onClick={async () => {
                  const r = await window.api.dialog.openFile({
                    title: '选择头像图片',
                    filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
                    properties: ['openFile'],
                  });
                  if (r.canceled || !r.filePaths[0]) return;
                  try {
                    const filename = await window.api.avatar.save(r.filePaths[0]);
                    const url = await window.api.avatar.url(filename);
                    setAvatarImage(filename);
                    setAvatarPreviewUrl(url || '');
                    addToast('头像已设置', 'success');
                  } catch (err: any) { addToast(err.message || '设置头像失败', 'error'); }
                }}
                style={{
                  width: 64, height: 64, borderRadius: 16, flexShrink: 0, cursor: 'pointer',
                  position: 'relative', overflow: 'hidden',
                  background: avatarPreviewUrl ? 'transparent' : `linear-gradient(135deg, ${avatarColor}, ${adj(avatarColor, -30)})`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: 'var(--shadow-md)', transition: 'all 0.2s',
                  border: '2px solid var(--color-border-subtle)',
                }}
                onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--color-accent)'; e.currentTarget.style.transform = 'scale(1.05)'; }}
                onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--color-border-subtle)'; e.currentTarget.style.transform = 'scale(1)'; }}
                title="点击更换头像"
              >
                {avatarPreviewUrl ? (
                  <img src={avatarPreviewUrl} alt="avatar"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span style={{ color: '#fff', fontWeight: 700, fontSize: 22 }}>
                    {name ? name.charAt(0).toUpperCase() : '?'}
                  </span>
                )}
                {/* Hover overlay */}
                <div style={{
                  position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  opacity: 0, transition: 'opacity 0.15s',
                }}
                  onMouseOver={e => { e.currentTarget.style.opacity = '1'; }}
                  onMouseOut={e => { e.currentTarget.style.opacity = '0'; }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <input type="text" value={name} onChange={e => setName(e.target.value)}
                  placeholder="给你的 Agent 起个名字"
                  style={{ ...inputStyle }} onFocus={onFocus} onBlur={onBlur} autoFocus />
                {avatarPreviewUrl && (
                  <button onClick={(e) => { e.stopPropagation(); setAvatarImage(''); setAvatarPreviewUrl(''); addToast('头像已移除', 'info'); }}
                    style={{ marginTop: 6, fontSize: 11, color: 'var(--color-text-faint)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                    onMouseOver={e => { e.currentTarget.style.color = 'var(--color-error)'; }}
                    onMouseOut={e => { e.currentTarget.style.color = 'var(--color-text-faint)'; }}
                  >移除头像</button>
                )}
              </div>
            </div>
            {/* 颜色选择器（无自定义头像时作为底色） */}
            <div style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              {!avatarPreviewUrl && <span style={{ fontSize: 11, color: 'var(--color-text-faint)', marginRight: 4 }}>底色</span>}
              {AVATAR_COLORS.map(c => (
                <button key={c} onClick={() => setAvatarColor(c)} style={{
                  width: 22, height: 22, borderRadius: '50%', border: 'none', cursor: 'pointer',
                  backgroundColor: c, transition: 'all 0.15s',
                  outline: avatarColor === c ? '2px solid var(--color-accent)' : 'none',
                  outlineOffset: 2, opacity: avatarColor === c ? 1 : 0.7,
                  transform: avatarColor === c ? 'scale(1.15)' : 'scale(1)',
                }} />
              ))}
            </div>
          </Field>

          {/* 后端类型 */}
          <Field label="后端类型" required>
            <div style={{ display: 'flex', gap: 12 }}>
              <BackendOption selected={backendType === 'openrouter'} onClick={() => setBackendType('openrouter')} title="OpenRouter" desc="通过 API 调用各种模型" />
              <BackendOption selected={backendType === 'claude-code'} onClick={() => setBackendType('claude-code')} title="Claude Code" desc="CLI 子进程模式" />
            </div>
          </Field>

          {/* 后端配置 */}
          {backendType === 'openrouter' ? (<>
            <Field label="API Key" required>
              <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="sk-or-..." style={inputStyle} onFocus={onFocus} onBlur={onBlur} />
            </Field>
            <Field label="模型">
              <select value={model} onChange={e => setModel(e.target.value)} style={inputStyle} onFocus={onFocus as any} onBlur={onBlur as any}>
                {POPULAR_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
              <input type="text" value={model} onChange={e => setModel(e.target.value)} placeholder="或输入自定义模型 ID"
                style={{ ...inputStyle, marginTop: 8 }} onFocus={onFocus} onBlur={onBlur} />
            </Field>
          </>) : (<>
            <Field label="CLI 路径">
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1, position: 'relative' }}>
                  <input type="text" value={cliPath} onChange={e => { setCliPath(e.target.value); setCliDetected(false); }}
                    placeholder="claude (默认)" style={inputStyle} onFocus={onFocus} onBlur={onBlur} />
                  {cliDetected && <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-success)' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12" /></svg>
                  </span>}
                </div>
                <button onClick={detectCli} disabled={cliDetecting} style={{ ...btnSecondary, opacity: cliDetecting ? 0.5 : 1 }} onMouseOver={hoverIn} onMouseOut={hoverOut}>
                  {cliDetecting ? '检测中...' : '自动检测'}
                </button>
              </div>
            </Field>
            <Field label="工作目录">
              <div style={{ display: 'flex', gap: 8 }}>
                <input type="text" value={workingDir} onChange={e => setWorkingDir(e.target.value)} placeholder="默认使用 HOME 目录"
                  style={{ ...inputStyle, flex: 1 }} readOnly onFocus={onFocus} onBlur={onBlur} />
                {workingDir && <button onClick={() => copyToClipboard(workingDir)} style={btnSecondary} onMouseOver={hoverIn} onMouseOut={hoverOut}>{copiedPath ? '已复制' : '复制'}</button>}
                <button onClick={async () => { const r = await window.api.dialog.openDirectory({ title: '选择工作目录' }); if (!r.canceled && r.filePaths[0]) setWorkingDir(r.filePaths[0]); }}
                  style={btnSecondary} onMouseOver={hoverIn} onMouseOut={hoverOut}>浏览</button>
              </div>
              {workingDir && <p style={{ fontSize: 11, color: 'var(--color-text-faint)', marginTop: 6 }}>将在此目录下创建 Appearance/ · memory/ · assets/ · soul.md</p>}
            </Field>
          </>)}

          {/* Live2D */}
          <Field label="Live2D 模型" hint={backendType === 'claude-code' && workingDir ? '上传后复制到 Appearance/' : '可选'}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="text" value={live2dPath} placeholder={backendType === 'claude-code' && workingDir ? '点击上传选择模型文件夹' : '模型文件夹路径'}
                style={{ ...inputStyle, flex: 1 }} readOnly onFocus={onFocus} onBlur={onBlur} />
              {live2dPath && <button onClick={() => copyToClipboard(live2dPath)} style={btnSecondary} onMouseOver={hoverIn} onMouseOut={hoverOut}>复制</button>}
              <button
                onClick={backendType === 'claude-code' && workingDir ? handleLive2dUpload : async () => { const r = await window.api.dialog.openDirectory({ title: '选择 Live2D 模型文件夹' }); if (!r.canceled && r.filePaths[0]) setLive2dPath(r.filePaths[0]); }}
                disabled={live2dCopying} style={{ ...btnSecondary, opacity: live2dCopying ? 0.5 : 1 }} onMouseOver={hoverIn} onMouseOut={hoverOut}>
                {live2dCopying ? '复制中...' : (backendType === 'claude-code' && workingDir ? '上传' : '浏览')}
              </button>
            </div>
          </Field>

          {/* Soul Prompt */}
          <Field label="人设" hint="可选 · 定义 Agent 的角色与个性">
            {/* Mode toggle */}
            <div style={{
              display: 'inline-flex', borderRadius: 10, overflow: 'hidden', marginBottom: 12,
              border: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-tertiary)',
            }}>
              <button onClick={() => setSoulMode('prompt')} style={{
                padding: '7px 16px', fontSize: 12, fontWeight: 500, border: 'none', cursor: 'pointer',
                transition: 'all 0.15s', letterSpacing: '0.02em',
                background: soulMode === 'prompt' ? 'var(--color-accent)' : 'transparent',
                color: soulMode === 'prompt' ? '#fff' : 'var(--color-text-muted)',
              }}>Prompt</button>
              <button onClick={() => setSoulMode('soulmd')} style={{
                padding: '7px 16px', fontSize: 12, fontWeight: 500, border: 'none', cursor: 'pointer',
                transition: 'all 0.15s', letterSpacing: '0.02em',
                background: soulMode === 'soulmd' ? 'var(--color-accent)' : 'transparent',
                color: soulMode === 'soulmd' ? '#fff' : 'var(--color-text-muted)',
              }}>Soul MD</button>
            </div>

            {soulMode === 'prompt' ? (
              <textarea value={soulPrompt} onChange={e => setSoulPrompt(e.target.value)}
                placeholder="为这个 Agent 写一段角色设定..." rows={5}
                style={{ ...inputStyle, resize: 'none' as const, lineHeight: 1.6, padding: '12px 14px' }}
                onFocus={onFocus as any} onBlur={onBlur as any} />
            ) : (
              <div>
                {/* File picker */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="text" value={soulMdPath} placeholder="选择 .md 文件路径"
                    style={{ ...inputStyle, flex: 1 }} readOnly onFocus={onFocus} onBlur={onBlur} />
                  <button onClick={handleSoulMdBrowse} disabled={soulMdLoading}
                    style={{ ...btnSecondary, opacity: soulMdLoading ? 0.5 : 1 }}
                    onMouseOver={hoverIn} onMouseOut={hoverOut}>
                    {soulMdLoading ? '读取中...' : '浏览'}
                  </button>
                  {soulMdPath && (
                    <button onClick={() => loadSoulMdFile(soulMdPath)} disabled={soulMdLoading}
                      style={{ ...btnSecondary, opacity: soulMdLoading ? 0.5 : 1 }}
                      onMouseOver={hoverIn} onMouseOut={hoverOut}
                      title="从文件重新加载">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                      </svg>
                    </button>
                  )}
                </div>

                {/* Preview */}
                {soulMdPreview && (
                  <div style={{
                    marginTop: 10, padding: '12px 14px', borderRadius: 12,
                    background: 'var(--color-bg-tertiary)', border: '1px solid var(--color-border-subtle)',
                    maxHeight: 200, overflowY: 'auto', fontSize: 12.5, lineHeight: 1.7,
                    color: 'var(--color-text-secondary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                  }}>
                    {soulMdPreview}
                  </div>
                )}
                {soulMdPath && !soulMdPreview && !soulMdLoading && (
                  <p style={{ fontSize: 11, color: 'var(--color-text-faint)', marginTop: 8 }}>
                    文件内容为空或加载失败，请确认文件路径正确
                  </p>
                )}
                {!soulMdPath && (
                  <p style={{ fontSize: 11, color: 'var(--color-text-faint)', marginTop: 8 }}>
                    选择一个 Markdown 文件作为 Agent 的人设定义，文件修改后对话时会自动读取最新内容
                  </p>
                )}
              </div>
            )}
          </Field>

          {/* Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 8, paddingBottom: 40 }}>
            <button onClick={() => setView('chat')} style={{
              padding: '10px 20px', borderRadius: 12, fontSize: 13, border: 'none', cursor: 'pointer',
              background: 'transparent', color: 'var(--color-text-muted)', transition: 'all 0.15s',
            }}
              onMouseOver={e => { e.currentTarget.style.background = 'var(--color-bg-hover)'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
              onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-muted)'; }}
            >取消</button>
            <button onClick={handleSubmit} style={{
              padding: '10px 24px', borderRadius: 12, fontSize: 13, fontWeight: 500, border: 'none', cursor: 'pointer',
              background: 'var(--color-accent)', color: '#fff', transition: 'all 0.15s',
              boxShadow: '0 2px 8px rgba(232,97,140,0.25)',
            }}
              onMouseOver={e => { e.currentTarget.style.background = 'var(--color-accent-hover)'; }}
              onMouseOut={e => { e.currentTarget.style.background = 'var(--color-accent)'; }}
            >{isEditing ? '保存修改' : '创建 Agent'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 8, textTransform: 'uppercase' as const, letterSpacing: '0.06em' }}>
        {label}
        {required && <span style={{ color: 'var(--color-error)', fontSize: 10 }}>*</span>}
        {hint && <span style={{ color: 'var(--color-text-faint)', fontSize: 10, fontWeight: 400, textTransform: 'none' as const, letterSpacing: 'normal' }}>{hint}</span>}
      </label>
      {children}
    </div>
  );
}

function BackendOption({ selected, onClick, title, desc }: { selected: boolean; onClick: () => void; title: string; desc: string }) {
  return (
    <button onClick={onClick} style={{
      flex: 1, padding: '14px 16px', borderRadius: 12, textAlign: 'left' as const, cursor: 'pointer', transition: 'all 0.15s',
      border: selected ? '1px solid rgba(232,97,140,0.3)' : '1px solid var(--color-border-subtle)',
      background: selected ? 'var(--color-accent-muted)' : 'transparent',
    }}
      onMouseOver={e => { if (!selected) { e.currentTarget.style.background = 'var(--color-bg-hover)'; e.currentTarget.style.borderColor = 'var(--color-border-strong)'; }}}
      onMouseOut={e => { if (!selected) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'var(--color-border-subtle)'; }}}
    >
      <div style={{ fontSize: 13, fontWeight: 500, color: selected ? 'var(--color-accent-hover)' : 'var(--color-text-primary)' }}>{title}</div>
      <div style={{ fontSize: 11, marginTop: 2, color: 'var(--color-text-muted)' }}>{desc}</div>
    </button>
  );
}

function adj(hex: string, amount: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xFF) + amount));
  const b = Math.min(255, Math.max(0, (n & 0xFF) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
