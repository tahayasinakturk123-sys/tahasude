import React, { useCallback, useEffect, useState } from 'react';
import { Delete, Heart, Lock } from 'lucide-react';
import { verifyPinCode } from '../lib/pinLock';
import { useUniverse } from '../context/UniverseContext';

export const PinLockScreen: React.FC = () => {
  const { members, unlockPin } = useUniverse();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);

  const attemptUnlock = useCallback(
    async (candidate: string) => {
      const ok = await verifyPinCode(candidate);
      if (ok) {
        setError('');
        unlockPin();
      } else {
        setError('Yanlış PIN. Lütfen tekrar deneyin.');
        setShake(true);
        window.setTimeout(() => {
          setShake(false);
          setPin('');
        }, 480);
      }
    },
    [unlockPin],
  );

  const pressDigit = useCallback(
    (d: string) => {
      if (pin.length >= 4) return;
      const next = pin + d;
      setPin(next);
      setError('');
      if (next.length === 4) {
        void attemptUnlock(next);
      }
    },
    [pin, attemptUnlock],
  );

  const pressBack = useCallback(() => {
    setPin((p) => p.slice(0, -1));
    setError('');
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) pressDigit(e.key);
      else if (e.key === 'Backspace') pressBack();
      else if (e.key === 'Escape') setPin('');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pressDigit, pressBack]);

  const names = members.map((m) => m.display_name).filter(Boolean);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-cream-100/95 p-4 backdrop-blur-md dark:bg-night-950/95">
      <div
        className="pointer-events-none absolute -left-24 top-10 h-80 w-80"
        style={{ background: 'radial-gradient(circle, rgba(242, 191, 209, 0.35) 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-24 bottom-10 h-80 w-80"
        style={{ background: 'radial-gradient(circle, rgba(207, 192, 245, 0.35) 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      <div
        className={`glass-card relative z-10 w-full max-w-sm p-7 text-center transition-transform ${
          shake ? 'animate-[pageTurnNext_0.2s_ease-in-out_2]' : 'animate-fade-up'
        }`}
      >
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-blush-300 via-blush-400 to-lavender-400 text-white shadow-lg shadow-blush-300/40">
          <Heart className="h-7 w-7 fill-white animate-heartbeat" />
        </div>

        <h1 className="font-display text-3xl font-bold text-stone-900 dark:text-white">
          Bizim Küçük Evrenimiz
        </h1>
        <p className="mt-1 text-xs font-medium text-stone-500 dark:text-stone-400">
          {names.length >= 2 ? `${names[0]} ♥ ${names[1]}` : 'Taha ♥ Asude'}
        </p>

        <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-xs font-semibold text-lavender-500 dark:bg-white/10 dark:text-lavender-200">
          <Lock className="h-3.5 w-3.5" />
          4 Haneli Gizlilik PIN&rsquo;i
        </div>

        {/* 4 PIN Dots */}
        <div className="my-6 flex items-center justify-center gap-4">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-4 w-4 rounded-full border-2 transition-all duration-150 ${
                i < pin.length
                  ? 'scale-110 border-blush-400 bg-gradient-to-br from-blush-400 to-lavender-400 shadow-sm'
                  : 'border-stone-300 bg-transparent dark:border-white/25'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="mb-4 text-xs font-semibold text-rose-500 dark:text-rose-300">{error}</p>
        )}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => pressDigit(digit)}
              className="flex h-14 items-center justify-center rounded-2xl bg-white/80 font-display text-2xl font-bold text-stone-800 shadow-sm transition hover:bg-blush-50 active:scale-95 dark:bg-night-800/80 dark:text-white dark:hover:bg-night-700"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError('');
            }}
            className="flex h-14 items-center justify-center rounded-2xl bg-white/50 text-xs font-semibold text-stone-500 transition hover:bg-white active:scale-95 dark:bg-white/5 dark:text-stone-300"
          >
            Temizle
          </button>
          <button
            type="button"
            onClick={() => pressDigit('0')}
            className="flex h-14 items-center justify-center rounded-2xl bg-white/80 font-display text-2xl font-bold text-stone-800 shadow-sm transition hover:bg-blush-50 active:scale-95 dark:bg-night-800/80 dark:text-white dark:hover:bg-night-700"
          >
            0
          </button>
          <button
            type="button"
            onClick={pressBack}
            aria-label="Sil"
            className="flex h-14 items-center justify-center rounded-2xl bg-white/50 text-stone-600 transition hover:bg-white active:scale-95 dark:bg-white/5 dark:text-stone-300"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
