import React, { useState, useRef, useCallback } from 'react';

interface Props {
  onSend: (content: string, attachments?: string[]) => void;
  disabled: boolean;
}

export default function ChatInput({ onSend, disabled }: Props) {
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<{ name: string; path: string }[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleSend = () => {
    if (!content.trim() && attachments.length === 0) return;
    const files = attachments.map((a) => a.path);
    const text = content.trim() + (files.length > 0 ? '\n\n[附件: ' + attachments.map(a => a.name).join(', ') + ']' : '');
    onSend(text, files.length > 0 ? files : undefined);
    setContent('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    const newAttachments = files.map((f) => ({
      name: f.name,
      path: (f as any).path || f.name,
    }));
    setAttachments((prev) => [...prev, ...newAttachments]);
  }, []);

  const removeAttachment = (idx: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const canSend = (content.trim() || attachments.length > 0) && !disabled;

  return (
    <div
      style={{
        flexShrink: 0,
        borderTop: isDragOver ? '2px solid var(--color-accent)' : '1px solid var(--color-border)',
        background: 'var(--color-bg-secondary)',
        padding: '10px 16px 8px',
        transition: 'all 0.2s',
        ...(isDragOver ? { background: 'var(--color-accent-subtle)' } : {}),
      }}
      onDrop={handleDrop}
      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
      onDragLeave={() => setIsDragOver(false)}
    >
      {/* Attachments */}
      {attachments.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {attachments.map((att, i) => (
            <div
              key={i}
              className="animate-fade-in-scale"
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '4px 6px 4px 10px',
                background: 'var(--color-bg-tertiary)',
                border: '1px solid var(--color-border)',
                borderRadius: 8, fontSize: 12, color: 'var(--color-text-secondary)',
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-faint)" strokeWidth="2" strokeLinecap="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <span style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{att.name}</span>
              <button
                onClick={() => removeAttachment(i)}
                style={{
                  padding: 2, borderRadius: 4, border: 'none', cursor: 'pointer',
                  background: 'transparent', color: 'var(--color-text-faint)',
                  display: 'flex', transition: 'color 0.15s',
                }}
                onMouseOver={e => { e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
                onMouseOut={e => { e.currentTarget.style.color = 'var(--color-text-faint)'; }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
        {/* Attach */}
        <button
          onClick={async () => {
            const result = await window.api.dialog.openFile({ properties: ['openFile', 'multiSelections'] });
            if (!result.canceled && result.filePaths.length > 0) {
              const newAtts = result.filePaths.map((p: string) => ({ name: p.split('/').pop() || p, path: p }));
              setAttachments((prev) => [...prev, ...newAtts]);
            }
          }}
          style={{
            padding: 7, borderRadius: 10, border: 'none', cursor: 'pointer',
            background: 'transparent', color: 'var(--color-text-muted)',
            display: 'flex', flexShrink: 0, transition: 'all 0.15s',
            marginBottom: 1,
          }}
          onMouseOver={e => { e.currentTarget.style.background = 'var(--color-bg-hover)'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
          onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-muted)'; }}
          title="添加文件"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
          </svg>
        </button>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={content}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder={isDragOver ? '释放以添加文件...' : '输入消息...'}
          disabled={disabled}
          rows={1}
          style={{
            flex: 1, resize: 'none',
            background: 'var(--color-bg-primary)',
            borderRadius: 12, padding: '9px 14px',
            fontSize: 13.5, color: 'var(--color-text-primary)',
            outline: 'none',
            border: '1px solid var(--color-border)',
            minHeight: 40, maxHeight: 180,
            lineHeight: 1.6, transition: 'all 0.2s',
            opacity: disabled ? 0.4 : 1,
          }}
          onFocus={e => { e.target.style.borderColor = 'var(--color-accent)'; e.target.style.boxShadow = '0 0 0 3px var(--color-accent-muted)'; e.target.style.background = 'var(--color-bg-secondary)'; }}
          onBlur={e => { e.target.style.borderColor = 'var(--color-border)'; e.target.style.boxShadow = 'none'; e.target.style.background = 'var(--color-bg-primary)'; }}
        />

        {/* Send */}
        <button
          onClick={handleSend}
          disabled={!canSend}
          style={{
            padding: 8, borderRadius: 10, flexShrink: 0, marginBottom: 1,
            border: 'none', cursor: canSend ? 'pointer' : 'not-allowed',
            transition: 'all 0.2s', display: 'flex',
            ...(canSend
              ? { background: 'var(--color-accent)', color: '#fff', boxShadow: '0 2px 8px rgba(224,92,135,0.25)' }
              : { background: 'var(--color-bg-tertiary)', color: 'var(--color-text-faint)' }),
          }}
          onMouseOver={e => { if (canSend) e.currentTarget.style.background = 'var(--color-accent-hover)'; }}
          onMouseOut={e => { if (canSend) e.currentTarget.style.background = 'var(--color-accent)'; }}
          title="发送 (Enter)"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </div>

      {/* Hint — minimal */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, paddingLeft: 4, paddingRight: 4 }}>
        <span style={{ fontSize: 10, color: 'var(--color-text-faint)' }}>
          Enter 发送 · Shift+Enter 换行
        </span>
        {disabled && (
          <span className="animate-pulse-slow" style={{ fontSize: 10, color: 'var(--color-accent)' }}>
            思考中...
          </span>
        )}
      </div>
    </div>
  );
}
