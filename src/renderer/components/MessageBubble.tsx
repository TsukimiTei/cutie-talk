import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';
import { useAppStore } from '../stores/app-store';
import type { Message } from '../types';

interface Props {
  message: Message;
  agentName: string;
  agentColor: string;
  agentAvatarImage?: string;
  onRetry?: () => void;
}

export default function MessageBubble({ message, agentName, agentColor, agentAvatarImage, onRetry }: Props) {
  const { setShowImagePreview } = useAppStore();
  const isUser = message.role === 'user';
  const isError = message.status === 'error';
  const isPending = message.status === 'pending';

  const time = new Date(message.createdAt).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="animate-fade-in flex" style={{ marginBottom: 32, gap: 14 }}>
      {/* Avatar */}
      <div style={{ flexShrink: 0, marginTop: 22 }}>
        {isUser ? (
          <div style={{
            width: 38, height: 38, borderRadius: 12,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontSize: 12, fontWeight: 700,
            background: 'linear-gradient(135deg, var(--color-accent), #c44a9a)',
            boxShadow: 'var(--shadow-sm)',
          }}>
            Me
          </div>
        ) : (
          <div style={{
            width: 38, height: 38, borderRadius: 12,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontSize: 12, fontWeight: 700, overflow: 'hidden',
            background: agentAvatarImage ? 'transparent' : `linear-gradient(135deg, ${agentColor}, ${adjustColor(agentColor, -30)})`,
            boxShadow: 'var(--shadow-sm)',
          }}>
            {agentAvatarImage
              ? <img src={agentAvatarImage} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : agentName.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ maxWidth: '78%', minWidth: 0 }}>
        {/* Sender + time — distinct colors */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{
            fontSize: 12, fontWeight: 600,
            color: isUser ? 'var(--color-accent)' : agentColor,
          }}>
            {isUser ? 'Me' : agentName}
          </span>
          <span style={{ fontSize: 10, color: 'var(--color-text-faint)', fontVariantNumeric: 'tabular-nums' }}>{time}</span>
        </div>

        {/* Body */}
        <div>
          {isPending && !message.content ? (
            <div className="flex items-center gap-2.5 py-1">
              <ThinkingDots />
            </div>
          ) : (
            <div className="message-content">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight, rehypeRaw]}
                components={{
                  code({ className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || '');
                    const isInline = !match && !className;
                    if (isInline) {
                      return <code className={className} {...props}>{children}</code>;
                    }
                    return (
                      <div className="relative group">
                        {match && (
                          <div className="flex items-center justify-between px-4 py-2 text-[11px] text-[var(--color-text-muted)] bg-[var(--code-header-bg)] border-b border-[var(--color-border)]">
                            <span className="font-medium uppercase tracking-wider">{match[1]}</span>
                            <CopyButton text={String(children).replace(/\n$/, '')} />
                          </div>
                        )}
                        <code className={`${className} ${match ? '' : ''}`} {...props}>
                          {children}
                        </code>
                        {!match && (
                          <div className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <CopyButton text={String(children).replace(/\n$/, '')} />
                          </div>
                        )}
                      </div>
                    );
                  },
                  img({ src, alt }) {
                    return (
                      <img
                        src={src}
                        alt={alt || ''}
                        onClick={() => src && setShowImagePreview(src)}
                        loading="lazy"
                      />
                    );
                  },
                  a({ href, children }) {
                    return (
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          if (href) window.api.shell.openExternal(href);
                        }}
                      >
                        {children}
                      </a>
                    );
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}

          {/* Error */}
          {isError && (
            <button
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 text-[12px] text-[var(--color-error)] bg-[var(--color-error-muted)] hover:bg-red-500/15 rounded-lg transition-colors"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
              </svg>
              发送失败，点击重试
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="px-2 py-0.5 text-[11px] text-[var(--color-text-faint)] hover:text-[var(--color-text-secondary)] bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-hover)] rounded-md transition-all duration-150 border border-[var(--color-border)]"
    >
      {copied ? '已复制' : '复制'}
    </button>
  );
}

function ThinkingDots() {
  return (
    <span className="flex items-center gap-[5px] px-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-[6px] h-[6px] bg-[var(--color-accent)] rounded-full"
          style={{ animation: `dotPulse 1.4s ease-in-out ${i * 0.2}s infinite` }}
        />
      ))}
    </span>
  );
}

function adjustColor(hex: string, amount: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amount));
  const b = Math.min(255, Math.max(0, (num & 0x0000FF) + amount));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
}
