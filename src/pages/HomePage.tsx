import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  BarChart3,
  BookHeart,
  BookOpen,
  CalendarDays,
  Clapperboard,
  Clock,
  Film,
  Heart,
  Images,
  Lock,
  Music,
  RefreshCw,
  Sparkles,
  Target,
  MessageCircleHeart,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  computeTimeTogether,
  formatTurkishDate,
  formatTurkishDateTime,
  getTodayIso,
  getTotalDaysInYear,
  getYearFromIso,
  pad2,
  trPossessive,
} from '../lib/dateUtils';
import { triggerFloatingHearts, triggerSparkleBurst } from '../lib/confetti';
import { MOODS, ROMANTIC_SAVE_MESSAGES } from '../lib/constants';
import { AnniversaryBanner } from '../components/AnniversaryBanner';
import { LoveNudgeCard } from '../components/LoveNudgeCard';
import type { DailyMemory, MemoryPhoto } from '../types';

function handleCardMouseMove(e: React.MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

export const HomePage: React.FC = () => {
  const { couple, members, activeYear, dataVersion, navigate, showToast } = useUniverse();

  const [stats, setStats] = useState({
    memories: 0,
    goalsDone: 0,
    goalsTotal: 0,
    photos: 0,
    years: 1,
    spontaneousPending: 0,
    activities: 0,
  });
  const [flashback, setFlashback] = useState<{
    memory: DailyMemory;
    photo?: MemoryPhoto;
    yearsAgoLabel: string | null;
  } | null>(null);
  const [allMemories, setAllMemories] = useState<DailyMemory[]>([]);
  const [allPhotos, setAllPhotos] = useState<MemoryPhoto[]>([]);
  const [, setNowTick] = useState(0);
  const [loveNoteIdx, setLoveNoteIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const startIso = couple?.relationship_start_date || '2026-01-20T23:22';
  const timeTogether = computeTimeTogether(startIso);

  const todayIso = getTodayIso();
  const targetJournalDate = useMemo(() => {
    if (!activeYear) return todayIso;
    if (getYearFromIso(todayIso) === activeYear.year_number) return todayIso;
    return `${activeYear.year_number}-01-01`;
  }, [activeYear, todayIso]);

  const pickFlashback = useCallback((memories: DailyMemory[], photos: MemoryPhoto[], excludeId?: string) => {
    if (!memories.length) {
      setFlashback(null);
      return;
    }
    const todayMmDd = todayIso.slice(5);
    const todayYear = getYearFromIso(todayIso);

    // Prefer "On this day" from an earlier year when first loading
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
  }, [todayIso]);

  useEffect(() => {
    if (!couple || !activeYear) return;
    let cancelled = false;

    (async () => {
      const [memoriesAll, yearMemories, goals, photos, years, spontaneous, activities] = await Promise.all([
        dataService.listMemoriesForCouple(couple.id),
        dataService.listMemoriesForYear(couple.id, activeYear.id),
        dataService.listGoals(couple.id, activeYear.id),
        dataService.listPhotos(couple.id),
        dataService.listYears(couple.id),
        dataService.listSpontaneous(couple.id),
        dataService.listActivities(couple.id, activeYear.id),
      ]);
      if (cancelled) return;

      const sharedWithContent = memoriesAll.filter(
        (m) =>
          m.visibility === 'shared' &&
          (m.what_we_did || m.best_moment || m.how_it_went || m.special_note || m.message_to_partner),
      );
      setAllMemories(sharedWithContent);
      setAllPhotos(photos);

      const distinctYearDays = new Set(yearMemories.filter((m) => m.visibility === 'shared').map((m) => m.memory_date));
      setStats({
        memories: distinctYearDays.size,
        goalsDone: goals.filter((g) => g.status === 'completed').length,
        goalsTotal: goals.length,
        photos: photos.length,
        years: years.length,
        spontaneousPending: spontaneous.filter((s) => !s.is_done).length,
        activities: activities.length,
      });

      pickFlashback(sharedWithContent, photos);
    })();

    return () => {
      cancelled = true;
    };
  }, [couple, activeYear, dataVersion, pickFlashback]);

  const totalDays = activeYear ? getTotalDaysInYear(activeYear.year_number) : 365;
  const partnerNames = members.map((m) => m.display_name).filter(Boolean);
  const flashbackMood = flashback?.memory.mood ? MOODS.find((m) => m.id === flashback.memory.mood) : null;

  const featureCards = [
    {
      key: 'journal' as const,
      title: 'Bugünün Anısı',
      desc: 'Günün notlarını, duygularını ve küçük detaylarını sakla.',
      stat: `${stats.memories} / ${totalDays} gün kaydedildi`,
      icon: BookOpen,
      accent: 'from-blush-200/80 to-blush-100/50 dark:from-blush-500/20 dark:to-blush-400/10',
      iconColor: 'text-blush-500 dark:text-blush-300',
      onClick: () => navigate('journal', { date: targetJournalDate }),
    },
    {
      key: 'goals' as const,
      title: `${activeYear?.year_number || 2027} Hedeflerimiz`,
      desc: 'Birlikte hayalini kurduğumuz büyük ve küçük hedefler.',
      stat: stats.goalsTotal ? `${stats.goalsDone} / ${stats.goalsTotal} tamamlandı` : 'İlk hedefi ekleyin',
      icon: Target,
      accent: 'from-lavender-200/80 to-lavender-100/50 dark:from-lavender-500/20 dark:to-lavender-400/10',
      iconColor: 'text-lavender-500 dark:text-lavender-300',
      onClick: () => navigate('goals'),
    },
    {
      key: 'calendar' as const,
      title: 'Anı Takvimimiz',
      desc: `${totalDays} günlük pastel zaman haritamızda dolaş.`,
      stat: `${stats.activities} aktivite kaydedildi`,
      icon: CalendarDays,
      accent: 'from-amber-100/80 to-orange-50/50 dark:from-amber-500/20 dark:to-orange-500/10',
      iconColor: 'text-amber-600 dark:text-amber-300',
      onClick: () => navigate('calendar'),
    },
    {
      key: 'gallery' as const,
      title: 'Fotoğraf Galerimiz',
      desc: 'Yıllar boyunca biriktirdiğimiz tüm kareler ve favorilerimiz.',
      stat: `${stats.photos} fotoğraf birikti`,
      icon: Images,
      accent: 'from-rose-100/80 to-pink-50/50 dark:from-rose-500/20 dark:to-pink-500/10',
      iconColor: 'text-rose-500 dark:text-rose-300',
      onClick: () => navigate('gallery'),
    },
    {
      key: 'archive' as const,
      title: 'Geçmiş Yıllarımız',
      desc: 'Hiçbir anıyı kaybetmeden yıllar arası yolculuk yap.',
      stat: `${stats.years} yıllık zaman kapsülü`,
      icon: Archive,
      accent: 'from-indigo-100/80 to-lavender-100/50 dark:from-indigo-500/20 dark:to-lavender-500/10',
      iconColor: 'text-indigo-500 dark:text-indigo-300',
      onClick: () => navigate('archive'),
    },
    {
      key: 'spontaneous' as const,
      title: 'Birlikte Yapılacaklar',
      desc: 'Spontane buluşmalar için rastgele aktivite önerileri.',
      stat: stats.spontaneousPending ? `${stats.spontaneousPending} öneri bekliyor` : 'Yeni fikir ekleyin',
      icon: Sparkles,
      accent: 'from-emerald-100/80 to-teal-50/50 dark:from-emerald-500/20 dark:to-teal-500/10',
      iconColor: 'text-emerald-600 dark:text-emerald-300',
      onClick: () => navigate('spontaneous'),
    },
  ];

  return (
    <div className="space-y-4 animate-fade-up sm:space-y-6">
      {/* Top Partner & Time Together Bar */}
      <div className="glass-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-300 to-lavender-400 text-white shadow-md shadow-blush-300/30 animate-shimmer-ring">
            <Heart className="h-5 w-5 fill-white animate-heartbeat" />
          </div>
          <div>
          <div className="flex flex-wrap items-center gap-1.5 font-display text-xl font-bold text-stone-900 dark:text-white sm:text-2xl">
            <span>{partnerNames[0] || 'Taha'}</span>
            <button
              type="button"
              onClick={(e) => {
                triggerFloatingHearts(e.clientX, e.clientY);
                triggerSparkleBurst(e.clientX, e.clientY);
                showToast(`${partnerNames[0] || 'Taha'} ♥ ${partnerNames[1] || 'Asude'} — Kalbiniz uçtu!`, 'romantic');
              }}
              className="inline-flex cursor-pointer items-center justify-center rounded-full px-1 text-blush-400 transition hover:scale-125 active:scale-95"
              title="Kalp gönder!"
              aria-label="Kalp gönder"
            >
              ♥
            </button>
            <span>{partnerNames[1] || 'Asude'}</span>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400">{formatTurkishDate(todayIso)}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate('settings')}
        className="group flex items-center gap-3 rounded-2xl bg-gradient-to-r from-blush-50/90 to-lavender-50/90 px-4 py-2.5 text-left transition hover:brightness-95 dark:from-white/5 dark:to-white/10"
        title="Başlangıç tarihini değiştirmek için tıklayın"
      >
        <Clock className="h-4 w-4 shrink-0 text-lavender-500 dark:text-lavender-300" />
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
            {formatTurkishDateTime(startIso)}&rsquo;den beri
          </div>
          <div className="text-sm font-semibold tabular-nums text-stone-800 dark:text-stone-100">
            {timeTogether.isFuture
              ? `${timeTogether.days} gün `
              : `${timeTogether.years > 0 ? `${timeTogether.years} yıl ` : ''}${timeTogether.months > 0 ? `${timeTogether.months} ay ` : ''}${timeTogether.days} gün `}
            <span className="font-mono text-xs font-semibold text-blush-500 dark:text-blush-300">
              {pad2(timeTogether.hours)}:{pad2(timeTogether.minutes)}:{pad2(timeTogether.seconds)}
            </span>
          </div>
          <div className="text-[10px] text-stone-400 dark:text-stone-500">
            Toplam {timeTogether.totalDays} gün birlikte ♥
          </div>
        </div>
      </button>
      </div>

      {/* Automatic 20th Monthly / Yearly Anniversary Celebration */}
      <AnniversaryBanner />

      {/* Two-Phone Live Touch Card */}
      <LoveNudgeCard />

      {/* Hero Welcome Banner */}
      <section className="glass-card relative overflow-hidden p-5 sm:p-10">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-blush-200/45 opacity-60 blur-3xl animate-float-slow dark:bg-blush-500/15 sm:h-56 sm:w-56 sm:opacity-100" />
        <div className="pointer-events-none absolute -bottom-16 left-12 h-48 w-48 rounded-full bg-lavender-200/45 opacity-60 blur-3xl animate-float-slower dark:bg-lavender-500/15 sm:h-56 sm:w-56 sm:opacity-100" />

        <div className="relative z-10 max-w-2xl">
          <button
            type="button"
            onClick={(e) => {
              triggerSparkleBurst(e.clientX, e.clientY);
              const msg = ROMANTIC_SAVE_MESSAGES[loveNoteIdx % ROMANTIC_SAVE_MESSAGES.length];
              setLoveNoteIdx((i) => i + 1);
              showToast(msg, 'romantic');
            }}
            className="mb-2.5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-lavender-500 shadow-sm transition hover:scale-105 hover:bg-white active:scale-95 dark:bg-white/10 dark:text-lavender-200 sm:text-xs"
            title="Minik sürpriz mesaj için dokun"
          >
            <Sparkles className="h-3.5 w-3.5 animate-twinkle" />
            {couple?.name || 'Bizim Küçük Evrenimiz'} • {activeYear?.year_number || 2027}
          </button>

          <h1 className="font-display text-3xl font-semibold leading-[1.15] tracking-tight text-stone-900 dark:text-white sm:text-5xl lg:text-6xl">
            Birlikte geçirdiğimiz her gün, biriktirdiğimiz{' '}
            <span className="text-gradient-romantic">başka bir hikâye.</span>
          </h1>

          <p className="mt-2.5 hidden text-sm leading-relaxed text-stone-600 dark:text-stone-300 sm:mt-4 sm:block sm:text-base">
            {formatTurkishDate(todayIso)} — {activeYear ? `${activeYear.year_number} · ${activeYear.title}` : 'Zaman kapsülümüz'}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-7 sm:gap-3">
            <button
              type="button"
              onClick={() => navigate('journal', { date: targetJournalDate })}
              className="btn-primary flex-1 px-4 py-3 text-sm sm:flex-none sm:px-6"
            >
              <BookOpen className="h-4 w-4" />
              <span>Anı Yaz</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('filmstrip')}
              className="btn-secondary flex-1 px-4 py-3 text-sm sm:flex-none sm:px-5"
            >
              <Clapperboard className="h-4 w-4 text-blush-500 dark:text-blush-300" />
              <span>Film Rulosu</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('stats')}
              className="btn-ghost hidden px-4 py-3 text-sm sm:inline-flex"
            >
              <BarChart3 className="h-4 w-4 text-blush-500 dark:text-blush-300" />
              <span>İstatistiklerimiz</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('movie')}
              className="btn-ghost hidden px-4 py-3 text-sm sm:inline-flex"
            >
              <Film className="h-4 w-4 text-lavender-500 dark:text-lavender-300" />
              <span>Yıl Sonu Filmi</span>
            </button>
          </div>
        </div>
      </section>

      {/* 6 Main Universe Cards (Calm 2-col iOS widget grid on mobile) */}
      <section>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
          {featureCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <button
                key={card.key}
                type="button"
                onClick={card.onClick}
                onMouseMove={handleCardMouseMove}
                style={{ animationDelay: `${i * 55}ms` }}
                className="glass-card-hover card-spotlight group animate-card-enter flex flex-col items-start p-4 text-left sm:p-5"
              >
                <div className={`relative z-10 mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br sm:mb-4 sm:h-12 sm:w-12 ${card.accent} transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3`}>
                  <Icon className={`h-5 w-5 ${card.iconColor}`} />
                </div>
                <h2 className="relative z-10 font-display text-lg font-bold leading-snug text-stone-900 dark:text-white sm:text-2xl sm:font-semibold">
                  {card.title}
                </h2>
                <p className="relative z-10 mt-1.5 hidden flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-300 sm:block">
                  {card.desc}
                </p>
                <div className="relative z-10 mt-2.5 flex w-full items-center justify-between text-[11px] font-medium text-stone-500 dark:text-stone-400 sm:mt-4 sm:border-t sm:border-stone-200/50 sm:pt-3 sm:text-xs sm:font-semibold sm:dark:border-white/10">
                  <span className="truncate">{card.stat}</span>
                  <ArrowRight className="hidden h-4 w-4 shrink-0 text-blush-400 transition-transform duration-200 group-hover:translate-x-1.5 sm:block" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Flashback: Geçmişten Bir Anı */}
      <section className="glass-card overflow-hidden p-5 sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300">
              {flashback?.yearsAgoLabel || 'Geçmişten Bir Anı'}
            </p>
            <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-white">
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
          <div key={flashback.memory.id} className="animate-tab-enter grid grid-cols-1 gap-6 md:grid-cols-[240px_1fr]">
            {flashback.photo?.resolved_url ? (
              <div className="overflow-hidden rounded-2xl bg-stone-100 dark:bg-night-900">
                <img
                  src={flashback.photo.resolved_url}
                  alt={flashback.photo.caption || 'Geçmiş anı'}
                  className="h-52 w-full object-cover transition-transform duration-500 hover:scale-105 md:h-full"
                />
              </div>
            ) : (
              <div className="flex h-44 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-blush-100/80 to-lavender-100/80 p-4 text-center dark:from-white/5 dark:to-white/10 md:h-full">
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

                <p className="mt-3 font-display text-2xl italic leading-relaxed text-stone-800 dark:text-stone-100">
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
                    O günün şarkısı: <strong className="font-medium text-stone-700 dark:text-stone-200">{flashback.memory.song_of_day}</strong>
                  </p>
                )}
              </div>

              <div className="mt-5">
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
      <section className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:gap-3 sm:overflow-visible">
        {[
          { label: 'Günün Sorusu', tab: 'questions', icon: MessageCircleHeart, color: 'text-blush-500' },
          { label: 'Cevap Arşivimiz', tab: 'answers', icon: BookHeart, color: 'text-rose-500' },
          { label: 'Geri Sayım', tab: 'countdowns', icon: Clock, color: 'text-amber-500' },
          { label: 'Şarkılarımız', tab: 'songs', icon: Music, color: 'text-lavender-500' },
          { label: 'Geleceğe Mektup', tab: 'letters', icon: Lock, color: 'text-indigo-500' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                sessionStorage.setItem('olu_extras_tab', item.tab);
                navigate('extras');
              }}
              className="glass-card-hover flex shrink-0 items-center gap-2.5 whitespace-nowrap px-4 py-3 text-left sm:p-4"
            >
              <Icon className={`h-4 w-4 shrink-0 sm:h-5 sm:w-5 ${item.color}`} />
              <span className="text-xs font-semibold text-stone-700 dark:text-stone-200 sm:text-sm">
                {item.label}
              </span>
            </button>
          );
        })}
      </section>
    </div>
  );
};
