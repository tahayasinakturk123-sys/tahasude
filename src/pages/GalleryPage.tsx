import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  Heart,
  Images,
  LayoutGrid,
  Play,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  formatShortDate,
  formatTurkishDate,
  getTodayIso,
  getYearFromIso,
} from '../lib/dateUtils';
import { getActivityRatingMeta, YEAR_SUGGESTION_TITLES } from '../lib/constants';
import { processImageFile } from '../lib/imageUtils';
import { Lightbox } from '../components/Lightbox';
import type { Activity, MemoryPhoto } from '../types';

interface DayGroup {
  date: string;
  items: Array<{ photo: MemoryPhoto; globalIndex: number }>;
  dayActivities: Activity[];
}

export const GalleryPage: React.FC = () => {
  const {
    couple,
    years,
    activeYear,
    dataVersion,
    bumpDataVersion,
    refreshYears,
    navigate,
    showToast,
    getMemberName,
  } = useUniverse();

  const [photos, setPhotos] = useState<MemoryPhoto[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [viewMode, setViewMode] = useState<'days' | 'masonry'>('days');
  const [lightboxState, setLightboxState] = useState<{ index: number; slideshow: boolean } | null>(null);

  // Direct gallery upload state
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [uploadDate, setUploadDate] = useState<string>(() => {
    const today = getTodayIso();
    const todayYear = getYearFromIso(today);
    if (years.some((y) => y.year_number === todayYear)) return today;
    return `${activeYear?.year_number || 2027}-01-01`;
  });
  const [uploadCaption, setUploadCaption] = useState('');
  const [optimizePhotos, setOptimizePhotos] = useState(true);
  const [uploading, setUploading] = useState(false);
  const panelFileInputRef = useRef<HTMLInputElement>(null);
  const quickFileInputRef = useRef<HTMLInputElement>(null);
  const quickTargetDateRef = useRef<string>(uploadDate);

  useEffect(() => {
    if (!couple) return;
    let cancelled = false;
    (async () => {
      const [p, a] = await Promise.all([
        dataService.listPhotos(couple.id),
        dataService.listActivities(couple.id),
      ]);
      if (cancelled) return;
      setPhotos(p);
      setActivities(a);
    })();
    return () => {
      cancelled = true;
    };
  }, [couple, dataVersion]);

  const filtered = useMemo(() => {
    const list = photos.filter((p) => {
      if (onlyFavorites && !p.is_favorite) return false;
      if (yearFilter !== 'all' && p.year_id !== yearFilter) return false;
      if (activityFilter === 'with_activity' && !p.activity_id) return false;
      if (activityFilter !== 'all' && activityFilter !== 'with_activity' && p.activity_id !== activityFilter) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) =>
      sortOrder === 'desc'
        ? b.memory_date.localeCompare(a.memory_date) || b.created_at.localeCompare(a.created_at)
        : a.memory_date.localeCompare(b.memory_date) || a.created_at.localeCompare(b.created_at),
    );
  }, [photos, onlyFavorites, yearFilter, activityFilter, sortOrder]);

  const dayGroups = useMemo<DayGroup[]>(() => {
    const map = new Map<string, Array<{ photo: MemoryPhoto; globalIndex: number }>>();
    filtered.forEach((photo, globalIndex) => {
      const arr = map.get(photo.memory_date) || [];
      arr.push({ photo, globalIndex });
      map.set(photo.memory_date, arr);
    });

    return Array.from(map.entries()).map(([date, items]) => ({
      date,
      items,
      dayActivities: activities.filter((a) => a.memory_date === date),
    }));
  }, [filtered, activities]);

  const favoriteCount = photos.filter((p) => p.is_favorite).length;
  const totalDaysCount = useMemo(
    () => new Set(photos.map((p) => p.memory_date)).size,
    [photos],
  );

  const ensureYearForDate = async (dateIso: string): Promise<string | null> => {
    if (!couple) return null;
    const yearNum = getYearFromIso(dateIso);
    const existing = years.find((y) => y.year_number === yearNum);
    if (existing) return existing.id;

    const created = await dataService.createYear(
      couple.id,
      yearNum,
      YEAR_SUGGESTION_TITLES[yearNum] || 'Yeni Bir Yıl, Yeni Anılar',
    );
    await refreshYears();
    return created.id;
  };

  const handleUploadFiles = async (fileList: FileList | null, targetDate: string, captionText = '') => {
    if (!fileList?.length || !couple) return;
    setUploading(true);
    try {
      const yearId = await ensureYearForDate(targetDate);
      if (!yearId) return;
      const dayAct = activities.find((a) => a.memory_date === targetDate);
      const uploaded: MemoryPhoto[] = [];

      for (const file of Array.from(fileList)) {
        if (!file.type.startsWith('image/')) continue;
        const processed = await processImageFile(file, optimizePhotos);
        const photo = await dataService.uploadPhoto({
          couple_id: couple.id,
          year_id: yearId,
          memory_date: targetDate,
          activity_id: dayAct?.id || null,
          blob: processed.blob,
          extension: processed.extension,
          mimeType: processed.mimeType,
          caption: captionText.trim(),
          width: processed.width,
          height: processed.height,
        });
        uploaded.push(photo);
      }

      if (uploaded.length) {
        setPhotos((prev) => [...uploaded, ...prev]);
        setUploadCaption('');
        setUploadPanelOpen(false);
        bumpDataVersion();
        showToast(
          `${formatShortDate(targetDate)} tarihine ${uploaded.length} fotoğraf eklendi!`,
          'romantic',
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Fotoğraf yüklenemedi.', 'error');
    } finally {
      setUploading(false);
      if (panelFileInputRef.current) panelFileInputRef.current.value = '';
      if (quickFileInputRef.current) quickFileInputRef.current.value = '';
    }
  };

  const handleQuickAddToDay = (dateIso: string) => {
    quickTargetDateRef.current = dateIso;
    quickFileInputRef.current?.click();
  };

  const handleToggleFav = async (photo: MemoryPhoto) => {
    const updated = await dataService.updatePhoto(photo.id, { is_favorite: !photo.is_favorite });
    setPhotos((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    bumpDataVersion();
  };

  const handleUpdateCaption = async (photo: MemoryPhoto, caption: string) => {
    const updated = await dataService.updatePhoto(photo.id, { caption });
    setPhotos((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    bumpDataVersion();
    showToast('Fotoğraf açıklaması kaydedildi.', 'success');
  };

  const handleDelete = async (photo: MemoryPhoto) => {
    await dataService.deletePhoto(photo);
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    bumpDataVersion();
    showToast('Fotoğraf silindi.', 'info');
  };

  return (
    <div className="space-y-4 animate-fade-up sm:space-y-6">
      {/* Hidden quick upload input targeted to any day group header */}
      <input
        ref={quickFileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleUploadFiles(e.target.files, quickTargetDateRef.current)}
      />

      {/* Header & Controls */}
      <div className="glass-card p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300 sm:text-xs">
              Birlikte Biriktirdiğimiz Kareler
            </p>
            <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-white sm:text-4xl">
              Fotoğraf Galerisi
            </h1>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              {totalDaysCount} gün · {photos.length} kare · {favoriteCount} favori
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setUploadPanelOpen((o) => !o)}
              className="btn-primary text-xs"
            >
              {uploadPanelOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {uploadPanelOpen ? 'Kapat' : 'Fotoğraf Ekle'}
            </button>
            {filtered.length > 0 && (
              <button
                type="button"
                onClick={() => setLightboxState({ index: 0, slideshow: true })}
                className="btn-secondary text-xs"
              >
                <Play className="h-4 w-4 text-lavender-500 dark:text-lavender-300" />
                Slayt
              </button>
            )}
          </div>
        </div>

        {/* Direct Date-Based Upload Drawer */}
        {uploadPanelOpen && (
          <div className="mt-4 animate-fade-up space-y-3 rounded-2xl border border-blush-200/70 bg-blush-50/45 p-4 dark:border-white/10 dark:bg-night-900/55">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                  Hangi güne eklensin?
                </label>
                <input
                  type="date"
                  value={uploadDate}
                  onChange={(e) => e.target.value && setUploadDate(e.target.value)}
                  className="glass-input py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                  Açıklama (isteğe bağlı)
                </label>
                <input
                  type="text"
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Örn. Kahve molamız..."
                  className="glass-input py-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-600 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={optimizePhotos}
                  onChange={(e) => setOptimizePhotos(e.target.checked)}
                  className="accent-blush-500"
                />
                Boyutu optimize et (daha az yer kaplar)
              </label>

              <button
                type="button"
                disabled={uploading}
                onClick={() => panelFileInputRef.current?.click()}
                className="btn-primary text-xs"
              >
                <Upload className="h-4 w-4" />
                {uploading ? 'Yükleniyor...' : 'Fotoğrafları Seç ve Kaydet'}
              </button>
              <input
                ref={panelFileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleUploadFiles(e.target.files, uploadDate, uploadCaption)}
              />
            </div>
          </div>
        )}

        {/* Single-Row Scrollable Filter & View Switcher Rail */}
        <div className="no-scrollbar mt-4 flex flex-nowrap items-center gap-2 overflow-x-auto border-t border-stone-200/60 pt-3.5 dark:border-white/10 sm:flex-wrap sm:overflow-visible">
          {/* View Mode: Gün Gün vs Kolaj */}
          <div className="inline-flex shrink-0 rounded-2xl bg-white/75 p-0.5 dark:bg-night-900/70">
            <button
              type="button"
              onClick={() => setViewMode('days')}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'days'
                  ? 'bg-gradient-to-r from-lavender-400 to-blush-400 text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-300'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Gün Gün
            </button>
            <button
              type="button"
              onClick={() => setViewMode('masonry')}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'masonry'
                  ? 'bg-gradient-to-r from-lavender-400 to-blush-400 text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-300'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Kolaj
            </button>
          </div>

          <button
            type="button"
            onClick={() => setOnlyFavorites(false)}
            className={`shrink-0 whitespace-nowrap rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
              !onlyFavorites
                ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                : 'bg-white/70 text-stone-600 dark:bg-night-900/60 dark:text-stone-300'
            }`}
          >
            Tümü ({photos.length})
          </button>
          <button
            type="button"
            onClick={() => setOnlyFavorites(true)}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
              onlyFavorites
                ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                : 'bg-white/70 text-stone-600 dark:bg-night-900/60 dark:text-stone-300'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            Favoriler ({favoriteCount})
          </button>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="shrink-0 rounded-2xl border border-stone-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-stone-700 outline-none dark:border-white/10 dark:bg-night-900/70 dark:text-stone-200"
          >
            <option value="all">Tüm Yıllar</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>{y.year_number}</option>
            ))}
          </select>

          <select
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value)}
            className="shrink-0 rounded-2xl border border-stone-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-stone-700 outline-none dark:border-white/10 dark:bg-night-900/70 dark:text-stone-200"
          >
            <option value="all">Tüm Fotoğraflar</option>
            <option value="with_activity">Sadece Aktiviteler</option>
            {activities.map((a) => (
              <option key={a.id} value={a.id}>{a.title}</option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'desc' | 'asc')}
            className="shrink-0 rounded-2xl border border-stone-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-stone-700 outline-none dark:border-white/10 dark:bg-night-900/70 dark:text-stone-200"
          >
            <option value="desc">Yeniden Eskiye</option>
            <option value="asc">Eskiden Yeniye</option>
          </select>
        </div>
      </div>

      {/* Gallery Content */}
      {filtered.length ? (
        viewMode === 'days' ? (
          <div className="space-y-5">
            {dayGroups.map((group) => {
              const firstAct = group.dayActivities[0];
              const actMeta = firstAct ? getActivityRatingMeta(firstAct.rating) : null;
              return (
                <section key={group.date} className="glass-card p-3.5 sm:p-5">
                  {/* Day Header like native phone gallery */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-0.5">
                    <div className="min-w-0">
                      <h2 className="font-display text-xl font-bold leading-tight text-stone-900 dark:text-white sm:text-2xl">
                        {formatTurkishDate(group.date)}
                      </h2>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                        <span>{group.items.length} kare</span>
                        {firstAct && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                            {actMeta ? actMeta.emoji : '✨'} {firstAct.title}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickAddToDay(group.date)}
                        disabled={uploading}
                        className="inline-flex items-center gap-1 rounded-xl bg-blush-100/90 px-2.5 py-1.5 text-[11px] font-semibold text-blush-500 transition hover:bg-blush-200 dark:bg-blush-500/20 dark:text-blush-200"
                        title="Bu güne fotoğraf ekle"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Ekle
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('journal', { date: group.date })}
                        className="inline-flex items-center gap-1 rounded-xl bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-lavender-500 transition hover:bg-lavender-100 dark:bg-white/10 dark:text-lavender-200"
                        title="Bu günün notlarına git"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        Günlük
                      </button>
                    </div>
                  </div>

                  {/* Clean Phone-Style Square Grid */}
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2.5 lg:grid-cols-5">
                    {group.items.map(({ photo, globalIndex }) => (
                      <div
                        key={photo.id}
                        className="group relative aspect-square overflow-hidden rounded-xl bg-stone-100 dark:bg-night-900 sm:rounded-2xl"
                      >
                        <img
                          src={photo.resolved_url}
                          alt={photo.caption || 'Anı karesi'}
                          loading="lazy"
                          decoding="async"
                          onClick={() => setLightboxState({ index: globalIndex, slideshow: false })}
                          className="h-full w-full cursor-pointer object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFav(photo);
                          }}
                          className={`absolute right-1.5 top-1.5 rounded-full p-1.5 transition-transform active:scale-90 ${
                            photo.is_favorite
                              ? 'bg-blush-500 text-white shadow'
                              : 'bg-black/55 text-white hover:bg-black/70'
                          }`}
                          aria-label="Favori değiştir"
                        >
                          <Heart className={`h-3 w-3 ${photo.is_favorite ? 'fill-current' : ''}`} />
                        </button>
                        {getMemberName(photo.uploaded_by) && (
                          <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">
                            {getMemberName(photo.uploaded_by)}
                          </span>
                        )}
                        {photo.caption && (
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-5 text-[10px] text-white">
                            {photo.caption}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="masonry-grid">
            {filtered.map((photo, idx) => (
              <div
                key={photo.id}
                className="masonry-item group glass-card relative overflow-hidden p-2 transition-transform duration-200 hover:shadow-soft"
              >
                <div className="relative overflow-hidden rounded-2xl bg-stone-100 dark:bg-night-900">
                  <img
                    src={photo.resolved_url}
                    alt={photo.caption || 'Anı karesi'}
                    loading="lazy"
                    decoding="async"
                    onClick={() => setLightboxState({ index: idx, slideshow: false })}
                    className="w-full cursor-pointer object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <button
                    type="button"
                    onClick={() => handleToggleFav(photo)}
                    className={`absolute right-2.5 top-2.5 rounded-full p-2 transition-transform active:scale-90 ${
                      photo.is_favorite
                        ? 'bg-blush-500 text-white shadow'
                        : 'bg-black/55 text-white hover:bg-black/70'
                    }`}
                    aria-label="Favori değiştir"
                  >
                    <Heart className={`h-3.5 w-3.5 ${photo.is_favorite ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 px-1.5 pb-1 pt-2.5">
                  <div className="min-w-0">
                    {photo.caption && (
                      <p className="truncate text-xs font-medium text-stone-800 dark:text-stone-100">
                        {photo.caption}
                      </p>
                    )}
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {formatShortDate(photo.memory_date)}
                      {getMemberName(photo.uploaded_by) ? ` • ${getMemberName(photo.uploaded_by)}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('journal', { date: photo.memory_date })}
                    className="shrink-0 rounded-xl p-1.5 text-lavender-500 transition hover:bg-lavender-100 dark:text-lavender-300 dark:hover:bg-white/10"
                    title="Bu güne git"
                  >
                    <Calendar className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="glass-card p-10 text-center sm:p-12">
          <Images className="mx-auto mb-3 h-10 w-10 text-blush-300" />
          <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
            {onlyFavorites ? 'Henüz favori kare seçilmedi' : 'Galeride henüz fotoğraf yok'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-stone-500 dark:text-stone-400">
            Doğrudan yukarıdan tarih seçerek fotoğraf ekleyebilir veya Anı Defterinden günlerinize fotoğraf yükleyebilirsiniz.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setUploadPanelOpen(true)}
              className="btn-primary text-xs"
            >
              <Plus className="h-4 w-4" /> Fotoğraf Ekle
            </button>
            <button type="button" onClick={() => navigate('journal')} className="btn-secondary text-xs">
              Anı Defterine Git
            </button>
          </div>
        </div>
      )}

      {lightboxState && (
        <Lightbox
          photos={filtered}
          initialIndex={lightboxState.index}
          startSlideshow={lightboxState.slideshow}
          onClose={() => setLightboxState(null)}
          onToggleFavorite={handleToggleFav}
          onUpdateCaption={handleUpdateCaption}
          onDelete={handleDelete}
          onGoToDate={(date) => navigate('journal', { date })}
          getUploaderName={(uid) => getMemberName(uid)}
        />
      )}
    </div>
  );
};
