'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastTone = 'info' | 'success' | 'error';

type ToastItem = {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
};

type ToastContextValue = {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used within ToastProvider');
  return value;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const value = useMemo(() => ({ pushToast }), [pushToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed right-4 bottom-4 z-[100] flex w-[min(100%-2rem,360px)] flex-col gap-2"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto rounded-[var(--radius-md)] border px-4 py-3 shadow-[var(--shadow-medium)]',
              toast.tone === 'error' &&
                'border-[var(--color-danger)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
              toast.tone === 'success' &&
                'border-[var(--color-success)] bg-[var(--color-surface)] text-[var(--color-ink)]',
              toast.tone === 'info' &&
                'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)]',
            )}
            role="status"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{toast.title}</p>
                {toast.description ? (
                  <p className="mt-1 text-xs opacity-90">{toast.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                className="cursor-pointer rounded p-1 opacity-70 hover:opacity-100"
                aria-label="Dismiss"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== toast.id))}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
