import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  showToast: (type: ToastType, message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      let added = false;
      setToasts((prev) => {
        if (prev.some((t) => t.type === type && t.message === message)) {
          return prev;
        }
        added = true;
        return [...prev.slice(-2), { id, type, message }];
      });
      if (added) {
        window.setTimeout(() => {
          removeToast(id);
        }, 4200);
      }
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-20 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const palette =
              toast.type === 'success'
                ? 'bg-[#062A18] text-white border-emerald-400/40'
                : toast.type === 'error'
                ? 'bg-[#7F1D1D] text-white border-rose-400/40'
                : 'bg-[#FAF9F4] text-[#062A18] border-[#0B3B24]/25';

            const Icon =
              toast.type === 'success'
                ? CheckCircle2
                : toast.type === 'error'
                ? AlertCircle
                : Info;

            const iconColor =
              toast.type === 'success'
                ? 'text-emerald-300'
                : toast.type === 'error'
                ? 'text-rose-200'
                : 'text-[#C8462E]';

            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-[0_14px_34px_rgba(6,42,24,0.22)] flex items-start gap-3 ${palette}`}
              >
                <Icon className={`w-4.5 h-4.5 shrink-0 mt-0.5 ${iconColor}`} />
                <p className="text-xs sm:text-[13px] font-medium leading-snug flex-1">
                  {toast.message}
                </p>
                <button
                  type="button"
                  onClick={() => removeToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="opacity-75 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
