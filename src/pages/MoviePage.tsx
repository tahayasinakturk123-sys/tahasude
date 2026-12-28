import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Music,
  Pause,
  Play,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { AmbientSynth } from '../lib/ambientAudio';
import { getActivityRatingMeta } from '../lib/constants';
import { formatTurkishDate, getMonthIndexFromIso, MONTH_NAMES_TR } from '../lib/dateUtils';
import type { Activity, DailyMemory, MemoryPhoto, YearlyGoal } from '../types';

interface MovieSlide {
  id: string;
  monthIndex: number | null;
  kind: 'intro' | 'month_title' | 'photo' | 'quote' | 'activity' | 'top_days' | 'goals' | 'favorites' | 'closing';
  eyebrow: string;
  title: string;
  body?: string;
  meta?: string;
  imageUrl?: string;
  secondaryImages?: string[];
  items?: Array<{ label: string; detail?: string }>;
}

const SLIDE_DURATION_MS = 6500;

export const MoviePage: React.FC = () => {
  const { couple, years, activeYear, dataVersion, navigate } = useUniverse();

  const [selectedYearId, setSelectedYearId] = useState<string>(activeYear?.id || '');
  const [memories, setMemories] = useState<DailyMemory[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [photos, setPhotos] = useState<MemoryPhoto[]>([]);
  const [goals, setGoals] = useState<YearlyGoal[]>([]);
  const [loading, setLoading] = useState(true);

  const [slideIndex, setSlideIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  // Audio controls (ambient Web Audio synth or user-uploaded audio file)
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(null);
  const [customAudioName, setCustomAudioName] = useState<string>('');
  const synthRef = useRef<AmbientSynth | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!selectedYearId && activeYear?.id) setSelectedYearId(activeYear.id);
  }, [activeYear?.id, selectedYearId]);

  const targetYear = years.find((y) => y.id === selectedYearId) || activeYear;

  useEffect(() => {
    if (!couple || !targetYear) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const [m, a, p, g] = await Promise.all([
        dataService.listMemoriesForYear(couple.id, targetYear.id),
        dataService.listActivities(couple.id, targetYear.id),
        dataService.listPhotos(couple.id, targetYear.id),
        dataService.listGoals(couple.id, targetYear.id),
      ]);
      if (cancelled) return;
      setMemories(m.filter((item) => item.visibility === 'shared'));
      setActivities(a);
      setPhotos(p);
      setGoals(g);
      setSlideIndex(0);
      setPlaying(false);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [couple, targetYear?.id, dataVersion]);

  // Compile slides STRICTLY from real saved data (never fabricates empty days!)
  const slides = useMemo<MovieSlide[]>(() => {
    if (!targetYear) return [];
    const list: MovieSlide[] = [];

    const hasAnyData =
      memories.length > 0 ||
      activities.length > 0 ||
      photos.length > 0 ||
      goals.some((g) => g.status === 'completed');

    if (!hasAnyData) return [];

    list.push({
      id: 'intro',
      monthIndex: null,
      kind: 'intro',
      eyebrow: 'Yıl Sonu Filmi',
      title: `${targetYear.year_number} — ${targetYear.title}`,
      body: `${memories.length} kayıtlı anı • ${activities.length} aktivite • ${photos.length} fotoğraf`,
    });

    // Month-by-month chapters (ONLY months with real entries)
    for (let m = 0; m < 12; m += 1) {
      const mMemories = memories.filter((item) => getMonthIndexFromIso(item.memory_date) === m);
      const mActivities = activities.filter((item) => getMonthIndexFromIso(item.memory_date) === m);
      const mPhotos = photos.filter((item) => getMonthIndexFromIso(item.memory_date) === m);

      const meaningfulMemories = mMemories.filter(
        (mm) => mm.best_moment.trim() || mm.what_we_did.trim() || mm.message_to_partner.trim() || mm.unforgettable_detail.trim(),
      );

      if (!meaningfulMemories.length && !mActivities.length && !mPhotos.length) continue;

      list.push({
        id: `m-${m}-title`,
        monthIndex: m,
        kind: 'month_title',
        eyebrow: `${targetYear.year_number}`,
        title: MONTH_NAMES_TR[m],
        body: [
          meaningfulMemories.length ? `${meaningfulMemories.length} not` : '',
          mActivities.length ? `${mActivities.length} aktivite` : '',
          mPhotos.length ? `${mPhotos.length} kare` : '',
        ]
          .filter(Boolean)
          .join(' • '),
      });

      mPhotos.slice(0, 4).forEach((photo) => {
        list.push({
          id: `photo-${photo.id}`,
          monthIndex: m,
          kind: 'photo',
          eyebrow: `${MONTH_NAMES_TR[m]} ${targetYear.year_number}`,
          title: photo.caption || formatTurkishDate(photo.memory_date, false),
          meta: formatTurkishDate(photo.memory_date),
          imageUrl: photo.resolved_url,
        });
      });

      mActivities.slice(0, 3).forEach((act) => {
        list.push({
          id: `act-${act.id}`,
          monthIndex: m,
          kind: 'activity',
          eyebrow: `Birlikte Yaptık • ${MONTH_NAMES_TR[m]}`,
          title: act.title,
          body: act.review || act.description,
          meta: [
            act.location,
            act.rating
              ? (() => {
                  const meta = getActivityRatingMeta(act.rating);
                  return meta ? `${meta.emoji} ${meta.score}/10 · ${meta.label}` : `⭐ ${act.rating}/10`;
                })()
              : '',
            formatTurkishDate(act.activity_date, false),
          ]
            .filter(Boolean)
            .join(' • '),
        });
      });

      meaningfulMemories.slice(0, 3).forEach((mem) => {
        const quote = mem.best_moment || mem.message_to_partner || mem.unforgettable_detail || mem.what_we_did;
        list.push({
          id: `quote-${mem.id}`,
          monthIndex: m,
          kind: 'quote',
          eyebrow: formatTurkishDate(mem.memory_date),
          title: `"${quote.slice(0, 220)}${quote.length > 220 ? '…' : ''}"`,
          meta: [mem.song_of_day ? `🎵 ${mem.song_of_day}` : '', mem.word_of_day ? `✨ ${mem.word_of_day}` : '']
            .filter(Boolean)
            .join(' • '),
        });
      });
    }

    // Top-rated days
    const topRated = [...activities]
      .filter((a) => typeof a.rating === 'number')
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 5);
    if (topRated.length) {
      list.push({
        id: 'top-days',
        monthIndex: null,
        kind: 'top_days',
        eyebrow: 'Zirve Anlar',
        title: 'En Yüksek Puan Verdiğimiz Günler',
        items: topRated.map((a) => {
          const meta = getActivityRatingMeta(a.rating);
          return {
            label: `${meta ? `${meta.emoji} ${meta.score}/10 (${meta.label})` : `${a.rating}/10`} — ${a.title}`,
            detail: formatTurkishDate(a.activity_date, false),
          };
        }),
      });
    }

    // Completed goals
    const completedGoals = goals.filter((g) => g.status === 'completed');
    if (completedGoals.length) {
      list.push({
        id: 'completed-goals',
        monthIndex: null,
        kind: 'goals',
        eyebrow: 'Gerçekleşen Hayaller',
        title: `${targetYear.year_number} Yılında Tamamladığımız Hedefler`,
        items: completedGoals.map((g) => ({
          label: g.title,
          detail: g.completion_story || (g.completed_at ? formatTurkishDate(g.completed_at, false) : ''),
        })),
      });
    }

    // Favorite photos
    const favUrls = photos.filter((p) => p.is_favorite && p.resolved_url).slice(0, 6).map((p) => p.resolved_url!);
    if (favUrls.length) {
      list.push({
        id: 'favorites',
        monthIndex: null,
        kind: 'favorites',
        eyebrow: 'En Sevdiğimiz Kareler',
        title: 'Yılın Unutulmaz Fotoğrafları',
        secondaryImages: favUrls,
      });
    }

    // Closing slide
    list.push({
      id: 'closing',
      monthIndex: null,
      kind: 'closing',
      eyebrow: `${targetYear.year_number} Kapanış`,
      title: targetYear.closing_message || 'Birlikte biriktirdiğimiz her an için teşekkürler.',
      body: `${memories.length} gün • ${activities.length} aktivite • ${photos.length} kare • ${completedGoals.length} tamamlanan hedef`,
      meta: 'Hikâyemiz devam ediyor ♥',
    });

    return list;
  }, [targetYear, memories, activities, photos, goals]);

  // Playback timer
  useEffect(() => {
    if (!playing || !slides.length) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => {
        if (prev + 1 >= slides.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, SLIDE_DURATION_MS);
    return () => clearInterval(timer);
  }, [playing, slides.length]);

  // Audio lifecycle
  useEffect(() => {
    if (!soundEnabled || !playing) {
      synthRef.current?.stop();
      audioElRef.current?.pause();
      return;
    }
    if (customAudioUrl && audioElRef.current) {
      synthRef.current?.stop();
      audioElRef.current.play().catch(() => {});
    } else {
      if (!synthRef.current) synthRef.current = new AmbientSynth();
      synthRef.current.start(0.08);
    }
  }, [soundEnabled, playing, customAudioUrl]);

  useEffect(() => {
    return () => {
      synthRef.current?.stop();
      if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
    };
  }, [customAudioUrl]);

  const availableMonths = useMemo(() => {
    const map = new Map<number, number>();
    slides.forEach((s, i) => {
      if (s.kind === 'month_title' && s.monthIndex !== null && !map.has(s.monthIndex)) {
        map.set(s.monthIndex, i);
      }
    });
    return Array.from(map.entries());
  }, [slides]);

  const current = slides[slideIndex];
  const progressPct = slides.length ? ((slideIndex + 1) / slides.length) * 100 : 0;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header Controls */}
      <div className="glass-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-lavender-500 dark:text-lavender-300">
            Sinematik Yıl Özeti
          </p>
          <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-white sm:text-4xl">
            Yıl Sonu Filmi
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={targetYear?.id || ''}
            onChange={(e) => setSelectedYearId(e.target.value)}
            className="rounded-2xl border border-stone-200/80 bg-white/80 px-3.5 py-2 text-xs font-semibold text-stone-800 outline-none dark:border-white/10 dark:bg-night-900/70 dark:text-stone-100"
          >
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.year_number} — {y.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className="btn-secondary text-xs"
            title="Kendi ses/müzik dosyanızı seçin"
          >
            <Upload className="h-3.5 w-3.5" />
            {customAudioName ? customAudioName.slice(0, 14) : 'Müzik Yükle'}
          </button>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
              setCustomAudioUrl(URL.createObjectURL(file));
              setCustomAudioName(file.name);
              setSoundEnabled(true);
            }}
          />

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="btn-secondary p-2.5"
            aria-label="Sesi aç/kapat"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4 text-blush-500" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {customAudioUrl && <audio ref={audioElRef} src={customAudioUrl} loop className="hidden" />}

      {loading ? (
        <div className="glass-card p-16 text-center text-sm text-stone-500">Film sahneleri hazırlanıyor...</div>
      ) : !slides.length ? (
        <div className="glass-card p-12 text-center">
          <Film className="mx-auto mb-3 h-10 w-10 text-lavender-400" />
          <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-white">
            {targetYear?.year_number} için henüz sahne yok
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-300">
            Film yalnızca gerçekten kaydettiğiniz anılar, aktiviteler ve fotoğraflardan oluşturulur; boş günler için içerik uydurulmaz.
          </p>
          <button
            type="button"
            onClick={() => navigate('journal', { date: `${targetYear?.year_number || 2027}-01-01` })}
            className="btn-primary mt-5"
          >
            İlk Anıyı Kaydet
          </button>
        </div>
      ) : (
        <>
          {/* Cinematic Stage */}
          <div className="relative flex min-h-[460px] flex-col justify-between overflow-hidden rounded-4xl border border-white/20 bg-gradient-to-br from-[#1B1228] via-[#2A1B3D] to-[#171226] p-6 text-white shadow-2xl sm:min-h-[540px] sm:p-12">
            {current.imageUrl && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <img
                  key={current.id}
                  src={current.imageUrl}
                  alt={current.title}
                  className="animate-ken-burns h-full w-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#120B1C] via-[#120B1C]/45 to-[#120B1C]/35" />
              </div>
            )}

            {!current.imageUrl && (
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-blush-500/20 blur-3xl animate-float-slow" />
                <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-lavender-500/25 blur-3xl animate-float-slower" />
              </div>
            )}

            {/* Top bar inside film */}
            <div className="relative z-10 flex items-center justify-between text-xs text-white/70">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 backdrop-blur">
                <Film className="h-3.5 w-3.5 text-blush-300" />
                {targetYear?.year_number}
              </span>
              <span className="inline-flex items-center gap-2">
                {soundEnabled && <Music className="h-3.5 w-3.5 text-blush-300" />}
                {slideIndex + 1} / {slides.length}
              </span>
            </div>

            {/* Center Content */}
            <div key={current.id} className="relative z-10 mx-auto my-auto max-w-3xl py-8 text-center animate-fade-up">
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-blush-300">
                {current.eyebrow}
              </p>

              <h2
                className={`mt-4 font-display font-semibold leading-tight text-white ${
                  current.kind === 'intro' || current.kind === 'month_title'
                    ? 'text-5xl sm:text-7xl'
                    : current.kind === 'quote'
                      ? 'text-2xl italic sm:text-4xl'
                      : 'text-3xl sm:text-5xl'
                }`}
              >
                {current.title}
              </h2>

              {current.body && (
                <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">
                  {current.body}
                </p>
              )}

              {current.meta && <p className="mt-4 text-xs text-lavender-200/90">{current.meta}</p>}

              {current.items && (
                <div className="mx-auto mt-6 grid max-w-xl gap-2.5 text-left">
                  {current.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur"
                    >
                      <div className="text-sm font-semibold text-white">{item.label}</div>
                      {item.detail && <div className="mt-0.5 text-xs text-white/70">{item.detail}</div>}
                    </div>
                  ))}
                </div>
              )}

              {current.secondaryImages && (
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {current.secondaryImages.map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt="Favori kare"
                      className="h-32 w-full rounded-2xl object-cover shadow-lg ring-1 ring-white/20 sm:h-40"
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Progress Bar */}
            <div className="relative z-10 space-y-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blush-300 to-lavender-300 transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                  disabled={slideIndex === 0}
                  className="rounded-full bg-white/15 p-2.5 transition hover:bg-white/25 disabled:opacity-40"
                  aria-label="Geri"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!playing && slideIndex >= slides.length - 1) setSlideIndex(0);
                    setPlaying((p) => !p);
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blush-400 to-lavender-400 px-6 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
                >
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {playing ? 'Duraklat' : slideIndex === 0 ? 'Başlat' : 'Devam Et'}
                </button>

                <button
                  type="button"
                  onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                  disabled={slideIndex >= slides.length - 1}
                  className="rounded-full bg-white/15 p-2.5 transition hover:bg-white/25 disabled:opacity-40"
                  aria-label="İleri"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSlideIndex(0);
                    setPlaying(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-medium transition hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Yeniden İzle
                </button>
              </div>
            </div>
          </div>

          {/* Month Jump Selector */}
          {availableMonths.length > 0 && (
            <div className="glass-card flex flex-wrap items-center gap-2 p-4">
              <span className="mr-1 text-xs font-semibold text-stone-500 dark:text-stone-400">
                Ay seçerek izle:
              </span>
              {availableMonths.map(([mIdx, startSlideIdx]) => (
                <button
                  key={mIdx}
                  type="button"
                  onClick={() => {
                    setSlideIndex(startSlideIdx);
                    setPlaying(false);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    current.monthIndex === mIdx
                      ? 'bg-blush-400 text-white'
                      : 'bg-white/75 text-stone-700 hover:bg-blush-100 dark:bg-night-900/60 dark:text-stone-200'
                  }`}
                >
                  {MONTH_NAMES_TR[mIdx]}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
