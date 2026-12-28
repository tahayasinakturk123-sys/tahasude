import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Camera, ChevronLeft, ChevronRight, Clapperboard, Heart, Sparkles, X } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  formatTurkishDate,
  getTodayIso,
  getTotalDaysInYear,
  getYearMonths,
  WEEKDAYS_SHORT_TR,
} from '../lib/dateUtils';
import { ACTIVITY_RATINGS, getActivityRatingMeta, MOODS, type ActivityRatingMeta } from '../lib/constants';
import type { Activity, CalendarDayStatus, DailyMemory, MemoryPhoto } from '../types';

const STATUS_STYLE: Record<CalendarDayStatus, { label: string; cell: string; dot: string }> = {
  empty: {
    label: 'Henüz anı yok',
    cell: 'bg-white/60 text-stone-500 hover:bg-white dark:bg-white/5 dark:text-stone-400 dark:hover:bg-white/10',
    dot: 'bg-stone-300 dark:bg-stone-600',
  },
  note: {
    label: 'Günlük not',
    cell: 'bg-blush-200/80 text-stone-800 hover:bg-blush-200 dark:bg-blush-500/30 dark:text-blush-100',
    dot: 'bg-blush-400',
  },
  photo: {
    label: 'Fotoğraf eklenmiş',
    cell: 'bg-lavender-200/85 text-stone-800 hover:bg-lavender-200 dark:bg-lavender-500/30 dark:text-lavender-100',
    dot: 'bg-lavender-400',
  },
  activity: {
    label: 'Aktivite yapılmış',
    cell: 'bg-amber-100/90 text-amber-900 hover:bg-amber-200/80 dark:bg-amber-500/25 dark:text-amber-100',
    dot: 'bg-amber-400',
  },
  complete: {
    label: 'Tamamı doldurulmuş',
    cell: 'bg-gradient-to-br from-blush-300 via-pink-200 to-lavender-300 text-stone-900 shadow-sm dark:from-blush-500/50 dark:to-lavender-500/50 dark:text-white',
    dot: 'bg-gradient-to-r from-blush-400 to-lavender-400',
  },
};

function hasNoteText(m?: DailyMemory): boolean {
  if (!m) return false;
  return Boolean(
    m.what_we_did.trim() ||
      m.how_it_went.trim() ||
      m.best_moment.trim() ||
      m.message_to_partner.trim() ||
      m.special_note.trim(),
  );
}

export const CalendarPage: React.FC = () => {
  const { couple, members, activeYear, dataVersion, navigate, getMemberName } = useUniverse();

  const [memories, setMemories] = useState<DailyMemory[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [photos, setPhotos] = useState<MemoryPhoto[]>([]);
  const [previewDate, setPreviewDate] = useState<string | null>(null);
  const [mobileMonthIdx, setMobileMonthIdx] = useState<number>(() => new Date().getMonth());
  const [showAllMonthsMobile, setShowAllMonthsMobile] = useState(false);
  const [showLegendMobile, setShowLegendMobile] = useState(false);

  useEffect(() => {
    if (!couple || !activeYear) return;
    let cancelled = false;
    (async () => {
      const [m, a, p] = await Promise.all([
        dataService.listMemoriesForYear(couple.id, activeYear.id),
        dataService.listActivities(couple.id, activeYear.id),
        dataService.listPhotos(couple.id, activeYear.id),
      ]);
      if (cancelled) return;
      setMemories(m.filter((item) => item.visibility === 'shared'));
      setActivities(a);
      setPhotos(p);
      // On mobile, land on the first month that has any saved entries (or keep January)
      const firstDates = [
        ...m.map((x) => x.memory_date),
        ...a.map((x) => x.memory_date),
        ...p.map((x) => x.memory_date),
      ].sort();
      if (firstDates.length) {
        setMobileMonthIdx(Math.max(0, Math.min(11, Number(firstDates[0].slice(5, 7)) - 1)));
      } else {
        setMobileMonthIdx(0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [couple, activeYear, dataVersion]);

  const yearNumber = activeYear?.year_number || 2027;
  const totalDays = getTotalDaysInYear(yearNumber);
  const months = useMemo(() => getYearMonths(yearNumber), [yearNumber]);
  const todayIso = getTodayIso();

  const dayMap = useMemo(() => {
    const map = new Map<
      string,
      {
        memory?: DailyMemory;
        memories: DailyMemory[];
        activities: Activity[];
        photos: MemoryPhoto[];
        status: CalendarDayStatus;
        topActivity?: Activity;
        activityRatingMeta: ActivityRatingMeta | null;
      }
    >();

    for (const m of memories) {
      const entry = map.get(m.memory_date) || {
        memories: [],
        activities: [],
        photos: [],
        status: 'empty' as CalendarDayStatus,
        activityRatingMeta: null,
      };
      entry.memories.push(m);
      if (!entry.memory && hasNoteText(m)) entry.memory = m;
      map.set(m.memory_date, entry);
    }
    for (const a of activities) {
      const entry = map.get(a.memory_date) || {
        memories: [],
        activities: [],
        photos: [],
        status: 'empty' as CalendarDayStatus,
        activityRatingMeta: null,
      };
      entry.activities.push(a);
      map.set(a.memory_date, entry);
    }
    for (const p of photos) {
      const entry = map.get(p.memory_date) || {
        memories: [],
        activities: [],
        photos: [],
        status: 'empty' as CalendarDayStatus,
        activityRatingMeta: null,
      };
      entry.photos.push(p);
      map.set(p.memory_date, entry);
    }

    for (const entry of map.values()) {
      const n = entry.memories.some((m) => hasNoteText(m));
      const p = entry.photos.length > 0;
      const a = entry.activities.length > 0;
      if (a) {
        const rated = entry.activities.filter((act) => typeof act.rating === 'number');
        entry.topActivity = rated.length
          ? rated.reduce((best, cur) => ((cur.rating || 0) >= (best.rating || 0) ? cur : best))
          : entry.activities[0];
        entry.activityRatingMeta = getActivityRatingMeta(entry.topActivity?.rating);
      }
      if (n && p && a) entry.status = 'complete';
      else if (a) entry.status = 'activity';
      else if (p) entry.status = 'photo';
      else if (entry.memories.some((m) => hasNoteText(m) || m.mood || m.emoji_of_day)) entry.status = 'note';
      else entry.status = 'empty';
    }

    return map;
  }, [memories, activities, photos]);

  const filledDays = useMemo(() => {
    let count = 0;
    for (const entry of dayMap.values()) {
      if (entry.status !== 'empty') count += 1;
    }
    return count;
  }, [dayMap]);

  const fillRate = totalDays ? Math.round((filledDays / totalDays) * 100) : 0;
  const previewEntry = previewDate ? dayMap.get(previewDate) : undefined;
  const previewMood = previewEntry?.memory?.mood ? MOODS.find((m) => m.id === previewEntry.memory?.mood) : null;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header & Top Stats */}
      <div className="glass-card p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-lavender-500 dark:text-lavender-300 sm:text-xs">
              {activeYear?.title || 'Anı Takvimimiz'}
            </p>
            <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-white sm:text-4xl">
              {yearNumber} Anı Takvimi
            </h1>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              {totalDays} gün {totalDays === 366 ? '(Artık Yıl ✨)' : ''}
            </p>
          </div>
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
            {[
              { label: 'Anı', fullLabel: 'Kaydedilen Anı', value: filledDays },
              { label: 'Foto', fullLabel: 'Fotoğraf', value: photos.length },
              { label: 'Aktivite', fullLabel: 'Aktivite', value: activities.length },
              { label: 'Doluluk', fullLabel: 'Doluluk Oranı', value: `%${fillRate}` },
            ].map((stat) => (
              <div
                key={stat.fullLabel}
                className="rounded-xl bg-white/75 px-2 py-2 text-center dark:bg-night-900/60 sm:rounded-2xl sm:px-4 sm:py-2.5"
              >
                <div className="font-display text-xl font-bold text-stone-900 dark:text-white sm:text-2xl">
                  {stat.value}
                </div>
                <div className="text-[10px] font-medium text-stone-500 dark:text-stone-400 sm:hidden">
                  {stat.label}
                </div>
                <div className="hidden text-[11px] font-medium text-stone-500 dark:text-stone-400 sm:block">
                  {stat.fullLabel}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Collapsible legend toggle on mobile */}
        <div className="mt-3 flex items-center justify-between border-t border-stone-200/50 pt-3 dark:border-white/10 md:hidden">
          <button
            type="button"
            onClick={() => setShowLegendMobile((s) => !s)}
            className="text-xs font-semibold text-lavender-500 dark:text-lavender-300"
          >
            {showLegendMobile ? 'Derece anlamlarını gizle' : 'Derece anlamları & renkler 🌟'}
          </button>
          <button
            type="button"
            onClick={() => setShowAllMonthsMobile((s) => !s)}
            className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-stone-700 dark:bg-white/10 dark:text-stone-200"
          >
            {showAllMonthsMobile ? 'Tek Ay Görünümü' : 'Tüm Yılı Göster'}
          </button>
        </div>

        {/* Status Legend */}
        <div
          className={`${showLegendMobile ? 'flex' : 'hidden'} mt-3 flex-wrap gap-2.5 border-t border-stone-200/60 pt-3 dark:border-white/10 md:mt-5 md:flex md:gap-3 md:pt-4`}
        >
          {(Object.keys(STATUS_STYLE) as CalendarDayStatus[]).map((key) => (
            <div key={key} className="inline-flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-300">
              <span className={`h-3 w-3 rounded-full ${STATUS_STYLE[key].dot}`} />
              {STATUS_STYLE[key].label}
            </div>
          ))}
        </div>

        {/* Activity Rating Emoji Scale */}
        <div
          className={`${showLegendMobile ? 'flex' : 'hidden'} mt-3 flex-wrap items-center gap-1.5 border-t border-stone-200/40 pt-3 dark:border-white/5 md:flex`}
        >
          <span className="mr-1 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
            Aktivite Dereceleri:
          </span>
          {ACTIVITY_RATINGS.map((r) => (
            <span
              key={r.score}
              title={`${r.score}/10 — ${r.label}`}
              className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-white/10 dark:text-stone-200"
            >
              <span>{r.emoji}</span>
              <span className="text-[10px] font-bold">{r.score}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Mobile Month Switcher Rail (when in single-month mode) */}
      {!showAllMonthsMobile && (
        <div className="space-y-2 md:hidden">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {months.map((m) => {
              const active = m.monthIndex === mobileMonthIdx;
              const filled = m.days.filter((d) => dayMap.get(d)?.status && dayMap.get(d)?.status !== 'empty').length;
              return (
                <button
                  key={m.monthIndex}
                  type="button"
                  onClick={() => setMobileMonthIdx(m.monthIndex)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-gradient-to-r from-lavender-400 to-blush-400 text-white shadow-sm'
                      : 'bg-white/75 text-stone-600 dark:bg-night-800/70 dark:text-stone-300'
                  }`}
                >
                  {m.name.slice(0, 3)}
                  {filled > 0 && <span className="text-[10px] opacity-80">·{filled}</span>}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => setMobileMonthIdx((i) => (i + 11) % 12)}
              className="btn-secondary p-2"
              aria-label="Önceki ay"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-xl font-bold text-stone-900 dark:text-white">
              {months[mobileMonthIdx]?.name} {yearNumber}
            </span>
            <button
              type="button"
              onClick={() => setMobileMonthIdx((i) => (i + 1) % 12)}
              className="btn-secondary p-2"
              aria-label="Sonraki ay"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* 12 Month Grid (single focused month on mobile by default) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {months.map((month) => (
          <div
            key={month.monthIndex}
            className={`glass-card p-4 ${
              !showAllMonthsMobile && month.monthIndex !== mobileMonthIdx ? 'hidden md:block' : ''
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-white">
                {month.name}
              </h2>
              <div className="flex items-center gap-2">
                {month.days.some((d) => dayMap.get(d)?.status && dayMap.get(d)?.status !== 'empty') && (
                  <button
                    type="button"
                    onClick={() => {
                      sessionStorage.setItem('olu_filmstrip_month', String(month.monthIndex));
                      navigate('filmstrip');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-lavender-100/80 px-2 py-0.5 text-[10px] font-semibold text-lavender-500 transition hover:bg-lavender-200 dark:bg-lavender-500/20 dark:text-lavender-200"
                    title="Bu ayın film rulosunu aç"
                  >
                    <Clapperboard className="h-3 w-3" /> Rulo
                  </button>
                )}
                <span className="text-[11px] font-medium text-stone-400">
                  {month.days.filter((d) => dayMap.get(d)?.status && dayMap.get(d)?.status !== 'empty').length} / {month.days.length}
                </span>
              </div>
            </div>

            <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-stone-400">
              {WEEKDAYS_SHORT_TR.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: month.leadingEmpty }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {month.days.map((iso) => {
                const entry = dayMap.get(iso);
                const status = entry?.status || 'empty';
                const dayNum = Number(iso.slice(8, 10));
                const isToday = iso === todayIso;
                const ratingMeta = entry?.activityRatingMeta;
                const tooltipParts = [formatTurkishDate(iso)];
                if (entry?.topActivity) {
                  tooltipParts.push(
                    ratingMeta
                      ? `${ratingMeta.emoji} ${ratingMeta.score}/10 (${ratingMeta.label}) — ${entry.topActivity.title}`
                      : entry.topActivity.title,
                  );
                }
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setPreviewDate(iso)}
                    title={tooltipParts.join(' • ')}
                    aria-label={tooltipParts.join(', ')}
                    className={`relative flex h-8 items-center justify-center rounded-lg text-xs font-medium transition-transform duration-100 hover:scale-110 active:scale-95 ${STATUS_STYLE[status].cell} ${
                      isToday ? 'ring-2 ring-blush-500 ring-offset-1 dark:ring-offset-night-800' : ''
                    }`}
                  >
                    {ratingMeta ? (
                      <span className="text-[15px] leading-none">{ratingMeta.emoji}</span>
                    ) : (
                      dayNum
                    )}
                    {entry?.memories?.length ? (
                      <span className="pointer-events-none absolute bottom-0.5 flex gap-0.5">
                        {members.slice(0, 2).map((mb) => {
                          const wrote = entry.memories.some((m) => m.author_id === mb.user_id && hasNoteText(m));
                          return wrote ? (
                            <span
                              key={mb.user_id}
                              className="h-1 w-1 rounded-full"
                              style={{ backgroundColor: mb.avatar_color }}
                            />
                          ) : null;
                        })}
                      </span>
                    ) : null}
                    {!ratingMeta && entry?.memory?.emoji_of_day && (
                      <span className="pointer-events-none absolute -right-0.5 -top-1 text-[9px]">
                        {entry.memory.emoji_of_day}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Animated Day Preview Modal */}
      {previewDate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-sm"
          onClick={() => setPreviewDate(null)}
        >
          <div
            className="glass-card animate-fade-up max-h-[88vh] w-full max-w-md overflow-y-auto p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300">
                  {STATUS_STYLE[previewEntry?.status || 'empty'].label}
                </p>
                <h3 className="mt-1 font-display text-2xl font-semibold text-stone-900 dark:text-white">
                  {formatTurkishDate(previewDate)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDate(null)}
                className="rounded-xl p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {previewEntry && previewEntry.status !== 'empty' ? (
              <div className="mt-4 space-y-3">
                {previewEntry.photos[0]?.resolved_url && (
                  <img
                    src={previewEntry.photos[0].resolved_url}
                    alt="Gün fotoğrafı"
                    className="h-44 w-full rounded-2xl object-cover"
                  />
                )}
                {(previewMood || previewEntry.photos.length > 0) && (
                  <div className="flex flex-wrap gap-2">
                    {previewMood && (
                      <span className={`pill-badge ${previewMood.color}`}>
                        {previewMood.emoji} {previewMood.label}
                      </span>
                    )}
                    {previewEntry.photos.length > 0 && (
                      <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
                        <Camera className="h-3 w-3" /> {previewEntry.photos.length} fotoğraf
                      </span>
                    )}
                  </div>
                )}
                {previewEntry.activities.length > 0 && (
                  <div className="space-y-2">
                    {previewEntry.activities.map((act) => {
                      const meta = getActivityRatingMeta(act.rating);
                      return (
                        <div
                          key={act.id}
                          className="flex items-start justify-between gap-3 rounded-2xl bg-amber-50/90 p-3 dark:bg-amber-500/15"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-900 dark:text-amber-100">
                              <Sparkles className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{act.title}</span>
                            </div>
                            {act.location && (
                              <p className="mt-0.5 text-[11px] text-amber-800/80 dark:text-amber-200/80">
                                📍 {act.location}
                              </p>
                            )}
                            {getMemberName(act.author_id) && (
                              <p className="mt-0.5 text-[10px] font-semibold text-amber-900/70 dark:text-amber-200/80">
                                Ekleyen: {getMemberName(act.author_id)}
                              </p>
                            )}
                            {act.review && (
                              <p className="mt-1 text-xs text-stone-700 dark:text-stone-200">
                                {act.review}
                              </p>
                            )}
                          </div>
                          {meta && (
                            <div className="shrink-0 rounded-xl bg-white/85 px-2.5 py-1.5 text-center shadow-sm dark:bg-night-900/70">
                              <div className="text-xl leading-none">{meta.emoji}</div>
                              <div className="mt-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                                {meta.score}/10
                              </div>
                              <div className="text-[9px] font-medium text-stone-500 dark:text-stone-400">
                                {meta.label}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {previewEntry.memories.filter((m) => hasNoteText(m)).length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {previewEntry.memories
                      .filter((m) => hasNoteText(m))
                      .map((m) => (
                        <div
                          key={m.id}
                          className="rounded-2xl bg-white/75 p-3 text-xs dark:bg-night-900/60"
                        >
                          <div className="font-semibold text-lavender-500 dark:text-lavender-300">
                            {m.author_name || 'Biz'}
                          </div>
                          <p className="mt-1 line-clamp-3 leading-relaxed text-stone-600 dark:text-stone-300">
                            {m.best_moment || m.what_we_did || m.message_to_partner || m.special_note}
                          </p>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="my-5 rounded-2xl bg-blush-50/50 p-4 text-center text-sm text-stone-600 dark:bg-white/5 dark:text-stone-300">
                <Heart className="mx-auto mb-2 h-6 w-6 text-blush-300" />
                Bu gün henüz boş bir sayfa. İsterseniz ilk anıyı şimdi ekleyebilirsiniz.
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const date = previewDate;
                setPreviewDate(null);
                navigate('journal', { date });
              }}
              className="btn-primary mt-5 w-full"
            >
              <span>Anı Sayfasını Aç</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
