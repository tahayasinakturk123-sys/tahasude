import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  Clapperboard,
  Clock,
  Film,
  Gamepad2,
  Heart,
  Images,
  Lock,
  MapPin,
  MessageCircleHeart,
  Music,
  RefreshCw,
  Scale,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  formatTurkishDate,
  formatTurkishDateTime,
  getTodayIso,
  getTotalDaysInYear,
  getYearFromIso,
  trPossessive,
} from '../lib/dateUtils';
import { triggerFloatingHearts, triggerSparkleBurst } from '../lib/confetti';
import { MOODS, ROMANTIC_SAVE_MESSAGES } from '../lib/constants';
import {
  ATMOSPHERE_MODE_OPTIONS,
  TURKEY_CITIES,
  useAtmosphere,
} from '../lib/atmosphere';
import { AnniversaryBanner } from '../components/AnniversaryBanner';
import { CouplePetCard } from '../components/CouplePetCard';
import { LoveNudgeCard } from '../components/LoveNudgeCard';
import { PushPromptBanner } from '../components/PushPromptBanner';
import { TimeTogetherCounter } from '../components/TimeTogetherCounter';
import type { DailyMemory, MemoryPhoto } from '../types';

function handleCardMouseMove(e: React.MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

export const HomePage: React.FC = () => {
  const { couple, members, activeYear, dataVersion, navigate, showToast } = useUniverse();
  const {
    weather,
    effectiveWeather,
    effectivePhase,
    greeting,
    mode: atmoMode,
    city,
    setMode: setAtmoMode,
    selectCity,
    useGeolocation,
    geoBusy,
  } = useAtmosphere();

  const statsCacheKey = couple && activeYear ? `olu_home_stats_${couple.id}_${activeYear.id}` : null;
  const [stats, setStats] = useState(() => {
    const empty = {
      memories: 0,
      goalsDone: 0,
      goalsTotal: 0,
      photos: 0,
      years: 1,
      spontaneousPending: 0,
      activities: 0,
    };
    if (!couple || !activeYear) return empty;
    try {
      const raw = localStorage.getItem(`olu_home_stats_${couple.id}_${activeYear.id}`);
      if (raw) return { ...empty, ...(JSON.parse(raw) as typeof empty) };
    } catch {
      // ignore
    }
    return empty;
  });
  const [flashback, setFlashback] = useState<{
    memory: DailyMemory;
    photo?: MemoryPhoto;
    yearsAgoLabel: string | null;
  } | null>(null);
  const [allMemories, setAllMemories] = useState<DailyMemory[]>([]);
  const [allPhotos, setAllPhotos] = useState<MemoryPhoto[]>([]);
  const [loveNoteIdx, setLoveNoteIdx] = useState(0);
  const [atmoOpen, setAtmoOpen] = useState(false);

  const startIso = couple?.relationship_start_date || '2026-01-20T23:22';

  const todayIso = getTodayIso();
  const targetJournalDate = useMemo(() => {
    if (!activeYear) return todayIso;
    if (getYearFromIso(todayIso) === activeYear.year_number) return todayIso;
    return `${activeYear.year_number}-01-01`;
  }, [activeYear, todayIso]);

  const pickFlashback = useCallback(
    (memories: DailyMemory[], photos: MemoryPhoto[], excludeId?: string) => {
      if (!memories.length) {
        setFlashback(null);
        return;
      }
      const todayMmDd = todayIso.slice(5);
      const todayYear = getYearFromIso(todayIso);

      if (!excludeId) {
        const sameDayEarlier = memories.find(
          (m) => m.memory_date.slice(5) === todayMmDd && getYearFromIso(m.memory_date) < todayYear,
        );
        if (sameDayEarlier) {
          const diffYears = todayYear - getYearFromIso(sameDayEarlier.memory_date);
          const photo = photos.find((p) => p.memory_date === sameDayEarlier.memory_date);
          setFlashback({
            memory: sameDayEarlier,
            photo,
            yearsAgoLabel: `Tam ${diffYears} yıl önce bugün`,
          });
          return;
        }
      }

      const pool = memories.length > 1 ? memories.filter((m) => m.id !== excludeId) : memories;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      const photo = photos.find((p) => p.memory_date === chosen.memory_date);
      setFlashback({ memory: chosen, photo, yearsAgoLabel: null });
    },
    [todayIso],
  );

  useEffect(() => {
    if (!couple || !activeYear) return;
    let cancelled = false;

    (async () => {
      const [memoriesAll, goals, photos, years, spontaneous, activities] = await Promise.all([
        dataService.listMemoriesForCouple(couple.id),
        dataService.listGoals(couple.id, activeYear.id),
        dataService.listPhotos(couple.id),
        dataService.listYears(couple.id),
        dataService.listSpontaneous(couple.id),
        dataService.listActivities(couple.id, activeYear.id),
      ]);
      if (cancelled) return;

      const yearMemories = memoriesAll.filter((m) => m.year_id === activeYear.id);
      const sharedWithContent = memoriesAll.filter(
        (m) =>
          m.visibility === 'shared' &&
          (m.what_we_did || m.best_moment || m.how_it_went || m.special_note || m.message_to_partner),
      );
      setAllMemories(sharedWithContent);
      setAllPhotos(photos);

      const distinctYearDays = new Set(
        yearMemories.filter((m) => m.visibility === 'shared').map((m) => m.memory_date),
      );
      const nextStats = {
        memories: distinctYearDays.size,
        goalsDone: goals.filter((g) => g.status === 'completed').length,
        goalsTotal: goals.length,
        photos: photos.length,
        years: years.length,
        spontaneousPending: spontaneous.filter((s) => !s.is_done).length,
        activities: activities.length,
      };
      setStats(nextStats);
      if (statsCacheKey) {
        try {
          localStorage.setItem(statsCacheKey, JSON.stringify(nextStats));
        } catch {
          // ignore
        }
      }

      pickFlashback(sharedWithContent, photos);
    })();

    return () => {
      cancelled = true;
    };
  }, [couple, activeYear, dataVersion, pickFlashback]);

  const totalDays = activeYear ? getTotalDaysInYear(activeYear.year_number) : 365;
  const partnerNames = members.map((m) => m.display_name).filter(Boolean);
  const flashbackMood = flashback?.memory.mood ? MOODS.find((m) => m.id === flashback.memory.mood) : null;

  const weatherPillText =
    atmoMode !== 'auto'
      ? ATMOSPHERE_MODE_OPTIONS.find((o) => o.id === atmoMode)?.label || 'Özel'
      : weather
        ? `${weather.tempC}°C`
        : city.name;

  const weatherPillEmoji =
    atmoMode !== 'auto'
      ? ATMOSPHERE_MODE_OPTIONS.find((o) => o.id === atmoMode)?.emoji || '✨'
      : weather?.emoji || greeting.emoji;

  const heroSheenStyle =
    effectiveWeather === 'rain' || effectiveWeather === 'storm'
      ? 'radial-gradient(ellipse at 90% 0%, rgba(165, 200, 236, 0.28) 0%, transparent 60%)'
      : effectiveWeather === 'snow'
        ? 'radial-gradient(ellipse at 90% 0%, rgba(214, 224, 252, 0.34) 0%, transparent 60%)'
        : effectivePhase === 'sunset'
          ? 'radial-gradient(ellipse at 90% 0%, rgba(251, 182, 168, 0.32) 0%, transparent 60%)'
          : effectivePhase === 'morning'
            ? 'radial-gradient(ellipse at 90% 0%, rgba(254, 226, 172, 0.32) 0%, transparent 60%)'
            : effectivePhase === 'night'
              ? 'radial-gradient(ellipse at 90% 0%, rgba(167, 139, 250, 0.24) 0%, transparent 60%)'
              : 'radial-gradient(ellipse at 90% 0%, rgba(242, 191, 209, 0.28) 0%, transparent 62%)';

  const widgetCards = [
    {
      key: 'journal' as const,
      title: 'Bugünün Anısı',
      metric: `${stats.memories}`,
      sub: `/ ${totalDays} gün yazıldı`,
      icon: BookOpen,
      accent: 'from-blush-200/85 to-blush-100/55 dark:from-blush-500/25 dark:to-blush-400/10',
      iconColor: 'text-blush-500 dark:text-blush-300',
      onClick: () => navigate('journal', { date: targetJournalDate }),
    },
    {
      key: 'goals' as const,
      title: `${activeYear?.year_number || 2027} Hedefleri`,
      metric: stats.goalsTotal ? `${stats.goalsDone}/${stats.goalsTotal}` : '0',
      sub: stats.goalsTotal ? 'hedef tamamlandı' : 'İlk hedefi ekle',
      icon: Target,
      accent: 'from-lavender-200/85 to-lavender-100/55 dark:from-lavender-500/25 dark:to-lavender-400/10',
      iconColor: 'text-lavender-500 dark:text-lavender-300',
      onClick: () => navigate('goals'),
    },
    {
      key: 'calendar' as const,
      title: 'Anı Takvimimiz',
      metric: `${stats.activities}`,
      sub: 'aktivite kaydedildi',
      icon: CalendarDays,
      accent: 'from-amber-100/90 to-orange-50/60 dark:from-amber-500/25 dark:to-orange-500/10',
      iconColor: 'text-amber-600 dark:text-amber-300',
      onClick: () => navigate('calendar'),
    },
    {
      key: 'gallery' as const,
      title: 'Fotoğraf Galerisi',
      metric: `${stats.photos}`,
      sub: 'kare birikti',
      icon: Images,
      accent: 'from-rose-100/90 to-pink-50/60 dark:from-rose-500/25 dark:to-pink-500/10',
      iconColor: 'text-rose-500 dark:text-rose-300',
      onClick: () => navigate('gallery'),
    },
    {
      key: 'archive' as const,
      title: 'Geçmiş Yıllar',
      metric: `${stats.years}`,
      sub: 'yıllık zaman kapsülü',
      icon: Archive,
      accent: 'from-indigo-100/90 to-lavender-100/60 dark:from-indigo-500/25 dark:to-lavender-500/10',
      iconColor: 'text-indigo-500 dark:text-indigo-300',
      onClick: () => navigate('archive'),
    },
    {
      key: 'spontaneous' as const,
      title: 'Yapılacaklar',
      metric: `${stats.spontaneousPending}`,
      sub: stats.spontaneousPending ? 'fikir bekliyor' : 'Yeni fikir ekle',
      icon: Sparkles,
      accent: 'from-emerald-100/90 to-teal-50/60 dark:from-emerald-500/25 dark:to-teal-500/10',
      iconColor: 'text-emerald-600 dark:text-emerald-300',
      onClick: () => navigate('spontaneous'),
    },
  ];

  return (
    <div className="space-y-3.5 animate-fade-up sm:space-y-5">
      {/* Unified Apple Atmosphere Hero Card */}
      <section className="glass-card relative overflow-hidden p-4 sm:p-7">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: heroSheenStyle }}
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-3.5 sm:space-y-5">
          {/* Row 1: Partners + Live Greeting + Weather Pill */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-300 to-lavender-400 text-white shadow-md shadow-blush-300/30 animate-shimmer-ring">
                <Heart className="h-5 w-5 fill-white animate-heartbeat" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1 font-display text-xl font-bold leading-tight text-stone-900 dark:text-white sm:text-2xl">
                  <span>{partnerNames[0] || 'Taha'}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      triggerFloatingHearts(e.clientX, e.clientY);
                      triggerSparkleBurst(e.clientX, e.clientY);
                      showToast(
                        `${partnerNames[0] || 'Taha'} ♥ ${partnerNames[1] || 'Asude'} — Kalbiniz uçtu!`,
                        'romantic',
                      );
                    }}
                    className="inline-flex cursor-pointer items-center justify-center rounded-full px-1 text-blush-400 transition hover:scale-125 active:scale-95"
                    title="Kalp gönder!"
                    aria-label="Kalp gönder"
                  >
                    ♥
                  </button>
                  <span>{partnerNames[1] || 'Asude'}</span>
                </div>
                <p className="truncate text-[11px] font-medium text-stone-500 dark:text-stone-400 sm:text-xs">
                  {greeting.emoji} {greeting.text} · {formatTurkishDate(todayIso, false)}
                </p>
              </div>
            </div>

            {/* Interactive Live Weather & Atmosphere Pill */}
            <button
              type="button"
              onClick={() => setAtmoOpen((v) => !v)}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-stone-700 shadow-sm ring-1 ring-white/90 transition hover:bg-white active:scale-95 dark:bg-white/10 dark:text-stone-100 dark:ring-white/15"
              title="Hava durumu ve atmosferi ayarla"
            >
              <span className="text-sm leading-none">{weatherPillEmoji}</span>
              <span>{weatherPillText}</span>
              <span className="hidden text-stone-400 sm:inline">· {city.name}</span>
            </button>
          </div>

          {/* Inline Atmosphere & City Picker Popover */}
          {atmoOpen && (
            <div className="animate-tab-enter space-y-3 rounded-3xl bg-white/85 p-3.5 ring-1 ring-blush-200/60 dark:bg-night-900/75 dark:ring-white/10">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-lavender-600 dark:text-lavender-300">
                    Canlı Atmosfer &amp; Hava
                  </p>
                  <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                    {weather
                      ? `${weather.emoji} ${city.name}: ${weather.tempC}°C · ${weather.label}`
                      : `${city.name} için canlı hava yükleniyor...`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAtmoOpen(false)}
                  className="rounded-full p-1 text-stone-400 transition hover:bg-stone-200/60 hover:text-stone-700 dark:hover:bg-white/10 dark:hover:text-stone-200"
                  aria-label="Kapat"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ATMOSPHERE_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAtmoMode(opt.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${
                      atmoMode === opt.id
                        ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                        : 'bg-white/85 text-stone-700 ring-1 ring-stone-200/70 dark:bg-white/5 dark:text-stone-200 dark:ring-white/10'
                    }`}
                  >
                    <span>{opt.emoji}</span>
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-stone-200/50 pt-2.5 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                    Şehir Seçimi
                  </span>
                  <button
                    type="button"
                    onClick={useGeolocation}
                    disabled={geoBusy}
                    className="inline-flex items-center gap-1 rounded-full bg-lavender-50 px-2.5 py-1 text-[10px] font-semibold text-lavender-600 transition hover:bg-lavender-100 active:scale-95 disabled:opacity-60 dark:bg-lavender-500/20 dark:text-lavender-200"
                  >
                    <MapPin className="h-3 w-3" />
                    {geoBusy ? 'Bulunuyor...' : 'Konumum'}
                  </button>
                </div>
                <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
                  {TURKEY_CITIES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => selectCity(preset)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                        city.id === preset.id
                          ? 'bg-stone-800 text-white dark:bg-white dark:text-stone-900'
                          : 'bg-stone-100/80 text-stone-600 hover:bg-stone-200/70 dark:bg-white/5 dark:text-stone-300 dark:hover:bg-white/10'
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Row 2: Apple Time-Together Widget Strip */}
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-blush-50/85 via-white/80 to-lavender-50/85 px-3.5 py-2.5 ring-1 ring-white/85 dark:from-white/5 dark:via-white/5 dark:to-white/10 dark:ring-white/10">
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="flex min-w-0 items-center gap-2.5 text-left transition active:scale-[0.99]"
              title="Başlangıç tarihini değiştirmek için tıklayın"
            >
              <Clock className="h-4 w-4 shrink-0 text-lavender-500 dark:text-lavender-300" />
              <div className="min-w-0">
                <div className="truncate text-[10px] font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  {formatTurkishDateTime(startIso)}&rsquo;den beri
                </div>
                <TimeTogetherCounter startIso={startIso} />
              </div>
            </button>

            <button
              type="button"
              onClick={(e) => {
                triggerSparkleBurst(e.clientX, e.clientY);
                const msg = ROMANTIC_SAVE_MESSAGES[loveNoteIdx % ROMANTIC_SAVE_MESSAGES.length];
                setLoveNoteIdx((i) => i + 1);
                showToast(msg, 'romantic');
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-lavender-500 shadow-sm transition hover:scale-105 active:scale-95 dark:bg-white/10 dark:text-lavender-200"
              title="Minik sürpriz mesaj için dokun"
            >
              <Sparkles className="h-3 w-3 animate-twinkle" />
              <span>{activeYear?.year_number || 2027}</span>
            </button>
          </div>

          {/* Row 3: Concise Poetic Motto + Primary Action Pills */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h1 className="font-display text-2xl font-semibold leading-[1.16] tracking-tight text-stone-900 dark:text-white sm:text-4xl lg:max-w-xl">
              Birlikte geçirdiğimiz her gün,{' '}
              <span className="text-gradient-romantic">başka bir hikâye.</span>
            </h1>

            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={() => navigate('journal', { date: targetJournalDate })}
                className="btn-primary flex-1 px-4 py-2.5 text-sm sm:flex-none sm:px-5"
              >
                <BookOpen className="h-4 w-4" />
                <span>Anı Yaz</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('filmstrip')}
                className="btn-secondary flex-1 px-4 py-2.5 text-sm sm:flex-none sm:px-4"
              >
                <Clapperboard className="h-4 w-4 text-blush-500 dark:text-blush-300" />
                <span>Film Rulosu</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('stats')}
                className="btn-ghost hidden px-3 py-2.5 text-sm sm:inline-flex"
              >
                <BarChart3 className="h-4 w-4 text-blush-500 dark:text-blush-300" />
                <span>İstatistik</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('movie')}
                className="btn-ghost hidden px-3 py-2.5 text-sm sm:inline-flex"
              >
                <Film className="h-4 w-4 text-lavender-500 dark:text-lavender-300" />
                <span>Yıl Filmi</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Automatic 20th Monthly / Yearly Anniversary Celebration */}
      <AnniversaryBanner />

      {/* 1-tap iPhone Push Onboarding Banner (hidden once enabled) */}
      <PushPromptBanner />

      {/* Two-Phone Live Touch Card */}
      <LoveNudgeCard />

      {/* Shared Cute Weather-Reactive Puppy Companion */}
      <CouplePetCard />

      {/* 6 Main Apple Widget Cards (Balanced, airy, scannable metrics) */}
      <section>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
          {widgetCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <button
                key={card.key}
                type="button"
                onClick={card.onClick}
                onMouseMove={handleCardMouseMove}
                style={{ animationDelay: `${i * 45}ms` }}
                className="apple-widget card-spotlight group animate-card-enter flex min-h-[120px] flex-col justify-between p-4 text-left hover:-translate-y-0.5 sm:min-h-[146px] sm:p-5"
              >
                <div className="relative z-10 flex w-full items-start justify-between gap-2">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br sm:h-11 sm:w-11 ${card.accent} transition-transform duration-300 group-hover:scale-105`}
                  >
                    <Icon className={`h-5 w-5 ${card.iconColor}`} />
                  </div>
                  <span className="font-display text-2xl font-bold leading-none tracking-tight text-stone-900 dark:text-white sm:text-3xl">
                    {card.metric}
                  </span>
                </div>

                <div className="relative z-10 mt-3 flex w-full items-end justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-[17px] font-bold leading-tight text-stone-900 dark:text-white sm:text-xl sm:font-semibold">
                      {card.title}
                    </h2>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-stone-500 dark:text-stone-400">
                      {card.sub}
                    </p>
                  </div>
                  <ArrowRight className="hidden h-4 w-4 shrink-0 text-blush-400 transition-transform duration-200 group-hover:translate-x-1 sm:block" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Flashback: Geçmişten Bir Anı (with soft Polaroid photo frame) */}
      <section className="glass-card overflow-hidden p-5 sm:p-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300">
              {flashback?.yearsAgoLabel || 'Geçmişten Bir Anı'}
            </p>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white sm:text-3xl">
              Tarihten Küçük Bir Hatırlatma
            </h2>
          </div>
          {allMemories.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                triggerSparkleBurst(e.clientX, e.clientY);
                pickFlashback(allMemories, allPhotos, flashback?.memory.id);
              }}
              className="btn-secondary group text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180" />
              Başka Anı Göster
            </button>
          )}
        </div>

        {flashback ? (
          <div key={flashback.memory.id} className="animate-tab-enter grid grid-cols-1 gap-5 md:grid-cols-[240px_1fr]">
            {flashback.photo?.resolved_url ? (
              <div className="rounded-2xl bg-white p-2 pb-5 shadow-md ring-1 ring-stone-200/70 dark:bg-night-900 dark:ring-white/10">
                <div className="overflow-hidden rounded-xl bg-stone-100 dark:bg-night-800">
                  <img
                    src={flashback.photo.resolved_url}
                    alt={flashback.photo.caption || 'Geçmiş anı'}
                    loading="lazy"
                    decoding="async"
                    className="h-48 w-full object-cover transition-transform duration-500 hover:scale-105 md:h-52"
                  />
                </div>
                <p className="mt-2 text-center font-display text-xs italic text-stone-500 dark:text-stone-400">
                  {formatTurkishDate(flashback.memory.memory_date, false)}
                </p>
              </div>
            ) : (
              <div className="flex h-40 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-blush-100/80 to-lavender-100/80 p-4 text-center dark:from-white/5 dark:to-white/10 md:h-full">
                <span className="text-4xl">{flashback.memory.emoji_of_day || flashbackMood?.emoji || '💌'}</span>
                <span className="mt-2 text-xs font-medium text-stone-600 dark:text-stone-300">
                  {formatTurkishDate(flashback.memory.memory_date, false)}
                </span>
              </div>
            )}

            <div className="flex flex-col justify-between">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
                    {formatTurkishDate(flashback.memory.memory_date)}
                  </span>
                  {flashback.memory.author_name && (
                    <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
                      {trPossessive(flashback.memory.author_name)} kaleminden
                    </span>
                  )}
                  {flashbackMood && (
                    <span className={`pill-badge ${flashbackMood.color}`}>
                      {flashbackMood.emoji} {flashbackMood.label}
                    </span>
                  )}
                </div>

                <p className="mt-2.5 font-display text-xl italic leading-relaxed text-stone-800 dark:text-stone-100 sm:text-2xl">
                  &ldquo;
                  {flashback.memory.best_moment ||
                    flashback.memory.what_we_did ||
                    flashback.memory.how_it_went ||
                    flashback.memory.special_note}
                  &rdquo;
                </p>

                {flashback.memory.song_of_day && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                    <Music className="h-3.5 w-3.5 text-lavender-500" />
                    O günün şarkısı:{' '}
                    <strong className="font-medium text-stone-700 dark:text-stone-200">
                      {flashback.memory.song_of_day}
                    </strong>
                  </p>
                )}
              </div>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => navigate('journal', { date: flashback.memory.memory_date })}
                  className="btn-ghost -ml-3 text-blush-500 dark:text-blush-300"
                >
                  Bu günün tamamını oku
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-blush-200/80 bg-blush-50/40 p-6 text-center dark:border-white/10 dark:bg-white/5">
            <p className="text-sm text-stone-600 dark:text-stone-300">
              Henüz kaydedilmiş bir anınız yok. İlk günlüğünüzü yazdığınızda bu alan her açılışta size geçmişten tatlı bir anıyı hatırlatacak.
            </p>
            <button
              type="button"
              onClick={() => navigate('journal', { date: targetJournalDate })}
              className="btn-primary mt-4 text-xs"
            >
              İlk Anımızı Kaydet
            </button>
          </div>
        )}
      </section>

      {/* Extra Features Quick Strip (single horizontal rail on mobile) */}
      <section className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:gap-3 sm:overflow-visible lg:grid-cols-7">
        {[
          { label: 'Oyunlar', onClick: () => { sessionStorage.setItem('olu_extras_tab', 'games'); navigate('extras'); }, icon: Gamepad2, color: 'text-amber-500' },
          { label: 'Günün Sorusu', onClick: () => { sessionStorage.setItem('olu_extras_tab', 'questions'); navigate('extras'); }, icon: MessageCircleHeart, color: 'text-blush-500' },
          { label: 'Çelişkili Sorular', onClick: () => { sessionStorage.setItem('olu_extras_tab', 'dilemmas'); navigate('extras'); }, icon: Scale, color: 'text-rose-500' },
          { label: 'Şarkılarımız', onClick: () => { sessionStorage.setItem('olu_extras_tab', 'songs'); navigate('extras'); }, icon: Music, color: 'text-lavender-500' },
          { label: 'Geleceğe Mektup', onClick: () => { sessionStorage.setItem('olu_extras_tab', 'letters'); navigate('extras'); }, icon: Lock, color: 'text-indigo-500' },
          { label: 'İstatistik', onClick: () => navigate('stats'), icon: BarChart3, color: 'text-emerald-500' },
          { label: 'Yıl Sonu Filmi', onClick: () => navigate('movie'), icon: Film, color: 'text-pink-500' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="apple-widget flex shrink-0 items-center gap-2 whitespace-nowrap px-3.5 py-2.5 text-left hover:-translate-y-0.5 sm:px-3.5 sm:py-3"
            >
              <Icon className={`h-4 w-4 shrink-0 ${item.color}`} />
              <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                {item.label}
              </span>
            </button>
          );
        })}
      </section>
    </div>
  );
};
