import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Heart, Images, Play } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { formatShortDate } from '../lib/dateUtils';
import { Lightbox } from '../components/Lightbox';
import type { Activity, MemoryPhoto } from '../types';

export const GalleryPage: React.FC = () => {
  const { couple, years, dataVersion, bumpDataVersion, navigate, showToast } = useUniverse();

  const [photos, setPhotos] = useState<MemoryPhoto[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [lightboxState, setLightboxState] = useState<{ index: number; slideshow: boolean } | null>(null);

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
        ? b.memory_date.localeCompare(a.memory_date)
        : a.memory_date.localeCompare(b.memory_date),
    );
  }, [photos, onlyFavorites, yearFilter, activityFilter, sortOrder]);

  const favoriteCount = photos.filter((p) => p.is_favorite).length;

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
    <div className="space-y-6 animate-fade-up">
      <div className="glass-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300">
              Birlikte Biriktirdiğimiz Kareler
            </p>
            <h1 className="font-display text-4xl font-semibold text-stone-900 dark:text-white">
              Fotoğraf Galerisi
            </h1>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {photos.length} fotoğraf • {favoriteCount} favori kare
            </p>
          </div>
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={() => setLightboxState({ index: 0, slideshow: true })}
              className="btn-primary text-xs"
            >
              <Play className="h-4 w-4" />
              Slayt Gösterisini Başlat
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-200/60 pt-4 dark:border-white/10">
          <button
            type="button"
            onClick={() => setOnlyFavorites(false)}
            className={`rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
              !onlyFavorites ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900' : 'bg-white/70 text-stone-600 dark:bg-night-900/60 dark:text-stone-300'
            }`}
          >
            Tüm Kareler ({photos.length})
          </button>
          <button
            type="button"
            onClick={() => setOnlyFavorites(true)}
            className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
              onlyFavorites
                ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                : 'bg-white/70 text-stone-600 dark:bg-night-900/60 dark:text-stone-300'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            En Sevdiğimiz Kareler ({favoriteCount})
          </button>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-2xl border border-stone-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-stone-700 outline-none dark:border-white/10 dark:bg-night-900/70 dark:text-stone-200"
          >
            <option value="all">Tüm Yıllar</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>{y.year_number}</option>
            ))}
          </select>

          <select
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value)}
            className="rounded-2xl border border-stone-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-stone-700 outline-none dark:border-white/10 dark:bg-night-900/70 dark:text-stone-200"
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
            className="rounded-2xl border border-stone-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-stone-700 outline-none dark:border-white/10 dark:bg-night-900/70 dark:text-stone-200"
          >
            <option value="desc">Yeniden Eskiye</option>
            <option value="asc">Eskiden Yeniye</option>
          </select>
        </div>
      </div>

      {filtered.length ? (
        <div className="masonry-grid">
          {filtered.map((photo, idx) => (
            <div
              key={photo.id}
              className="masonry-item group glass-card relative overflow-hidden p-2 transition-all hover:shadow-soft"
            >
              <div className="relative overflow-hidden rounded-2xl bg-stone-100 dark:bg-night-900">
                <img
                  src={photo.resolved_url}
                  alt={photo.caption || 'Anı karesi'}
                  loading="lazy"
                  onClick={() => setLightboxState({ index: idx, slideshow: false })}
                  className="w-full cursor-pointer object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <button
                  type="button"
                  onClick={() => handleToggleFav(photo)}
                  className={`absolute right-2.5 top-2.5 rounded-full p-2 backdrop-blur transition ${
                    photo.is_favorite
                      ? 'bg-blush-500 text-white shadow'
                      : 'bg-black/35 text-white opacity-85 hover:bg-black/60'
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
      ) : (
        <div className="glass-card p-12 text-center">
          <Images className="mx-auto mb-3 h-10 w-10 text-blush-300" />
          <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
            {onlyFavorites ? 'Henüz favori kare seçilmedi' : 'Galeride henüz fotoğraf yok'}
          </h3>
          <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">
            Anı Defterinden günlerinize fotoğraf eklediğinizde burada güzel bir kolaj oluşacak.
          </p>
          <button type="button" onClick={() => navigate('journal')} className="btn-primary mt-5 text-xs">
            Anı Defterine Git
          </button>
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
        />
      )}
    </div>
  );
};
