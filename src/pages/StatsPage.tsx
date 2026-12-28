import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Camera,
  Flame,
  Heart,
  Mic,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { ACTIVITY_RATINGS, getActivityRatingMeta, MOODS } from '../lib/constants';
import {
  addDaysIso,
  formatShortDate,
  getMonthIndexFromIso,
  MONTH_NAMES_TR,
  trPossessive,
} from '../lib/dateUtils';
import type { Activity, DailyMemory, MemoryPhoto, VoiceNote, YearlyGoal } from '../types';

function hasMemoryContent(m: DailyMemory): boolean {
  return Boolean(
    m.what_we_did.trim() ||
      m.how_it_went.trim() ||
      m.best_moment.trim() ||
      m.message_to_partner.trim() ||
      m.special_note.trim() ||
      m.mood ||
      m.song_of_day.trim() ||
      m.word_of_day.trim() ||
      m.unforgettable_detail.trim(),
  );
}

function computeLongestStreak(sortedUniqueDates: string[]): number {
  if (!sortedUniqueDates.length) return 0;
  let maxStreak = 1;
  let current = 1;
  for (let i = 1; i < sortedUniqueDates.length; i += 1) {
    if (addDaysIso(sortedUniqueDates[i - 1], 1) === sortedUniqueDates[i]) {
      current += 1;
      if (current > maxStreak) maxStreak = current;
    } else {
      current = 1;
    }
  }
  return maxStreak;
}

export const StatsPage: React.FC = () => {
  const { couple, members, years, activeYear, dataVersion, navigate } = useUniverse();

  const [scope, setScope] = useState<string>(activeYear?.id || 'all');
  const [memories, setMemories] = useState<DailyMemory[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [photos, setPhotos] = useState<MemoryPhoto[]>([]);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNote[]>([]);
  const [goals, setGoals] = useState<YearlyGoal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!couple) return;
    let cancelled = false;
    setLoading(true);
    const yearId = scope === 'all' ? undefined : scope;
    (async () => {
      const [m, a, p, v, g] = await Promise.all([
        yearId
          ? dataService.listMemoriesForYear(couple.id, yearId)
          : dataService.listMemoriesForCouple(couple.id),
        dataService.listActivities(couple.id, yearId),
        dataService.listPhotos(couple.id, yearId),
        dataService.listVoiceNotes(couple.id, yearId),
        yearId ? dataService.listGoals(couple.id, yearId) : dataService.listAllGoals(couple.id),
      ]);
      if (cancelled) return;
      setMemories(m.filter((item) => item.visibility === 'shared' && hasMemoryContent(item)));
      setActivities(a);
      setPhotos(p);
      setVoiceNotes(v);
      setGoals(g);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [couple, scope, dataVersion]);

  const partner1 = members[0] || { user_id: 'p1', display_name: 'Taha', avatar_color: '#B09AE9' };
  const partner2 = members[1] || { user_id: 'p2', display_name: 'Asude', avatar_color: '#E593B0' };

  const stats = useMemo(() => {
    const dayAuthors = new Map<string, Set<string>>();
    const allDates = new Set<string>();
    const monthDays = Array.from({ length: 12 }, () => new Set<string>());
    const wordCounts = new Map<string, number>();

    memories.forEach((m) => {
      allDates.add(m.memory_date);
      monthDays[getMonthIndexFromIso(m.memory_date)].add(m.memory_date);
      const set = dayAuthors.get(m.memory_date) || new Set<string>();
      set.add(m.author_id);
      dayAuthors.set(m.memory_date, set);

      const word = m.word_of_day.trim();
      if (word) {
        const key = word.toLocaleLowerCase('tr-TR');
        wordCounts.set(key, (wordCounts.get(key) || 0) + 1);
      }
    });

    activities.forEach((a) => {
      allDates.add(a.memory_date);
      monthDays[getMonthIndexFromIso(a.memory_date)].add(a.memory_date);
    });
    photos.forEach((p) => {
      allDates.add(p.memory_date);
      monthDays[getMonthIndexFromIso(p.memory_date)].add(p.memory_date);
    });
    voiceNotes.forEach((v) => {
      allDates.add(v.memory_date);
      monthDays[getMonthIndexFromIso(v.memory_date)].add(v.memory_date);
    });

    const sortedDates = Array.from(allDates).sort((a, b) => a.localeCompare(b));
    const bothDays = Array.from(dayAuthors.values()).filter((s) => s.size >= 2).length;
    const harmonyPct = sortedDates.length ? Math.round((bothDays / sortedDates.length) * 100) : 0;
    const longestStreak = computeLongestStreak(sortedDates);

    const ratedActs = activities.filter((a) => typeof a.rating === 'number');
    const avgRating = ratedActs.length
      ? ratedActs.reduce((sum, a) => sum + (a.rating || 0), 0) / ratedActs.length
      : null;

    const ratingDist = new Map<number, number>();
    ratedActs.forEach((a) => {
      const score = Math.min(10, Math.max(1, Math.round(a.rating || 1)));
      ratingDist.set(score, (ratingDist.get(score) || 0) + 1);
    });

    const topActivities = [...ratedActs]
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 3);

    const monthlyCounts = monthDays.map((s) => s.size);
    const maxMonthCount = Math.max(1, ...monthlyCounts);
    const busiestMonthIdx = monthlyCounts.reduce(
      (bestIdx, count, idx) => (count > monthlyCounts[bestIdx] ? idx : bestIdx),
      0,
    );

    const getPartnerMoods = (memberId: string, memberName: string) => {
      const map = new Map<string, number>();
      memories
        .filter(
          (m) =>
            m.mood &&
            (m.author_id === memberId ||
              m.author_name.toLowerCase() === memberName.toLowerCase()),
        )
        .forEach((m) => map.set(m.mood, (map.get(m.mood) || 0) + 1));

      return Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([moodId, count]) => ({
          mood: MOODS.find((x) => x.id === moodId),
          count,
        }))
        .filter((x) => Boolean(x.mood));
    };

    const words = Array.from(wordCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);

    return {
      totalDays: sortedDates.length,
      bothDays,
      harmonyPct,
      longestStreak,
      avgRating,
      avgRatingMeta: getActivityRatingMeta(avgRating),
      ratingDist,
      topActivities,
      monthlyCounts,
      maxMonthCount,
      busiestMonthIdx: monthlyCounts[busiestMonthIdx] > 0 ? busiestMonthIdx : null,
      p1Moods: getPartnerMoods(partner1.user_id, partner1.display_name),
      p2Moods: getPartnerMoods(partner2.user_id, partner2.display_name),
      words,
      goalsDone: goals.filter((g) => g.status === 'completed').length,
      goalsTotal: goals.length,
    };
  }, [memories, activities, photos, voiceNotes, goals, partner1, partner2]);

  const scopeLabel =
    scope === 'all'
      ? 'Tüm Yıllar'
      : String(years.find((y) => y.id === scope)?.year_number || activeYear?.year_number || 2027);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="glass-card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300">
            İkimizin Uyumu &amp; Mini Wrapped
          </p>
          <h1 className="font-display text-4xl font-semibold text-stone-900 dark:text-white">
            İstatistiklerimiz
          </h1>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {scopeLabel} için yalnızca gerçekten kaydettiğiniz anılar, sesli notlar ve aktiviteler analiz edilir.
          </p>
        </div>

        <select
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          className="rounded-2xl border border-stone-200/80 bg-white/80 px-4 py-2.5 text-xs font-semibold text-stone-800 outline-none dark:border-white/10 dark:bg-night-900/70 dark:text-stone-100"
        >
          {years.map((y) => (
            <option key={y.id} value={y.id}>
              {y.year_number} — {y.title}
            </option>
          ))}
          <option value="all">Tüm Yıllar</option>
        </select>
      </div>

      {loading ? (
        <div className="glass-card p-16 text-center text-sm text-stone-500">İstatistikler hesaplanıyor...</div>
      ) : stats.totalDays === 0 ? (
        <div className="glass-card p-12 text-center">
          <BarChart3 className="mx-auto mb-3 h-10 w-10 text-lavender-400" />
          <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-white">
            Henüz analiz edilecek anı yok
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-300">
            Günlük not, aktivite veya sesli not eklediğinizde uyum oranınız, ruh hâli karşılaştırmanız ve aylık ritminiz burada oluşacak.
          </p>
          <button type="button" onClick={() => navigate('journal')} className="btn-primary mt-5">
            Anı Defterine Git
          </button>
        </div>
      ) : (
        <>
          {/* 4 Headline KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="glass-card p-5">
              <CalendarDays className="mb-2 h-5 w-5 text-lavender-500 dark:text-lavender-300" />
              <div className="font-display text-4xl font-bold text-stone-900 dark:text-white">
                {stats.totalDays}
              </div>
              <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                Kaydedilen Gün
              </div>
            </div>

            <div className="glass-card p-5">
              <Heart className="mb-2 h-5 w-5 fill-blush-400 text-blush-400" />
              <div className="font-display text-4xl font-bold text-stone-900 dark:text-white">
                %{stats.harmonyPct}
              </div>
              <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                İki Kalp Uyumu ({stats.bothDays} gün birlikte)
              </div>
            </div>

            <div className="glass-card p-5">
              <Flame className="mb-2 h-5 w-5 text-amber-500" />
              <div className="font-display text-4xl font-bold text-stone-900 dark:text-white">
                {stats.longestStreak}
              </div>
              <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                En Uzun Yazma Serisi (gün)
              </div>
            </div>

            <div className="glass-card p-5">
              <Sparkles className="mb-2 h-5 w-5 text-blush-500 dark:text-blush-300" />
              <div className="flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold text-stone-900 dark:text-white">
                  {stats.avgRating !== null ? stats.avgRating.toFixed(1) : '—'}
                </span>
                {stats.avgRatingMeta && <span className="text-2xl">{stats.avgRatingMeta.emoji}</span>}
              </div>
              <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                Ortalama Aktivite Derecesi
              </div>
            </div>
          </div>

          {/* Taha vs Asude Mood Comparison */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[
              { partner: partner1, moods: stats.p1Moods, bar: 'from-lavender-400 to-indigo-400', tint: 'text-lavender-500 dark:text-lavender-300' },
              { partner: partner2, moods: stats.p2Moods, bar: 'from-blush-400 to-pink-400', tint: 'text-blush-500 dark:text-blush-300' },
            ].map(({ partner, moods, bar, tint }) => {
              const maxCount = Math.max(1, ...moods.map((m) => m.count));
              return (
                <div key={partner.user_id} className="glass-card p-6">
                  <div className="mb-4 flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-2xl font-display text-lg font-bold text-white shadow-sm"
                      style={{ backgroundColor: partner.avatar_color }}
                    >
                      {partner.display_name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
                        {trPossessive(partner.display_name)} Ruh Hâlleri
                      </h2>
                      <p className={`text-[11px] font-semibold ${tint}`}>
                        En sık seçilen duygular
                      </p>
                    </div>
                  </div>

                  {moods.length ? (
                    <div className="space-y-3">
                      {moods.map((item) => (
                        <div key={item.mood!.id}>
                          <div className="mb-1 flex items-center justify-between text-xs font-medium">
                            <span className="text-stone-700 dark:text-stone-200">
                              {item.mood!.emoji} {item.mood!.label}
                            </span>
                            <span className="font-semibold text-stone-500 dark:text-stone-400">
                              {item.count} gün
                            </span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-stone-200/70 dark:bg-white/10">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${bar} transition-all duration-700`}
                              style={{ width: `${Math.round((item.count / maxCount) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="py-6 text-center text-xs text-stone-500">
                      {partner.display_name} henüz ruh hâli seçmemiş.
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* 12-Month Rhythm Chart */}
          <div className="glass-card p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
                  Aylık Anı Ritmimiz
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Her ay kaydedilen toplam anı günü sayısı
                </p>
              </div>
              {stats.busiestMonthIdx !== null && (
                <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
                  <Trophy className="h-3.5 w-3.5" />
                  En dolu ayımız: {MONTH_NAMES_TR[stats.busiestMonthIdx]} ({stats.monthlyCounts[stats.busiestMonthIdx]} gün)
                </span>
              )}
            </div>

            <div className="grid grid-cols-12 items-end gap-1.5 sm:gap-3" style={{ height: 156 }}>
              {MONTH_NAMES_TR.map((mName, idx) => {
                const count = stats.monthlyCounts[idx];
                const pct = count > 0 ? Math.max(12, Math.round((count / stats.maxMonthCount) * 100)) : 4;
                const isBest = idx === stats.busiestMonthIdx;
                return (
                  <div key={mName} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400">
                      {count > 0 ? count : ''}
                    </span>
                    <div
                      title={`${mName}: ${count} gün`}
                      className={`w-full rounded-t-xl transition-all duration-500 ${
                        count === 0
                          ? 'bg-stone-200/50 dark:bg-white/10'
                          : isBest
                            ? 'bg-gradient-to-t from-blush-400 to-lavender-400 shadow-sm'
                            : 'bg-gradient-to-t from-lavender-300/85 to-blush-200/85 dark:from-lavender-500/60 dark:to-blush-400/60'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                    <span className="text-[10px] font-semibold text-stone-500 dark:text-stone-400">
                      {mName.slice(0, 3)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Activity Ratings Distribution + Top Activities + Extras */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="glass-card p-6">
              <h2 className="mb-4 font-display text-2xl font-semibold text-stone-900 dark:text-white">
                Aktivite Dereceleri Dağılımı
              </h2>
              <div className="grid grid-cols-5 gap-2">
                {[...ACTIVITY_RATINGS].reverse().map((r) => {
                  const cnt = stats.ratingDist.get(r.score) || 0;
                  return (
                    <div
                      key={r.score}
                      title={`${r.score}/10 — ${r.label}`}
                      className={`rounded-2xl p-2.5 text-center transition ${
                        cnt > 0
                          ? 'bg-amber-50/90 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:ring-amber-400/30'
                          : 'bg-white/50 opacity-50 dark:bg-white/5'
                      }`}
                    >
                      <div className="text-xl leading-none">{r.emoji}</div>
                      <div className="mt-1 text-xs font-bold text-stone-800 dark:text-stone-100">{cnt}</div>
                      <div className="text-[9px] font-medium text-stone-500 dark:text-stone-400">{r.score} puan</div>
                    </div>
                  );
                })}
              </div>

              {stats.topActivities.length > 0 && (
                <div className="mt-5 space-y-2 border-t border-stone-200/60 pt-4 dark:border-white/10">
                  <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Zirvedeki Aktiviteler
                  </div>
                  {stats.topActivities.map((act) => {
                    const meta = getActivityRatingMeta(act.rating);
                    return (
                      <div
                        key={act.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-white/65 px-3.5 py-2.5 text-xs dark:bg-night-900/50"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-stone-800 dark:text-stone-100">{act.title}</div>
                          <div className="text-[11px] text-stone-500">{formatShortDate(act.activity_date)}</div>
                        </div>
                        <span className="shrink-0 font-bold text-amber-700 dark:text-amber-200">
                          {meta ? `${meta.emoji} ${meta.score}/10` : `${act.rating}/10`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="glass-card flex flex-col justify-between gap-5 p-6">
              <div>
                <h2 className="mb-3 font-display text-2xl font-semibold text-stone-900 dark:text-white">
                  Arşiv Özeti
                </h2>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl bg-white/70 py-3 dark:bg-night-900/50">
                    <Camera className="mx-auto mb-1 h-4 w-4 text-blush-400" />
                    <div className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                      {photos.length}
                    </div>
                    <div className="text-[10px] font-medium text-stone-500">Fotoğraf</div>
                  </div>
                  <div className="rounded-2xl bg-white/70 py-3 dark:bg-night-900/50">
                    <Mic className="mx-auto mb-1 h-4 w-4 text-lavender-500" />
                    <div className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                      {voiceNotes.length}
                    </div>
                    <div className="text-[10px] font-medium text-stone-500">Sesli Anı</div>
                  </div>
                  <div className="rounded-2xl bg-white/70 py-3 dark:bg-night-900/50">
                    <Trophy className="mx-auto mb-1 h-4 w-4 text-emerald-500" />
                    <div className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                      {stats.goalsDone}/{stats.goalsTotal}
                    </div>
                    <div className="text-[10px] font-medium text-stone-500">Hedef</div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Biriktirdiğimiz Günün Kelimeleri
                </h3>
                {stats.words.length ? (
                  <div className="flex flex-wrap gap-2">
                    {stats.words.map(([word, cnt]) => (
                      <span
                        key={word}
                        className="rounded-full bg-gradient-to-r from-lavender-100 to-blush-100 px-3 py-1 text-xs font-semibold text-stone-700 dark:from-lavender-500/25 dark:to-blush-500/25 dark:text-stone-100"
                      >
                        {word} {cnt > 1 ? `×${cnt}` : ''}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Günlük → Detaylar sekmesinden günün kelimelerini eklediğinizde burada bir kelime bulutu oluşacak.
                  </p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
