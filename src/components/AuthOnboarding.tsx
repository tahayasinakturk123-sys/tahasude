import React, { useEffect, useState } from 'react';
import { Heart, Sparkles, Cloud, HardDrive, ArrowRight } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';

export const AuthOnboarding: React.FC = () => {
  const { mode, user, applySession, showToast } = useUniverse();

  // Supabase auth step
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  // Couple setup step
  const [setupMode, setSetupMode] = useState<'create' | 'join'>('create');
  const [universeName, setUniverseName] = useState('Bizim Küçük Evrenimiz');
  const [partner1Name, setPartner1Name] = useState(user?.display_name || 'Taha');
  const [partner2Name, setPartner2Name] = useState('Asude');
  const [startDate, setStartDate] = useState('2026-01-20T23:22');
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('invite');
    if (code) {
      setInviteCode(code.toUpperCase());
      setSetupMode('join');
    }
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const session =
        authTab === 'signup'
          ? await dataService.signUp(email.trim(), password, displayName.trim())
          : await dataService.signIn(email.trim(), password);
      await applySession(session);
      showToast(authTab === 'signup' ? 'Hesabınız oluşturuldu!' : 'Hoş geldiniz!', 'romantic');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Giriş yapılamadı.';
      if (msg.startsWith('CONFIRM_EMAIL:')) {
        showToast(msg.replace('CONFIRM_EMAIL:', '').trim(), 'romantic');
        setAuthTab('signin');
      } else {
        showToast(msg, 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'supabase' && setupMode === 'join') {
        const session = await dataService.joinCoupleByCode(
          inviteCode.trim().toUpperCase(),
          partner1Name.trim() || user?.display_name || 'Sevgilim',
        );
        await applySession(session);
        showToast('Ortak evreninize katıldınız!', 'romantic');
      } else {
        const session = await dataService.createCouple({
          name: universeName.trim() || 'Bizim Küçük Evrenimiz',
          relationship_start_date: startDate,
          partner1Name: partner1Name.trim() || 'Taha',
          partner2Name: partner2Name.trim() || 'Asude',
        });
        await applySession(session);
        showToast('Küçük evreniniz hazır! 2027 ilk gününden başlayabilirsiniz.', 'romantic');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Kurulum tamamlanamadı.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const needsSupabaseLogin = mode === 'supabase' && !user;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      {/* Ambient floating pastel orbs */}
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-blush-200/60 blur-3xl animate-float-slow dark:bg-blush-500/15" />
      <div className="pointer-events-none absolute -right-24 bottom-12 h-80 w-80 rounded-full bg-lavender-200/70 blur-3xl animate-float-slower dark:bg-lavender-500/15" />

      <div className="glass-card animate-fade-up relative z-10 w-full max-w-xl p-6 sm:p-10">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-blush-300 via-blush-400 to-lavender-400 text-white shadow-lg shadow-blush-300/40">
            <Heart className="h-8 w-8 fill-white animate-heartbeat" />
          </div>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-stone-900 dark:text-white sm:text-5xl">
            Bizim Küçük Evrenimiz
          </h1>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
            Birlikte biriktirdiğimiz hayatın dijital zaman kapsülü
          </p>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-3 py-1 text-xs font-medium text-stone-600 dark:border-white/10 dark:bg-white/5 dark:text-stone-300">
            {mode === 'supabase' ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-lavender-500" />
                Bulut Modu (Supabase Bağlı)
              </>
            ) : (
              <>
                <HardDrive className="h-3.5 w-3.5 text-blush-500" />
                Yerel Mod — Verileriniz tarayıcınızda güvenle saklanır
              </>
            )}
          </div>
        </div>

        {needsSupabaseLogin ? (
          <form onSubmit={handleAuth} className="space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100/80 p-1 dark:bg-night-900/80">
              <button
                type="button"
                onClick={() => setAuthTab('signup')}
                className={`rounded-xl py-2 text-sm font-medium transition ${
                  authTab === 'signup'
                    ? 'bg-white text-stone-900 shadow-sm dark:bg-night-700 dark:text-white'
                    : 'text-stone-500 hover:text-stone-700 dark:text-stone-400'
                }`}
              >
                Kayıt Ol
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('signin')}
                className={`rounded-xl py-2 text-sm font-medium transition ${
                  authTab === 'signin'
                    ? 'bg-white text-stone-900 shadow-sm dark:bg-night-700 dark:text-white'
                    : 'text-stone-500 hover:text-stone-700 dark:text-stone-400'
                }`}
              >
                Giriş Yap
              </button>
            </div>

            {authTab === 'signup' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
                  İsminiz
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Örn. Deniz"
                  className="glass-input"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
                E-posta
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@mail.com"
                className="glass-input"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
                Şifre
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="En az 6 karakter"
                className="glass-input"
              />
            </div>

            <button type="submit" disabled={busy} className="btn-primary w-full py-3">
              <Sparkles className="h-4 w-4" />
              {busy ? 'Lütfen bekleyin...' : authTab === 'signup' ? 'Hesap Oluştur' : 'Giriş Yap'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSetup} className="space-y-4">
            {mode === 'supabase' && (
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100/80 p-1 dark:bg-night-900/80">
                <button
                  type="button"
                  onClick={() => setSetupMode('create')}
                  className={`rounded-xl py-2 text-sm font-medium transition ${
                    setupMode === 'create'
                      ? 'bg-white text-stone-900 shadow-sm dark:bg-night-700 dark:text-white'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  Yeni Alan Oluştur
                </button>
                <button
                  type="button"
                  onClick={() => setSetupMode('join')}
                  className={`rounded-xl py-2 text-sm font-medium transition ${
                    setupMode === 'join'
                      ? 'bg-white text-stone-900 shadow-sm dark:bg-night-700 dark:text-white'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  Davet Koduyla Katıl
                </button>
              </div>
            )}

            {mode === 'supabase' && setupMode === 'join' ? (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
                    Davet Kodu
                  </label>
                  <input
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="Örn. A7F92KD3"
                    className="glass-input text-center text-lg font-semibold tracking-widest uppercase"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
                    Görünen İsminiz
                  </label>
                  <input
                    type="text"
                    required
                    value={partner1Name}
                    onChange={(e) => setPartner1Name(e.target.value)}
                    placeholder="Örn. Mert"
                    className="glass-input"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
                      1. Kişi İsmi
                    </label>
                    <input
                      type="text"
                      required
                      value={partner1Name}
                      onChange={(e) => setPartner1Name(e.target.value)}
                      placeholder="Örn. Ece"
                      className="glass-input"
                    />
                  </div>
                  {mode === 'local' && (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
                        2. Kişi İsmi
                      </label>
                      <input
                        type="text"
                        required
                        value={partner2Name}
                        onChange={(e) => setPartner2Name(e.target.value)}
                        placeholder="Örn. Kerem"
                        className="glass-input"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
                    Ortak Alanınızın Başlığı
                  </label>
                  <input
                    type="text"
                    value={universeName}
                    onChange={(e) => setUniverseName(e.target.value)}
                    placeholder="Our Little Universe"
                    className="glass-input"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
                    Birlikte Başlangıç Tarih &amp; Saatiniz
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="glass-input"
                  />
                  <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
                    Bu tarih ana sayfadaki &ldquo;Birlikte Geçirilen Süre&rdquo; sayacı için kullanılır ve ayarlardan dilediğiniz zaman değiştirilebilir.
                  </p>
                </div>
              </>
            )}

            <button type="submit" disabled={busy} className="btn-primary mt-2 w-full py-3.5 text-base">
              <span>{busy ? 'Hazırlanıyor...' : 'Evrenimizi Başlat'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {mode === 'local' && (
              <p className="pt-2 text-center text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                İki cihazdan aynı anda senkronize kullanmak isterseniz <code>.env</code> dosyasına Supabase bilgilerinizi ekleyebilirsiniz. Yerel modda da tüm özellikler ve fotoğraf albümü eksiksiz çalışır.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
