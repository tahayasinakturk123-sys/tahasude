import React, { useState } from 'react';
import {
  Archive,
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Clapperboard,
  Film,
  Heart,
  Home,
  Images,
  Lock,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Target,
  Wand2,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { triggerSparkleBurst } from '../lib/confetti';
import { AmbientBackdrop } from './AmbientBackdrop';
import type { RouteKey } from '../types';

interface NavItem {
  key: RouteKey;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: 'Ana Sayfa', shortLabel: 'Ana', icon: Home },
  { key: 'journal', label: 'Anı Defteri', shortLabel: 'Günlük', icon: BookOpen },
  { key: 'filmstrip', label: 'Aylık Film Rulosu', shortLabel: 'Rulo', icon: Clapperboard },
  { key: 'calendar', label: 'Anı Takvimi', shortLabel: 'Takvim', icon: CalendarDays },
  { key: 'goals', label: 'Hedeflerimiz', shortLabel: 'Hedef', icon: Target },
  { key: 'spontaneous', label: 'Birlikte Yapılacaklar', shortLabel: 'Spontane', icon: Sparkles },
  { key: 'gallery', label: 'Fotoğraf Galerisi', shortLabel: 'Galeri', icon: Images },
  { key: 'movie', label: 'Yıl Sonu Filmi', shortLabel: 'Film', icon: Film },
  { key: 'stats', label: 'İstatistikler', shortLabel: 'İstatistik', icon: BarChart3 },
  { key: 'archive', label: 'Geçmiş Yıllar', shortLabel: 'Arşiv', icon: Archive },
  { key: 'extras', label: 'Sürpriz Köşe', shortLabel: 'Özel', icon: Wand2 },
  { key: 'settings', label: 'Ayarlar', shortLabel: 'Ayarlar', icon: Settings },
];

const MOBILE_PRIMARY: RouteKey[] = ['home', 'journal', 'filmstrip', 'calendar'];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    members,
    years,
    activeYear,
    route,
    theme,
    yearTransitionLabel,
    pinEnabled,
    navigate,
    selectYear,
    toggleTheme,
    refreshSession,
    lockNow,
  } = useUniverse();

  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="relative flex min-h-screen">
      {/* Subtle animated pastel aurora & drifting stardust */}
      <AmbientBackdrop />

      {/* Desktop Left Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[272px] shrink-0 flex-col border-r border-white/60 bg-white/80 p-4 backdrop-blur-md dark:border-white/10 dark:bg-night-900/85 lg:flex">
        <button
          type="button"
          onClick={(e) => {
            triggerSparkleBurst(e.clientX, e.clientY);
            navigate('home');
          }}
          className="group mb-6 flex items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-white/60 active:scale-[0.98] dark:hover:bg-white/5"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-300 via-blush-400 to-lavender-400 text-white shadow-md shadow-blush-300/40 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3 animate-shimmer-ring">
            <Heart className="h-5 w-5 fill-white animate-heartbeat" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-[17px] font-bold leading-tight text-stone-900 dark:text-white">
              Bizim Küçük Evrenimiz
            </div>
            <div className="mt-1 truncate text-[11px] font-medium text-stone-500 dark:text-stone-400">
              {members.map((m) => m.display_name).join(' & ') || 'Zaman Kapsülü'}
            </div>
          </div>
        </button>

        {/* Active Year Picker */}
        {activeYear && (
          <div className="relative mb-4">
            <button
              type="button"
              onClick={() => setYearMenuOpen((o) => !o)}
              className="flex w-full items-center justify-between rounded-2xl border border-blush-200/80 bg-gradient-to-r from-blush-50/90 to-lavender-50/90 px-3.5 py-2.5 text-sm font-semibold text-stone-800 transition hover:brightness-95 dark:border-white/10 dark:from-night-800 dark:to-night-700 dark:text-stone-100"
            >
              <span>
                {activeYear.year_number}{' '}
                <span className="font-normal text-stone-500 dark:text-stone-400">
                  {activeYear.is_archived ? '• Arşiv' : '• Aktif'}
                </span>
              </span>
              <ChevronDown className="h-4 w-4 text-stone-500" />
            </button>
            {yearMenuOpen && (
              <div className="glass-card absolute left-0 right-0 top-12 z-30 p-1.5 shadow-xl">
                {years.map((y) => (
                  <button
                    key={y.id}
                    type="button"
                    onClick={() => {
                      selectYear(y.id, true);
                      setYearMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                      y.id === activeYear.id
                        ? 'bg-blush-100 font-semibold text-blush-500 dark:bg-white/10 dark:text-blush-300'
                        : 'text-stone-700 hover:bg-stone-100/70 dark:text-stone-200 dark:hover:bg-white/5'
                    }`}
                  >
                    <span className="truncate">
                      {y.year_number} — {y.title}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setYearMenuOpen(false);
                    navigate('archive');
                  }}
                  className="mt-1 w-full rounded-xl border-t border-stone-200/60 px-3 py-2 text-center text-xs font-semibold text-lavender-500 hover:bg-lavender-50 dark:border-white/10 dark:text-lavender-300 dark:hover:bg-white/5"
                >
                  Yılları Yönet &amp; Yeni Yıl Başlat
                </button>
              </div>
            )}
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.key)}
                className={`group flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 active:scale-[0.98] ${
                  active
                    ? 'bg-gradient-to-r from-blush-200/80 to-lavender-200/75 text-stone-900 shadow-sm dark:from-blush-500/25 dark:to-lavender-500/25 dark:text-white'
                    : 'text-stone-600 hover:translate-x-0.5 hover:bg-white/60 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-white/5 dark:hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${active ? 'text-blush-500 dark:text-blush-300' : ''}`} />
                <span className="flex-1 text-left">{item.label}</span>
                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-blush-400 animate-pulse dark:bg-blush-300" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom controls: Signed-in badge + Dark mode + Lock */}
        <div className="mt-4 space-y-2 border-t border-stone-200/60 pt-3 dark:border-white/10">
          {user && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/65 px-3 py-2 dark:bg-night-800/70">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                  style={{ backgroundColor: user.avatar_color || '#B09AE9' }}
                >
                  {user.display_name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-medium text-stone-400">Giriş yapan</div>
                  <div className="truncate text-xs font-semibold text-stone-800 dark:text-stone-100">
                    {user.display_name}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await dataService.signOut();
                  await refreshSession();
                }}
                className="rounded-xl p-1.5 text-stone-400 transition hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                title="Çıkış Yap"
                aria-label="Çıkış Yap"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex flex-1 items-center justify-between rounded-2xl bg-white/60 px-3.5 py-2.5 text-xs font-semibold text-stone-700 transition hover:bg-white dark:bg-night-800/70 dark:text-stone-200 dark:hover:bg-night-700"
            >
              <span className="flex items-center gap-2">
                {theme === 'light' ? <Moon className="h-4 w-4 text-lavender-500" /> : <Sun className="h-4 w-4 text-amber-300" />}
                {theme === 'light' ? 'Gece Modu' : 'Gündüz Modu'}
              </span>
            </button>
            {pinEnabled && (
              <button
                type="button"
                onClick={lockNow}
                className="flex items-center justify-center rounded-2xl bg-white/60 px-3 py-2.5 text-stone-700 transition hover:bg-blush-100 dark:bg-night-800/70 dark:text-stone-200 dark:hover:bg-night-700"
                title="Uygulamayı kilitle"
                aria-label="Uygulamayı kilitle"
              >
                <Lock className="h-4 w-4 text-blush-500 dark:text-blush-300" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar (iOS native-feel frosted header with safe-area notch support) */}
        <header className="sticky top-0 z-30 flex select-none items-center justify-between border-b border-stone-200/40 bg-cream-50/90 px-4 pb-2.5 pt-[max(0.65rem,env(safe-area-inset-top))] backdrop-blur-md dark:border-white/10 dark:bg-night-950/90 lg:hidden">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex min-w-0 items-center gap-2.5 active:scale-95 transition-transform"
          >
            <img
              src="./apple-touch-icon.png"
              alt="Taha & Asude"
              className="h-8 w-8 shrink-0 rounded-[24%] shadow-sm ring-1 ring-white/70 dark:ring-white/10"
            />
            <span className="truncate font-display text-lg font-bold text-stone-900 dark:text-white">
              {route === 'home'
                ? 'Bizim Küçük Evrenimiz'
                : NAV_ITEMS.find((n) => n.key === route)?.label || 'Evrenimiz'}
            </span>
          </button>

          <div className="flex items-center gap-2">
            {activeYear && (
              <button
                type="button"
                onClick={() => navigate('archive')}
                className="rounded-full bg-blush-100/90 px-3 py-1 text-xs font-semibold text-blush-500 dark:bg-white/10 dark:text-blush-200"
              >
                {activeYear.year_number}
              </button>
            )}
            {pinEnabled && (
              <button
                type="button"
                onClick={lockNow}
                className="rounded-xl bg-white/70 p-2 text-blush-500 dark:bg-white/10 dark:text-blush-300"
                aria-label="Kilitle"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl bg-white/70 p-2 text-stone-700 dark:bg-white/10 dark:text-stone-200"
              aria-label="Tema değiştir"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-amber-300" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl bg-white/70 p-2 text-stone-700 dark:bg-white/10 dark:text-stone-200"
              aria-label="Menüyü aç"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 pb-[calc(6.25rem+env(safe-area-inset-bottom))] pt-3.5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          <div key={route} className="animate-route-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation (iOS Liquid Glass floating dock with sliding GPU pill) */}
      {(() => {
        const activeTabIndex = MOBILE_PRIMARY.includes(route) ? MOBILE_PRIMARY.indexOf(route) : 4;
        return (
          <div className="pointer-events-none fixed bottom-[max(0.55rem,env(safe-area-inset-bottom))] left-3 right-3 z-30 mx-auto max-w-md lg:hidden">
            <nav
              aria-label="Ana navigasyon"
              className="liquid-dock pointer-events-auto relative grid select-none grid-cols-5 items-center rounded-[28px] p-1.5"
            >
              {/* Smoothly gliding GPU active indicator pill */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1.5 left-1.5 top-1.5 w-[calc((100%-0.75rem)/5)] rounded-[22px] bg-gradient-to-br from-blush-200/85 via-white/90 to-lavender-200/85 shadow-sm ring-1 ring-white/90 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:from-blush-500/30 dark:via-white/10 dark:to-lavender-500/30 dark:ring-white/15"
                style={{ transform: `translate3d(${activeTabIndex * 100}%, 0, 0)` }}
              />

              {MOBILE_PRIMARY.map((key) => {
                const item = NAV_ITEMS.find((n) => n.key === key)!;
                const Icon = item.icon;
                const active = route === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => navigate(key)}
                    className={`relative z-10 flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-[22px] text-[10.5px] font-semibold transition-transform duration-150 active:scale-90 ${
                      active
                        ? 'text-blush-600 dark:text-blush-200'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    <Icon
                      className={`h-[19px] w-[19px] transition-transform duration-200 ${
                        active ? 'scale-105' : ''
                      }`}
                    />
                    <span>{item.shortLabel}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className={`relative z-10 flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-[22px] text-[10.5px] font-semibold transition-transform duration-150 active:scale-90 ${
                  !MOBILE_PRIMARY.includes(route)
                    ? 'text-blush-600 dark:text-blush-200'
                    : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                <Menu
                  className={`h-[19px] w-[19px] transition-transform duration-200 ${
                    !MOBILE_PRIMARY.includes(route) ? 'scale-105' : ''
                  }`}
                />
                <span>Diğer</span>
              </button>
            </nav>
          </div>
        );
      })()}

      {/* Mobile Drawer Sheet (iOS sheet with drag handle pill) */}
      {mobileMenuOpen && (
        <div
          className="animate-fade-in fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="glass-card animate-sheet-up absolute bottom-0 left-0 right-0 max-h-[82vh] overflow-y-auto rounded-b-none rounded-t-3xl px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-300/80 dark:bg-white/20" aria-hidden="true" />
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
                Evrenimiz
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl bg-stone-100 p-2 dark:bg-white/10"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Anılarımız &amp; Keşfet
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {NAV_ITEMS.filter((i) => i.key !== 'settings').map((item) => {
                    const Icon = item.icon;
                    const active = route === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          navigate(item.key);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-left text-xs font-semibold ${
                          active
                            ? 'bg-gradient-to-r from-blush-200 to-lavender-200 text-stone-900 dark:from-blush-500/30 dark:to-lavender-500/30 dark:text-white'
                            : 'bg-white/70 text-stone-700 dark:bg-white/5 dark:text-stone-200'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0 text-blush-500 dark:text-blush-300" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-stone-200/60 pt-3 dark:border-white/10">
                <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Ayarlar &amp; Hesap
                </p>
                <button
                  type="button"
                  onClick={() => {
                    navigate('settings');
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-3 text-left text-xs font-semibold ${
                    route === 'settings'
                      ? 'bg-gradient-to-r from-blush-200 to-lavender-200 text-stone-900 dark:from-blush-500/30 dark:to-lavender-500/30 dark:text-white'
                      : 'bg-white/70 text-stone-700 dark:bg-white/5 dark:text-stone-200'
                  }`}
                >
                  <Settings className="h-4 w-4 shrink-0 text-lavender-500 dark:text-lavender-300" />
                  <span>Ayarlar, PIN Kilidi &amp; PWA Kurulumu</span>
                </button>
              </div>
            </div>

            {user && (
              <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl bg-stone-100/80 p-3 dark:bg-white/5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                    style={{ backgroundColor: user.avatar_color || '#B09AE9' }}
                  >
                    {user.display_name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium text-stone-500 dark:text-stone-400">
                      Giriş yapan hesap
                    </div>
                    <div className="truncate text-xs font-semibold text-stone-800 dark:text-stone-100">
                      {user.display_name}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await dataService.signOut();
                    await refreshSession();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-rose-500 shadow-sm dark:bg-night-800 dark:text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Çıkış
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cinematic Year Transition Overlay */}
      {yearTransitionLabel && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-gradient-to-br from-blush-100/95 via-cream-100/95 to-lavender-200/95 backdrop-blur-xl dark:from-night-950/95 dark:via-night-900/95 dark:to-purple-950/95">
          <div className="animate-year-portal px-6 text-center">
            <Heart className="mx-auto mb-4 h-10 w-10 fill-blush-400 text-blush-400" />
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lavender-500 dark:text-lavender-300">
              Zaman Kapsülü Açılıyor
            </p>
            <h2 className="mt-3 font-display text-4xl font-semibold text-stone-900 dark:text-white sm:text-6xl">
              {yearTransitionLabel}
            </h2>
          </div>
        </div>
      )}
    </div>
  );
};
