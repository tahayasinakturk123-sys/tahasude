import React from 'react';
import { CheckCircle2, Heart, Info, X, AlertCircle } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useUniverse();
  if (!toasts.length) return null;

  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[110] flex w-full max-w-md -translate-x-1/2 flex-col gap-2 px-4 lg:bottom-6 lg:left-auto lg:right-6 lg:translate-x-0">
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === 'error'
            ? 'border-rose-200 bg-rose-50/95 text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/90 dark:text-rose-100'
            : toast.tone === 'romantic'
              ? 'border-blush-200 bg-gradient-to-r from-blush-50/95 to-lavender-50/95 text-stone-800 dark:border-blush-400/30 dark:from-night-800/95 dark:to-night-700/95 dark:text-blush-100'
              : toast.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50/95 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/90 dark:text-emerald-100'
                : 'border-white/70 bg-white/90 text-stone-700 dark:border-white/10 dark:bg-night-800/95 dark:text-stone-100';

        const Icon =
          toast.tone === 'error'
            ? AlertCircle
            : toast.tone === 'romantic'
              ? Heart
              : toast.tone === 'success'
                ? CheckCircle2
                : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-toast-pop flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-soft backdrop-blur-xl ${toneClasses}`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 text-blush-500 dark:text-blush-300 ${
                toast.tone === 'romantic' ? 'fill-blush-400 animate-heartbeat' : ''
              }`}
            />
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-lg p-0.5 opacity-60 transition hover:opacity-100"
              aria-label="Bildirimi kapat"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
