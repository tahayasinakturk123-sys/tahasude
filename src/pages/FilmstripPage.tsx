import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Heart,
  Moon,
  Music,
  Pause,
  PenLine,
  Play,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { AmbientSynth } from '../lib/ambientAudio';
import {
  formatTurkishDate,
  getMonthIndexFromIso,
  MONTH_NAMES_TR,
  trDative,
  trPossessive,
} from '../lib/dateUtils';
import { getActivityRatingMeta, MOODS } from '../lib/constants';
import type { Activity, DailyMemory, MemoryPhoto, VoiceNote } from '../types';

interface ReelFrame {
  date: string;
  dayNumber: number;
  p1Memory: DailyMemory | null;
  p2Memory: DailyMemory | null;
  photos: MemoryPhoto[];
  activities: Activity[];
  voiceNotes: VoiceNote[];
  hasBoth: boolean;
}

const SPEED_OPTIONS = [
  { id: 'slow', label: 'Yavaş', ms: 6500 },
  { id: 'normal', label: 'Normal', ms: 4200 },
  { id: 'fast', label: 'Hızlı', ms: 2600 },
] as const;

function memoryHasText(m: DailyMemory | null): boolean {
  if (!m) return false;
  return Boolean(
    m.what_we_did.trim() ||
      m.how_it_went.trim() ||
      m.best_moment.trim() ||
      m.message_to_partner.trim() ||
      m.special_note.trim() ||
      m.mood ||
      m.song_of_day.trim() ||
      m.unforgettable_detail.trim(),
  );
}

export const FilmstripPage: React.FC = () => {
  const { couple, members, years, activeYear, dataVersion, selectYear, navigate } = useUniverse();

  const [selectedMonth, setSelectedMonth] = useState<number>(() => {
    const saved = sessionStorage.getItem('olu_filmstrip_month');
    if (saved !== null) {
      sessionStorage.removeItem('olu_filmstrip_month');
      const parsed = Number(saved);
      if (parsed >= 0 && parsed <= 11) return parsed;
    }
    return 0;
  });
  const [memories, setMemories] = useState<DailyMemory[]>([]);
  const [photos, setPhotos] = useState<MemoryPhoto[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNote[]>([]);
  const [loading, setLoading] = useState(true);

  const [frameIndex, setFrameIndex] = useState(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [playing, setPlaying] = useState(false);
  const [speedId, setSpeedId] = useState<(typeof SPEED_OPTIONS)[number]['id']>('normal');
  const [cinemaMode, setCinemaMode] = useState(true);
  const [soundOn, setSoundOn] = useState(false);
  const synthRef = useRef<AmbientSynth | null>(null);
  const hasAutoPickedMonth = useRef(false);

  const partner1 = members[0] || {
    user_id: 'p1',
    display_name: 'Taha',
    avatar_color: '#B09AE9',
  };
  const partner2 = members[1] || {
    user_id: 'p2',
    display_name: 'Asude',
    avatar_color: '#E593B0',
  };

  useEffect(() => {
    if (!couple || !activeYear) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const [m, p, a, v] = await Promise.all([
        dataService.listMemoriesForYear(couple.id, activeYear.id),
        dataService.listPhotos(couple.id, activeYear.id),
        dataService.listActivities(couple.id, activeYear.id),
        dataService.listVoiceNotes(couple.id, activeYear.id),
      ]);
      if (cancelled) return;
      const shared = m.filter((item) => item.visibility === 'shared');
      setMemories(shared);
      setPhotos(p);
      setActivities(a);
      setVoiceNotes(v);

      // On first visit without explicit month param, jump to the first month that has notes
      if (!hasAutoPickedMonth.current && selectedMonth === 0 && shared.length > 0) {
        const hasJan = shared.some((item) => getMonthIndexFromIso(item.memory_date) === 0);
        if (!hasJan) {
          const firstWithData = Math.min(...shared.map((item) => getMonthIndexFromIso(item.memory_date)));
          setSelectedMonth(firstWithData);
        }
      }
      hasAutoPickedMonth.current = true;
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [couple, activeYear, dataVersion]);

  const monthCounts = useMemo(() => {
    const counts = Array.from({ length: 12 }, () => new Set<string>());
    memories.forEach((m) => {
      if (memoryHasText(m)) counts[getMonthIndexFromIso(m.memory_date)].add(m.memory_date);
    });
    photos.forEach((p) => counts[getMonthIndexFromIso(p.memory_date)].add(p.memory_date));
    activities.forEach((a) => counts[getMonthIndexFromIso(a.memory_date)].add(a.memory_date));
    voiceNotes.forEach((v) => counts[getMonthIndexFromIso(v.memory_date)].add(v.memory_date));
    return counts.map((s) => s.size);
  }, [memories, photos, activities, voiceNotes]);

  const frames = useMemo<ReelFrame[]>(() => {
    const dateSet = new Set<string>();
    memories.forEach((m) => {
      if (getMonthIndexFromIso(m.memory_date) === selectedMonth && memoryHasText(m)) {
        dateSet.add(m.memory_date);
      }
    });
    photos.forEach((p) => {
      if (getMonthIndexFromIso(p.memory_date) === selectedMonth) dateSet.add(p.memory_date);
    });
    activities.forEach((a) => {
      if (getMonthIndexFromIso(a.memory_date) === selectedMonth) dateSet.add(a.memory_date);
    });
    voiceNotes.forEach((v) => {
      if (getMonthIndexFromIso(v.memory_date) === selectedMonth) dateSet.add(v.memory_date);
    });

    const sortedDates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
    return sortedDates.map((date) => {
      const dayMems = memories.filter((m) => m.memory_date === date);
      const p1Mem =
        dayMems.find((m) => m.author_id === partner1.user_id) ||
        dayMems.find((m) => m.author_name.toLowerCase() === partner1.display_name.toLowerCase()) ||
        null;
      const p2Mem =
        dayMems.find((m) => m.author_id === partner2.user_id && m.id !== p1Mem?.id) ||
        dayMems.find((m) => m.author_name.toLowerCase() === partner2.display_name.toLowerCase() && m.id !== p1Mem?.id) ||
        null;

      return {
        date,
        dayNumber: Number(date.slice(8, 10)),
        p1Memory: p1Mem,
        p2Memory: p2Mem,
        photos: photos.filter((p) => p.memory_date === date),
        activities: activities.filter((a) => a.memory_date === date),
        voiceNotes: voiceNotes.filter((v) => v.memory_date === date),
        hasBoth: memoryHasText(p1Mem) && memoryHasText(p2Mem),
      };
    });
  }, [memories, photos, activities, voiceNotes, selectedMonth, partner1, partner2]);

  useEffect(() => {
    setFrameIndex(0);
    setPlaying(false);
  }, [selectedMonth, activeYear?.id]);

  // Auto-play interval
  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const ms = SPEED_OPTIONS.find((s) => s.id === speedId)?.ms || 4200;
    const timer = window.setInterval(() => {
      setDirection('next');
      setFrameIndex((prev) => {
        if (prev + 1 >= frames.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => clearInterval(timer);
  }, [playing, frames.length, speedId]);

  // Keyboard arrows
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (frames.length <= 1) return;
      if (e.key === 'ArrowRight') {
        setDirection('next');
        setFrameIndex((i) => Math.min(frames.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setDirection('prev');
        setFrameIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [frames.length]);

  // Ambient music lifecycle
  useEffect(() => {
    if (!soundOn || !playing) {
      synthRef.current?.stop();
      return;
    }
    if (!synthRef.current) synthRef.current = new AmbientSynth();
    synthRef.current.start(0.07);
    return () => {
      synthRef.current?.stop();
    };
  }, [soundOn, playing]);

  const current = frames[frameIndex];
  const bothDaysCount = frames.filter((f) => f.hasBoth).length;
  const totalPhotosInMonth = frames.reduce((sum, f) => sum + f.photos.length, 0);
  const totalActivitiesInMonth = frames.reduce((sum, f) => sum + f.activities.length, 0);

  const jumpToFrame = (idx: number) => {
    setDirection(idx >= frameIndex ? 'next' : 'prev');
    setFrameIndex(idx);
  };

  const renderPartnerReelCard = (
    name: string,
    otherName: string,
    mem: DailyMemory | null,
    isLeft: boolean,
    date: string,
  ) => {
    const mood = mem?.mood ? MOODS.find((m) => m.id === mem.mood) : null;
    const toneClass = cinemaMode
      ? isLeft
        ? 'border-lavender-400/25 bg-lavender-500/10 text-white'
        : 'border-blush-400/25 bg-blush-500/10 text-white'
      : isLeft
        ? 'border-lavender-200 bg-lavender-50/75 text-stone-800'
        : 'border-blush-200 bg-blush-50/75 text-stone-800';
    const labelTone = cinemaMode
      ? isLeft
        ? 'text-lavender-300'
        : 'text-blush-300'
      : isLeft
        ? 'text-lavender-500'
        : 'text-blush-500';

    return (
      <div className={`flex flex-col rounded-3xl border p-5 backdrop-blur-sm ${toneClass}`}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-2xl font-display text-base font-bold text-white shadow"
              style={{ backgroundColor: isLeft ? '#B09AE9' : '#E593B0' }}
            >
              {name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="font-display text-2xl font-bold leading-none">{name}</div>
              <div className={`text-[11px] font-medium ${cinemaMode ? 'text-white/60' : 'text-stone-500'}`}>
                {trPossessive(name)} Kaleminden
              </div>
            </div>
          </div>
          {mood && (
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium backdrop-blur">
              {mood.emoji} {mood.label.split(' ')[0]}
            </span>
          )}
        </div>

        {memoryHasText(mem) && mem ? (
          <div className="flex-1 space-y-3 text-sm leading-relaxed">
            {mem.what_we_did && (
              <div>
                <div className={`text-[11px] font-semibold uppercase tracking-wider ${labelTone}`}>
                  Neler Yaptık
                </div>
                <p className="mt-0.5 whitespace-pre-wrap opacity-95">{mem.what_we_did}</p>
              </div>
            )}

            {mem.best_moment && (
              <div className={`rounded-2xl p-3 ${cinemaMode ? 'bg-white/10' : 'bg-white/80'}`}>
                <div className={`text-[11px] font-semibold uppercase tracking-wider ${labelTone}`}>
                  En Güzel An
                </div>
                <p className="mt-1 font-display text-xl italic leading-snug">
                  &ldquo;{mem.best_moment}&rdquo;
                </p>
              </div>
            )}

            {mem.how_it_went && !mem.best_moment && (
              <p className="whitespace-pre-wrap opacity-90">{mem.how_it_went}</p>
            )}

            {mem.message_to_partner && (
              <div className={`rounded-2xl p-3 ${cinemaMode ? 'bg-white/10' : 'bg-white/80'}`}>
                <div className={`text-[11px] font-semibold uppercase tracking-wider ${labelTone}`}>
                  {trDative(otherName)} Not
                </div>
                <p className="mt-0.5 whitespace-pre-wrap">{mem.message_to_partner}</p>
              </div>
            )}

            {mem.special_note && (
              <p className={`text-xs italic ${cinemaMode ? 'text-white/75' : 'text-stone-600'}`}>
                ✦ {mem.special_note}
              </p>
            )}

            {(mem.song_of_day || mem.word_of_day || mem.emoji_of_day) && (
              <div className={`flex flex-wrap gap-2 pt-2 text-[11px] ${cinemaMode ? 'text-white/75' : 'text-stone-500'}`}>
                {mem.song_of_day && (
                  <span className="inline-flex items-center gap-1">
                    <Music className="h-3 w-3" /> {mem.song_of_day}
                  </span>
                )}
                {mem.word_of_day && <span>✨ {mem.word_of_day}</span>}
                {mem.emoji_of_day && <span>{mem.emoji_of_day}</span>}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
            <Heart className={`mb-2 h-6 w-6 ${cinemaMode ? 'text-white/30' : 'text-blush-200'}`} />
            <p className={`text-xs ${cinemaMode ? 'text-white/55' : 'text-stone-500'}`}>
              {name} bu gün için henüz not yazmadı.
            </p>
            <button
              type="button"
              onClick={() => navigate('journal', { date })}
              className={`mt-3 inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                cinemaMode
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'bg-white text-stone-700 hover:bg-blush-100'
              }`}
            >
              <PenLine className="h-3 w-3" /> Not Ekle
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header & Month Tabs */}
      <div className="glass-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300">
              35mm Karşılıklı Günlük
            </p>
            <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-white sm:text-4xl">
              Aylık Film Rulosu
            </h1>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {partner1.display_name} &amp; {trPossessive(partner2.display_name)} {MONTH_NAMES_TR[selectedMonth]}{' '}
              {activeYear?.year_number} notları gün gün karşılıklı film şeridinde.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeYear?.id || ''}
              onChange={(e) => selectYear(e.target.value, false)}
              className="rounded-2xl border border-stone-200/80 bg-white/80 px-3 py-2 text-xs font-semibold text-stone-800 outline-none dark:border-white/10 dark:bg-night-900/70 dark:text-stone-100"
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>{y.year_number}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setCinemaMode((c) => !c)}
              className="btn-secondary text-xs"
              title="Sinema modunu aç/kapat"
            >
              {cinemaMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-lavender-500" />}
              {cinemaMode ? 'Pastel Görünüm' : 'Sinema Modu'}
            </button>
          </div>
        </div>

        {/* 12 Month Pills */}
        <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-1">
          {MONTH_NAMES_TR.map((mName, idx) => {
            const count = monthCounts[idx];
            const active = selectedMonth === idx;
            return (
              <button
                key={mName}
                type="button"
                onClick={() => setSelectedMonth(idx)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-lavender-400 to-blush-400 text-white shadow-sm'
                    : count > 0
                      ? 'bg-white/80 text-stone-800 hover:bg-blush-50 dark:bg-night-800 dark:text-stone-100'
                      : 'bg-white/40 text-stone-400 hover:bg-white/70 dark:bg-white/5 dark:text-stone-500'
                }`}
              >
                <span>{mName}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-white/25 text-white' : 'bg-blush-100 text-blush-500 dark:bg-white/10 dark:text-blush-200'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Micro Stats (compact single line on mobile, 4 boxes on tablet/desktop) */}
        <p className="mt-3 text-center text-xs font-medium text-stone-500 dark:text-stone-400 sm:hidden">
          {frames.length} gün · {bothDaysCount} karşılıklı · {totalPhotosInMonth} kare · {totalActivitiesInMonth} aktivite
        </p>
        <div className="mt-4 hidden grid-cols-4 gap-2 sm:grid">
          {[
            { label: 'Kayıtlı Gün', value: frames.length },
            { label: 'Karşılıklı Gün', value: bothDaysCount },
            { label: 'Fotoğraf', value: totalPhotosInMonth },
            { label: 'Aktivite', value: totalActivitiesInMonth },
          ].map((st) => (
            <div
              key={st.label}
              className="rounded-2xl bg-white/65 px-3 py-2 text-center dark:bg-night-900/50"
            >
              <div className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                {st.value}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                {st.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main 35mm Filmstrip Stage */}
      {loading ? (
        <div className="glass-card p-16 text-center text-sm text-stone-500">Film rulosu yükleniyor...</div>
      ) : !frames.length ? (
        <div className="glass-card p-12 text-center">
          <Clapperboard className="mx-auto mb-3 h-10 w-10 text-lavender-400" />
          <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-white">
            {MONTH_NAMES_TR[selectedMonth]} {activeYear?.year_number} rulosu henüz boş
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-300">
            Bu ayda gün gün {partner1.display_name} ve {partner2.display_name} not yazdığında her gün burada karşılıklı animasyonlu bir film karesine dönüşecek.
          </p>
          <button
            type="button"
            onClick={() =>
              navigate('journal', {
                date: `${activeYear?.year_number || 2027}-${String(selectedMonth + 1).padStart(2, '0')}-01`,
              })
            }
            className="btn-primary mt-5"
          >
            Bu Ayın İlk Notunu Yaz
          </button>
        </div>
      ) : (
        <>
          <div
            className={`overflow-hidden rounded-4xl border shadow-2xl transition-colors duration-300 ${
              cinemaMode
                ? 'border-white/15 bg-gradient-to-br from-[#161020] via-[#1F162E] to-[#120D1B] text-white'
                : 'border-white/70 bg-gradient-to-br from-cream-50 via-blush-50/70 to-lavender-50/70 text-stone-900'
            }`}
          >
            {/* Top Sprocket Bar */}
            <div className={`flex items-center ${cinemaMode ? 'border-b border-white/10 bg-black/30' : 'border-b border-lavender-200/50 bg-lavender-100/40'}`}>
              <div className={`flex-1 ${cinemaMode ? 'film-sprockets' : 'film-sprockets-light'}`} />
            </div>

            {/* Frame Metadata Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 sm:px-8">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 font-mono text-[11px] font-bold tracking-wider ${
                    cinemaMode ? 'bg-white/10 text-blush-200' : 'bg-white text-lavender-500 shadow-sm'
                  }`}
                >
                  KARE {String(frameIndex + 1).padStart(2, '0')} / {String(frames.length).padStart(2, '0')}
                </span>
                {current.hasBoth && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-lavender-400 to-blush-400 px-3 py-1 text-[11px] font-semibold text-white shadow-sm">
                    <Sparkles className="h-3 w-3" /> İki Kalp Aynı Günde
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => navigate('journal', { date: current.date })}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  cinemaMode ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white/80 text-stone-700 hover:bg-white'
                }`}
              >
                <PenLine className="h-3.5 w-3.5" /> Günü Düzenle
              </button>
            </div>

            {/* Animated Reel Content */}
            <div
              key={current.date}
              className={`px-3.5 py-4 sm:px-8 sm:py-6 ${direction === 'next' ? 'animate-reel-next' : 'animate-reel-prev'}`}
            >
              <div className="mb-5 text-center">
                <h2 className="font-display text-3xl font-bold sm:text-5xl">
                  {formatTurkishDate(current.date)}
                </h2>
                {current.activities.length > 0 && (
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    {current.activities.map((act) => {
                      const meta = getActivityRatingMeta(act.rating);
                      return (
                        <span
                          key={act.id}
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            cinemaMode ? 'bg-amber-400/20 text-amber-200' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {meta ? meta.emoji : '✨'} {act.title} {meta ? `• ${meta.score}/10 (${meta.label})` : ''}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Day Photo Preview (if any) */}
              {current.photos.length > 0 && (
                <div className="mx-auto mb-5 flex max-w-2xl justify-center gap-2 overflow-x-auto pb-1">
                  {current.photos.slice(0, 4).map((ph) => (
                    <img
                      key={ph.id}
                      src={ph.resolved_url}
                      alt={ph.caption || 'Gün karesi'}
                      className="h-36 shrink-0 rounded-2xl object-cover shadow-lg ring-2 ring-white/25 sm:h-44"
                    />
                  ))}
                </div>
              )}

              {/* Day Voice Notes (if any) */}
              {current.voiceNotes.length > 0 && (
                <div className="mx-auto mb-5 flex max-w-2xl flex-wrap justify-center gap-2">
                  {current.voiceNotes.map((vn) => (
                    <div
                      key={vn.id}
                      className={`flex w-full max-w-sm flex-col gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs ${
                        cinemaMode
                          ? 'border-white/15 bg-white/10 text-white'
                          : 'border-lavender-200 bg-white/85 text-stone-700'
                      }`}
                    >
                      <span className="font-semibold">
                        🎤 {vn.author_name} — {vn.title || 'Sesli Not'}
                      </span>
                      {vn.resolved_url && (
                        <audio controls src={vn.resolved_url} className="h-8 w-full" />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Side-by-Side Taha ♥ Asude Cards */}
              <div className="relative grid grid-cols-1 gap-4 md:grid-cols-2">
                {renderPartnerReelCard(partner1.display_name, partner2.display_name, current.p1Memory, true, current.date)}

                {/* Center floating heart divider on desktop */}
                <div className="pointer-events-none hidden md:absolute md:left-1/2 md:top-1/2 md:flex md:-translate-x-1/2 md:-translate-y-1/2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-lavender-400 to-blush-400 text-white shadow-lg">
                    <Heart className="h-4 w-4 fill-white animate-heartbeat" />
                  </div>
                </div>

                {renderPartnerReelCard(partner2.display_name, partner1.display_name, current.p2Memory, false, current.date)}
              </div>
            </div>

            {/* Playback Controls Bar */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 px-5 pb-5 sm:px-8">
              <button
                type="button"
                onClick={() => jumpToFrame(Math.max(0, frameIndex - 1))}
                disabled={frameIndex === 0}
                className={`rounded-full p-2.5 transition disabled:opacity-35 ${
                  cinemaMode ? 'bg-white/15 hover:bg-white/25' : 'bg-white shadow-sm hover:bg-blush-50'
                }`}
                aria-label="Önceki gün"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!playing && frameIndex >= frames.length - 1) jumpToFrame(0);
                  setPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-lavender-400 to-blush-400 px-6 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {playing ? 'Duraklat' : 'Film Rulosunu Oynat'}
              </button>

              <button
                type="button"
                onClick={() => jumpToFrame(Math.min(frames.length - 1, frameIndex + 1))}
                disabled={frameIndex >= frames.length - 1}
                className={`rounded-full p-2.5 transition disabled:opacity-35 ${
                  cinemaMode ? 'bg-white/15 hover:bg-white/25' : 'bg-white shadow-sm hover:bg-blush-50'
                }`}
                aria-label="Sonraki gün"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              <div className={`flex rounded-full p-0.5 text-[11px] font-semibold ${cinemaMode ? 'bg-white/10' : 'bg-white/80'}`}>
                {SPEED_OPTIONS.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSpeedId(sp.id)}
                    className={`rounded-full px-2.5 py-1 transition ${
                      speedId === sp.id
                        ? 'bg-blush-400 text-white'
                        : cinemaMode
                          ? 'text-white/70 hover:text-white'
                          : 'text-stone-600'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setSoundOn((s) => !s)}
                className={`rounded-full p-2.5 transition ${
                  cinemaMode ? 'bg-white/15 hover:bg-white/25' : 'bg-white shadow-sm hover:bg-blush-50'
                }`}
                aria-label="Ambiyans müziğini aç/kapat"
                title="Ambiyans müziği"
              >
                {soundOn ? <Volume2 className="h-4 w-4 text-blush-300" /> : <VolumeX className="h-4 w-4" />}
              </button>
            </div>

            {/* Bottom Sprocket Bar */}
            <div className={`flex items-center ${cinemaMode ? 'border-t border-white/10 bg-black/30' : 'border-t border-lavender-200/50 bg-lavender-100/40'}`}>
              <div className={`flex-1 ${cinemaMode ? 'film-sprockets' : 'film-sprockets-light'}`} />
            </div>
          </div>

          {/* Interactive Miniature Filmstrip Scrubber */}
          <div className="glass-card p-4">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
              <span>{MONTH_NAMES_TR[selectedMonth]} Kareleri</span>
              <span>{frames.length} gün</span>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {frames.map((frame, idx) => {
                const active = idx === frameIndex;
                return (
                  <button
                    key={frame.date}
                    type="button"
                    onClick={() => jumpToFrame(idx)}
                    className={`flex w-24 shrink-0 flex-col items-center rounded-2xl border p-2 text-center transition ${
                      active
                        ? 'scale-105 border-blush-400 bg-gradient-to-b from-lavender-100 to-blush-100 shadow-md dark:from-lavender-500/30 dark:to-blush-500/30'
                        : 'border-stone-200/70 bg-white/65 hover:bg-white dark:border-white/10 dark:bg-night-900/50'
                    }`}
                  >
                    {frame.photos[0]?.resolved_url ? (
                      <img
                        src={frame.photos[0].resolved_url}
                        alt=""
                        className="mb-1.5 h-12 w-full rounded-xl object-cover"
                      />
                    ) : (
                      <div className="mb-1.5 flex h-12 w-full items-center justify-center rounded-xl bg-stone-100/80 text-lg dark:bg-white/5">
                        {frame.p1Memory?.emoji_of_day || frame.p2Memory?.emoji_of_day || (frame.hasBoth ? '💕' : '📝')}
                      </div>
                    )}
                    <div className="font-display text-base font-bold leading-none text-stone-900 dark:text-white">
                      {frame.dayNumber} {MONTH_NAMES_TR[selectedMonth].slice(0, 3)}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 rounded-full ${memoryHasText(frame.p1Memory) ? 'bg-lavender-400' : 'bg-stone-300 dark:bg-stone-700'}`}
                        title={partner1.display_name}
                      />
                      <span
                        className={`h-2 w-2 rounded-full ${memoryHasText(frame.p2Memory) ? 'bg-blush-400' : 'bg-stone-300 dark:bg-stone-700'}`}
                        title={partner2.display_name}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
