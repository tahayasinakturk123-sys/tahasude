export interface MusicTrack {
  trackId: number;
  trackName: string;
  artistName: string;
  artworkUrl: string;
  previewUrl: string;
  trackViewUrl: string;
}

const sessionCache = new Map<string, MusicTrack[]>();

function normalizeTracks(results: Array<Record<string, unknown>>): MusicTrack[] {
  const seen = new Set<string>();
  const out: MusicTrack[] = [];
  for (const item of results) {
    const previewUrl = typeof item.previewUrl === 'string' ? item.previewUrl.trim() : '';
    const trackName = typeof item.trackName === 'string' ? item.trackName.trim() : '';
    const artistName = typeof item.artistName === 'string' ? item.artistName.trim() : '';
    if (!previewUrl || !trackName || !artistName) continue;
    if (/karaoke|ringtone|tribute|instrumental|8-bit|lullaby/i.test(`${trackName} ${artistName}`)) {
      continue;
    }
    const key = `${trackName.toLocaleLowerCase('tr-TR')}::${artistName.toLocaleLowerCase('tr-TR')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rawArt =
      typeof item.artworkUrl === 'string'
        ? item.artworkUrl
        : typeof item.artworkUrl100 === 'string'
          ? item.artworkUrl100
          : typeof item.artworkUrl60 === 'string'
            ? item.artworkUrl60
            : '';
    out.push({
      trackId: typeof item.trackId === 'number' ? item.trackId : Math.floor(Math.random() * 1e9),
      trackName,
      artistName,
      artworkUrl: rawArt ? rawArt.replace(/100x100bb|60x60bb/, '300x300bb') : '',
      previewUrl,
      trackViewUrl: typeof item.trackViewUrl === 'string' ? item.trackViewUrl : '',
    });
  }
  return out;
}

function fetchViaJsonp(term: string, country: string, limit: number): Promise<MusicTrack[]> {
  return new Promise((resolve, reject) => {
    const cbName = `__itunes_cb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement('script');
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Müzik servisi zaman aşımına uğradı.'));
    }, 8000);

    const cleanup = () => {
      window.clearTimeout(timer);
      if (script.parentNode) script.parentNode.removeChild(script);
      delete (window as unknown as Record<string, unknown>)[cbName];
    };

    (window as unknown as Record<string, unknown>)[cbName] = (payload: {
      results?: Array<Record<string, unknown>>;
    }) => {
      cleanup();
      resolve(normalizeTracks(payload?.results || []));
    };

    script.src =
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}` +
      `&country=${encodeURIComponent(country)}&media=music&entity=song&limit=${limit}&callback=${cbName}`;
    script.async = true;
    script.onerror = () => {
      cleanup();
      reject(new Error('Müzik servisine bağlanılamadı.'));
    };
    document.head.appendChild(script);
  });
}

export async function searchMusicTracks(
  term: string,
  country: 'TR' | 'US' = 'TR',
  limit = 30,
): Promise<MusicTrack[]> {
  const cleanTerm = term.trim().slice(0, 80);
  if (!cleanTerm) return [];
  const cacheKey = `${country}::${cleanTerm.toLocaleLowerCase('tr-TR')}::${limit}`;
  const cached = sessionCache.get(cacheKey);
  if (cached) return cached;

  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
  const supabaseKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';

  if (supabaseUrl) {
    try {
      const endpoint =
        `${supabaseUrl.replace(/\/$/, '')}/functions/v1/music-search` +
        `?term=${encodeURIComponent(cleanTerm)}&country=${country}&limit=${limit}`;
      const res = await fetch(endpoint, {
        headers: supabaseKey ? { apikey: supabaseKey } : undefined,
      });
      if (res.ok) {
        const data = (await res.json()) as { tracks?: Array<Record<string, unknown>> };
        const tracks = normalizeTracks(data.tracks || []);
        if (tracks.length > 0) {
          sessionCache.set(cacheKey, tracks);
          return tracks;
        }
      }
    } catch {
      // Fall through to JSONP fallback
    }
  }

  const fallback = await fetchViaJsonp(cleanTerm, country, limit);
  if (fallback.length > 0) sessionCache.set(cacheKey, fallback);
  return fallback;
}
