import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastTone = 'info' | 'success' | 'error';

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismiss = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-[76px] md:bottom-[24px] right-[16px] md:right-[24px] z-[70] flex flex-col gap-[8px] max-w-[380px] w-[calc(100%-32px)] pointer-events-none"
      >
        {toasts.map((t) => {
          const Icon =
            t.tone === 'success' ? CheckCircle2 : t.tone === 'error' ? AlertCircle : Info;
          const border =
            t.tone === 'success'
              ? 'border-l-[#1E6B52]'
              : t.tone === 'error'
              ? 'border-l-[#B42318]'
              : 'border-l-primary';
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto bg-surface border border-outline border-l-2 ${border} px-[14px] py-[12px] rounded-tag flex items-start justify-between gap-[12px]`}
            >
              <div className="flex items-start gap-[8px]">
                <Icon
                  className={`w-[16px] h-[16px] mt-[2px] shrink-0 ${
                    t.tone === 'success'
                      ? 'text-[#1E6B52]'
                      : t.tone === 'error'
                      ? 'text-[#B42318]'
                      : 'text-primary'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-[13px] text-on-surface">{t.message}</span>
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="text-on-surface-secondary hover:text-on-surface p-[2px] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="w-[14px] h-[14px]" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
