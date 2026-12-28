import React, { useEffect, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Heart,
  Pause,
  Play,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import { formatTurkishDate } from '../lib/dateUtils';
import type { MemoryPhoto } from '../types';

interface LightboxProps {
  photos: MemoryPhoto[];
  initialIndex: number;
  startSlideshow?: boolean;
  onClose: () => void;
  onToggleFavorite?: (photo: MemoryPhoto) => Promise<void>;
  onUpdateCaption?: (photo: MemoryPhoto, caption: string) => Promise<void>;
  onDelete?: (photo: MemoryPhoto) => Promise<void>;
  onGoToDate?: (date: string) => void;
  getUploaderName?: (userId?: string | null) => string;
}

export const Lightbox: React.FC<LightboxProps> = ({
  photos,
  initialIndex,
  startSlideshow = false,
  onClose,
  onToggleFavorite,
  onUpdateCaption,
  onDelete,
  onGoToDate,
  getUploaderName,
}) => {
  const [index, setIndex] = useState(Math.min(Math.max(0, initialIndex), Math.max(0, photos.length - 1)));
  const [playing, setPlaying] = useState(startSlideshow);
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');

  const current = photos[index];

  useEffect(() => {
    if (current) {
      setCaptionDraft(current.caption || '');
      setEditingCaption(false);
    }
  }, [current?.id]);

  useEffect(() => {
    if (!playing || photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % photos.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [playing, photos.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && photos.length > 1) setIndex((i) => (i + 1) % photos.length);
      if (e.key === 'ArrowLeft' && photos.length > 1) setIndex((i) => (i - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, photos.length]);

  if (!current) return null;

  const handleSaveCaption = async () => {
    if (!onUpdateCaption) return;
    await onUpdateCaption(current, captionDraft.trim());
    setEditingCaption(false);
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col bg-stone-950/95 text-white backdrop-blur-md"
      onClick={onClose}
    >
      {/* Top toolbar */}
      <div
        className="flex items-center justify-between px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 text-sm text-white/80">
          <span className="rounded-full bg-white/10 px-3 py-1 font-medium">
            {index + 1} / {photos.length}
          </span>
          <span className="hidden sm:inline">{formatTurkishDate(current.memory_date)}</span>
          {getUploaderName && getUploaderName(current.uploaded_by) && (
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-blush-200">
              Ekleyen: {getUploaderName(current.uploaded_by)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {photos.length > 1 && (
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-xs font-medium transition hover:bg-white/20"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{playing ? 'Duraklat' : 'Slayt'}</span>
            </button>
          )}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(current)}
              className={`rounded-full p-2 transition ${
                current.is_favorite ? 'bg-blush-500/30 text-blush-300' : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
              aria-label="Favorilere ekle"
            >
              <Heart className={`h-4 w-4 ${current.is_favorite ? 'fill-current' : ''}`} />
            </button>
          )}
          {onGoToDate && (
            <button
              type="button"
              onClick={() => {
                onGoToDate(current.memory_date);
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-xs font-medium transition hover:bg-white/20"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Güne Git</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={async () => {
                await onDelete(current);
                if (photos.length <= 1) onClose();
                else setIndex((i) => Math.max(0, i - 1));
              }}
              className="rounded-full bg-white/10 p-2 text-rose-300 transition hover:bg-rose-500/30"
              aria-label="Fotoğrafı sil"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-1 rounded-full bg-white/15 p-2 transition hover:bg-white/25"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main image stage */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-2 sm:px-16"
        onClick={(e) => e.stopPropagation()}
      >
        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => setIndex((i) => (i - 1 + photos.length) % photos.length)}
            className="absolute left-2 z-10 rounded-full bg-black/40 p-2.5 text-white/90 backdrop-blur transition hover:bg-white/20 sm:left-5"
            aria-label="Önceki fotoğraf"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        <img
          key={current.id}
          src={current.resolved_url}
          alt={current.caption || 'Anı fotoğrafı'}
          className="animate-fade-up max-h-[72vh] max-w-full rounded-2xl object-contain shadow-2xl"
        />

        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % photos.length)}
            className="absolute right-2 z-10 rounded-full bg-black/40 p-2.5 text-white/90 backdrop-blur transition hover:bg-white/20 sm:right-5"
            aria-label="Sonraki fotoğraf"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Caption footer */}
      <div
        className="mx-auto w-full max-w-2xl px-4 pb-6 pt-2 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="mb-1 text-xs text-white/55 sm:hidden">{formatTurkishDate(current.memory_date)}</p>
        {editingCaption ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={captionDraft}
              onChange={(e) => setCaptionDraft(e.target.value)}
              placeholder="Bu kare için küçük bir açıklama..."
              className="flex-1 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-white/50 outline-none focus:border-blush-300"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleSaveCaption()}
            />
            <button
              type="button"
              onClick={handleSaveCaption}
              className="rounded-xl bg-blush-400 px-3 py-2 text-sm font-semibold text-white hover:bg-blush-500"
            >
              <Check className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onUpdateCaption && setEditingCaption(true)}
            className="inline-block rounded-xl px-3 py-1.5 text-sm text-white/85 transition hover:bg-white/10"
          >
            {current.caption || (onUpdateCaption ? 'Açıklama eklemek için tıklayın...' : '')}
          </button>
        )}
      </div>
    </div>
  );
};
