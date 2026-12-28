import React, { useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';

export const ConfirmDialog: React.FC = () => {
  const { confirmState, closeConfirm } = useUniverse();
  const [busy, setBusy] = useState(false);

  if (!confirmState) return null;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await confirmState.onConfirm();
    } finally {
      setBusy(false);
      closeConfirm();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-sm dark:bg-black/60"
      onClick={closeConfirm}
    >
      <div
        className="glass-card animate-fade-up w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              confirmState.danger
                ? 'bg-rose-100 text-rose-500 dark:bg-rose-500/20 dark:text-rose-300'
                : 'bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-300'
            }`}
          >
            {confirmState.danger ? <AlertTriangle className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
          </div>
          <div>
            <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
              {confirmState.title}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              {confirmState.message}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button type="button" className="btn-secondary" onClick={closeConfirm} disabled={busy}>
            {confirmState.cancelLabel || 'Vazgeç'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className={
              confirmState.danger
                ? 'inline-flex items-center justify-center rounded-2xl bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-600 active:scale-[0.97] disabled:opacity-60'
                : 'btn-primary'
            }
          >
            {busy ? 'İşleniyor...' : confirmState.confirmLabel || 'Onayla'}
          </button>
        </div>
      </div>
    </div>
  );
};
