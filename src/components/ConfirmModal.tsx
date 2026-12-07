import { useEffect } from 'react';
import { AlertTriangle, Loader2, ShieldAlert, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#07120D]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-[#0B3B24]/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isDanger ? 'bg-[#FEE2E2] text-[#9B2C2C]' : 'bg-[#EAF3ED] text-[#062A18]'
                }`}
              >
                {isDanger ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <ShieldAlert className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3
                  id="confirm-modal-title"
                  className="font-serif text-lg font-bold text-[#062A18] leading-snug"
                >
                  {title}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#4A5D52] mt-1 leading-relaxed">
                  {description}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={onCancel}
              aria-label="Close confirmation dialog"
              className="p-1.5 rounded-lg text-[#4A5D52] hover:bg-[#F3F5F2] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#0B3B24]/10">
            <button
              type="button"
              disabled={loading}
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-[#0B3B24]/20 bg-white hover:bg-[#F6F4EE] text-xs font-semibold text-[#062A18] cursor-pointer whitespace-nowrap"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onConfirm}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                isDanger
                  ? 'bg-[#C8462E] hover:bg-[#AD3722]'
                  : 'bg-[#062A18] hover:bg-[#0B5A34]'
              }`}
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
