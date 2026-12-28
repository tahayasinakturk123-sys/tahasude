export interface MediaEmbedInfo {
  provider: 'spotify' | 'youtube';
  label: string;
  embedUrl: string;
  height: number;
  originalUrl: string;
}

const URL_REGEX = /https?:\/\/[^\s)]+/i;

export function parseMediaEmbed(input: string): MediaEmbedInfo | null {
  if (!input) return null;
  const match = input.match(URL_REGEX);
  const rawUrl = (match ? match[0] : input).trim();
  if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  // Spotify
  if (host === 'open.spotify.com') {
    const spMatch = parsed.pathname.match(/^\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]+)/);
    if (spMatch) {
      const [, type, id] = spMatch;
      return {
        provider: 'spotify',
        label: 'Spotify',
        embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
        height: type === 'track' ? 152 : 232,
        originalUrl: rawUrl,
      };
    }
  }

  // YouTube / YouTube Music
  if (host === 'youtu.be') {
    const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
      return {
        provider: 'youtube',
        label: 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
        height: 200,
        originalUrl: rawUrl,
      };
    }
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const vParam = parsed.searchParams.get('v');
    const pathMatch = parsed.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,20})/);
    const id = vParam || (pathMatch ? pathMatch[1] : '');
    if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
      return {
        provider: 'youtube',
        label: host === 'music.youtube.com' ? 'YouTube Music' : 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
        height: 200,
        originalUrl: rawUrl,
      };
    }
  }

  return null;
}
