import React, { useEffect, useState } from 'react';
import { Archive, ArrowRight, Check, Edit3, Film, Plus } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { getTotalDaysInYear } from '../lib/dateUtils';
import { YEAR_SUGGESTION_TITLES } from '../lib/constants';
import type { YearRecord } from '../types';

interface YearStats {
  memories: number;
  photos: number;
  activities: number;
  goalsDone: number;
  goalsTotal: number;
}

export const ArchivePage: React.FC = () => {
  const { couple, years, activeYear, dataVersion, refreshYears, selectYear, navigate, showToast } =
    useUniverse();

  const [statsMap, setStatsMap] = useState<Record<string, YearStats>>({});
  const [editingYearId, setEditingYearId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editClosing, setEditClosing] = useState('');

  // New year modal
  const [newYearOpen, setNewYearOpen] = useState(false);
  const nextSuggestedNum = years.length ? Math.max(...years.map((y) => y.year_number)) + 1 : 2028;
  const [newYearNum, setNewYearNum] = useState(nextSuggestedNum);
  const [newYearTitle, setNewYearTitle] = useState(YEAR_SUGGESTION_TITLES[nextSuggestedNum] || 'Yeni Bir Sayfa');

  useEffect(() => {
    setNewYearNum(nextSuggestedNum);
    setNewYearTitle(YEAR_SUGGESTION_TITLES[nextSuggestedNum] || 'Yeni Bir Sayfa');
  }, [nextSuggestedNum]);

  useEffect(() => {
    if (!couple || !years.length) return;
    let cancelled = false;
    (async () => {
      const [memories, photos, activities, goals] = await Promise.all([
        dataService.listMemoriesForCouple(couple.id),
        dataService.listPhotos(couple.id),
        dataService.listActivities(couple.id),
        dataService.listAllGoals(couple.id),
      ]);
      if (cancelled) return;
      const map: Record<string, YearStats> = {};
      for (const y of years) {
        const yMems = memories.filter((m) => m.year_id === y.id && m.visibility === 'shared');
        const yGoals = goals.filter((g) => g.year_id === y.id);
        map[y.id] = {
          memories: new Set(yMems.map((m) => m.memory_date)).size,
          photos: photos.filter((p) => p.year_id === y.id).length,
          activities: activities.filter((a) => a.year_id === y.id).length,
          goalsDone: yGoals.filter((g) => g.status === 'completed').length,
          goalsTotal: yGoals.length,
        };
      }
      setStatsMap(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [couple, years, dataVersion]);

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple) return;
    try {
      const created = await dataService.createYear(couple.id, Number(newYearNum), newYearTitle.trim());
      await refreshYears();
      setNewYearOpen(false);
      selectYear(created.id, true);
      showToast(`${created.year_number} yılı oluşturuldu! Önceki yıllarınız eksiksiz korundu.`, 'romantic');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Yıl oluşturulamadı.', 'error');
    }
  };

  const handleSaveYearMeta = async (year: YearRecord) => {
    await dataService.updateYear(year.id, {
      title: editTitle.trim() || year.title,
      closing_message: editClosing.trim(),
    });
    setEditingYearId(null);
    await refreshYears();
    showToast('Yıl bilgileri güncellendi.', 'success');
  };

  const handleToggleArchive = async (year: YearRecord) => {
    await dataService.updateYear(year.id, { is_archived: !year.is_archived });
    await refreshYears();
    showToast(
      !year.is_archived
        ? `${year.year_number} yılı arşive kaldırıldı (tüm veriler korundu).`
        : `${year.year_number} yılı yeniden aktif yapıldı.`,
      'info',
    );
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="glass-card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-lavender-500 dark:text-lavender-300">
            Zaman Kapsülü
          </p>
          <h1 className="font-display text-4xl font-semibold text-stone-900 dark:text-white">
            Geçmiş Yıllarımız
          </h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            Her yıl birbirinden bağımsız saklanır. Yeni yıl başlattığınızda geçmiş yıllar asla silinmez.
          </p>
        </div>

        <button type="button" onClick={() => setNewYearOpen(true)} className="btn-primary shrink-0">
          <Plus className="h-4 w-4" />
          Yeni Yıl Başlat ({nextSuggestedNum})
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {years.map((year) => {
          const st = statsMap[year.id] || { memories: 0, photos: 0, activities: 0, goalsDone: 0, goalsTotal: 0 };
          const totalDays = getTotalDaysInYear(year.year_number);
          const isCurrent = activeYear?.id === year.id;
          const isEditing = editingYearId === year.id;

          return (
            <div
              key={year.id}
              className={`glass-card p-6 transition ${
                isCurrent ? 'ring-2 ring-blush-300 dark:ring-lavender-400/60' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-4xl font-bold text-stone-900 dark:text-white">
                    {year.year_number}
                  </span>
                  <span
                    className={`pill-badge ${
                      year.is_archived
                        ? 'bg-stone-200 text-stone-700 dark:bg-white/10 dark:text-stone-300'
                        : 'bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200'
                    }`}
                  >
                    {year.is_archived ? 'Arşivlendi' : isCurrent ? 'Seçili Yıl' : 'Aktif'}
                  </span>
                  <span className="text-[11px] text-stone-400">
                    {totalDays} gün {totalDays === 366 ? '(Artık Yıl)' : ''}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingYearId(isEditing ? null : year.id);
                    setEditTitle(year.title);
                    setEditClosing(year.closing_message || '');
                  }}
                  className="btn-ghost p-2"
                  title="Başlığı düzenle"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              </div>

              {isEditing ? (
                <div className="mt-3 space-y-2.5">
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Yıl başlığı"
                    className="glass-input py-2 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={editClosing}
                    onChange={(e) => setEditClosing(e.target.value)}
                    placeholder="Yıl sonu filmi kapanış mesajı..."
                    className="glass-input py-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setEditingYearId(null)} className="btn-secondary py-1.5 text-xs">
                      İptal
                    </button>
                    <button type="button" onClick={() => handleSaveYearMeta(year)} className="btn-primary py-1.5 text-xs">
                      <Check className="h-3.5 w-3.5" /> Kaydet
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1 font-display text-2xl italic text-stone-600 dark:text-stone-300">
                  {year.title}
                </p>
              )}

              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Anı', value: st.memories },
                  { label: 'Fotoğraf', value: st.photos },
                  { label: 'Aktivite', value: st.activities },
                  { label: 'Hedef', value: `${st.goalsDone}/${st.goalsTotal}` },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl bg-white/65 py-2 dark:bg-night-900/50">
                    <div className="font-display text-xl font-bold text-stone-900 dark:text-white">{s.value}</div>
                    <div className="text-[10px] font-medium text-stone-500 dark:text-stone-400">{s.label}</div>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-200/60 pt-4 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    selectYear(year.id, true);
                    navigate('calendar');
                  }}
                  className="btn-primary text-xs"
                >
                  Bu Yıla Geç <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    selectYear(year.id, false);
                    navigate('movie');
                  }}
                  className="btn-secondary text-xs"
                >
                  <Film className="h-3.5 w-3.5" />
                  Filmini İzle
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleArchive(year)}
                  className="btn-ghost ml-auto text-xs"
                >
                  <Archive className="h-3.5 w-3.5" />
                  {year.is_archived ? 'Arşivden Çıkar' : 'Arşivle'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create New Year Modal */}
      {newYearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-sm"
          onClick={() => setNewYearOpen(false)}
        >
          <form
            onSubmit={handleCreateYear}
            onClick={(e) => e.stopPropagation()}
            className="glass-card animate-fade-up w-full max-w-md space-y-4 p-6"
          >
            <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-white">
              Yeni Yıl Başlat
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Yeni yıl tamamen bağımsız bir takvim ve hedef listesi oluşturur. Geçmiş yılların anıları, fotoğrafları ve filmleri korunur.
            </p>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Yıl</label>
              <input
                type="number"
                required
                min={2020}
                max={2100}
                value={newYearNum}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setNewYearNum(val);
                  if (YEAR_SUGGESTION_TITLES[val]) setNewYearTitle(YEAR_SUGGESTION_TITLES[val]);
                }}
                className="glass-input"
              />
              <p className="mt-1 text-[11px] text-lavender-500">
                Bu yılda gerçek takvime göre {getTotalDaysInYear(Number(newYearNum) || 2028)} gün oluşturulacak.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                Yıl Başlığı
              </label>
              <input
                required
                value={newYearTitle}
                onChange={(e) => setNewYearTitle(e.target.value)}
                placeholder="Örn. Yeni Bir Sayfa"
                className="glass-input"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewYearOpen(false)} className="btn-secondary">
                Vazgeç
              </button>
              <button type="submit" className="btn-primary">
                Yılı Oluştur
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
