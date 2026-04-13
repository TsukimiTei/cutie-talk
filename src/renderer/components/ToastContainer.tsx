import React from 'react';
import { useAppStore } from '../stores/app-store';

export default function ToastContainer() {
  const { toasts, removeToast } = useAppStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-[60px] right-5 z-50 flex flex-col gap-2 max-w-[340px]">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast-enter flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border backdrop-blur-lg ${
            toast.type === 'error'
              ? 'bg-red-950/80 border-red-900/40 text-red-200'
              : toast.type === 'success'
              ? 'bg-green-950/80 border-green-900/40 text-green-200'
              : 'bg-[var(--color-bg-elevated)]/90 border-[var(--color-border-strong)] text-[var(--color-text-primary)]'
          }`}
        >
          {toast.type === 'error' && (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="shrink-0 opacity-80">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
            </svg>
          )}
          {toast.type === 'success' && (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="shrink-0 opacity-80">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
            </svg>
          )}
          <span className="text-[13px] flex-1 leading-snug">{toast.message}</span>
          <button
            onClick={() => removeToast(toast.id)}
            className="shrink-0 p-0.5 rounded-md text-current opacity-40 hover:opacity-80 transition-opacity"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
