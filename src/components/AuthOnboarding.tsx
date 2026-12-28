import React, { useState } from 'react';
import { ArrowRight, Cloud, HardDrive, Heart, Lock } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { triggerFloatingHearts } from '../lib/confetti';
import { AmbientBackdrop } from './AmbientBackdrop';

export const AuthOnboarding: React.FC = () => {
  const { mode, applySession, showToast } = useUniverse();

  const [nameInput, setNameInput] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const normalized = nameInput.trim().toLocaleLowerCase('tr-TR');
    if (normalized !== 'taha' && normalized !== 'asude') {
      const msg = 'Yalnızca Taha veya Asude giriş yapabilir.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    if (!password) {
      setErrorMsg('Lütfen şifrenizi girin.');
      return;
    }

    setBusy(true);
    try {
      const session = await dataService.signIn(nameInput.trim(), password);
      await applySession(session);
      triggerFloatingHearts();
      showToast(`Hoş geldin ${session.user?.display_name || nameInput.trim()}!`, 'romantic');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'İsim veya şifre hatalı.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <AmbientBackdrop />

      <div className="glass-card animate-card-enter relative z-10 w-full max-w-md p-6 sm:p-9">
        <div className="mb-7 text-center">
          <button
            type="button"
            onClick={(e) => triggerFloatingHearts(e.clientX, e.clientY)}
            className="mx-auto mb-4 flex h-14 w-14 cursor-pointer items-center justify-center rounded-3xl bg-gradient-to-br from-blush-300 via-blush-400 to-lavender-400 text-white shadow-lg shadow-blush-300/40 transition-transform hover:scale-110 active:scale-95 animate-shimmer-ring sm:h-16 sm:w-16"
            title="Kalp gönder!"
            aria-label="Kalp gönder"
          >
            <Heart className="h-7 w-7 fill-white animate-heartbeat sm:h-8 sm:w-8" />
          </button>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-stone-900 dark:text-white sm:text-4xl">
            Bizim Küçük Evrenimiz
          </h1>
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-lavender-500 dark:text-lavender-300">
            <Lock className="h-3.5 w-3.5" />
            Ait Olduğun Yere Giriş Yap
          </p>

          <div className="mt-3 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/65 px-3 py-1 text-[11px] font-medium text-stone-600 dark:border-white/10 dark:bg-white/5 dark:text-stone-300">
              {mode === 'supabase' ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-lavender-500" />
                  Bulut Modu (Supabase Bağlı)
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5 text-blush-500" />
                  Yerel Mod
                </>
              )}
            </span>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
              İsim
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Taha veya Asude"
              className="glass-input"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
              Şifre
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Şifreniz"
              className="glass-input"
            />
          </div>

          {errorMsg && (
            <p className="animate-shake rounded-xl bg-rose-50 px-3.5 py-2.5 text-center text-xs font-semibold text-rose-600 dark:bg-rose-500/15 dark:text-rose-200">
              {errorMsg}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-primary mt-2 w-full py-3.5 text-sm">
            <span>{busy ? 'Giriş yapılıyor...' : 'Ait Olduğun Yere Giriş Yap'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
