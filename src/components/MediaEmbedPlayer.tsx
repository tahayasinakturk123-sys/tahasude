import React, { useMemo, useState } from 'react';
import { ChevronUp, Play } from 'lucide-react';
import { parseMediaEmbed } from '../lib/mediaEmbed';

interface MediaEmbedPlayerProps {
  urlOrText: string;
  compact?: boolean;
}

export const MediaEmbedPlayer: React.FC<MediaEmbedPlayerProps> = ({ urlOrText, compact = false }) => {
  const [open, setOpen] = useState(false);
  const embed = useMemo(() => parseMediaEmbed(urlOrText), [urlOrText]);

  if (!embed) return null;

  const isSpotify = embed.provider === 'spotify';

  return (
    <div className={compact ? 'mt-2' : 'mt-3'}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
          isSpotify
            ? 'bg-emerald-100/90 text-emerald-700 hover:bg-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-200'
            : 'bg-rose-100/90 text-rose-700 hover:bg-rose-200/80 dark:bg-rose-500/20 dark:text-rose-200'
        }`}
      >
        {open ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            Oynatıcıyı Gizle
          </>
        ) : (
          <>
            <Play className="h-3 w-3 fill-current" />
            Burada {isSpotify ? 'Dinle' : 'İzle'} ({embed.label})
          </>
        )}
      </button>

      {open && (
        <div className="animate-tab-enter mt-2.5 overflow-hidden rounded-2xl border border-stone-200/60 bg-black/5 shadow-sm dark:border-white/10">
          <iframe
            src={embed.embedUrl}
            title={`${embed.label} mini oynatıcı`}
            width="100%"
            height={embed.height}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            className="block w-full border-0"
          />
        </div>
      )}
    </div>
  );
};
