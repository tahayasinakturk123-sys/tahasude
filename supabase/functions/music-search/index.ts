import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

interface ItunesResult {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  trackViewUrl?: string;
  kind?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    const url = new URL(req.url);
    let term = (url.searchParams.get("term") ?? "").trim();
    let country = (url.searchParams.get("country") ?? "TR").trim().toUpperCase();
    let rawLimit = Number(url.searchParams.get("limit") ?? "25");

    if (req.method === "POST") {
      try {
        const body = (await req.json()) as {
          term?: string;
          country?: string;
          limit?: number;
        };
        if (typeof body.term === "string") term = body.term.trim();
        if (typeof body.country === "string") country = body.country.trim().toUpperCase();
        if (typeof body.limit === "number") rawLimit = body.limit;
      } catch {
        // Ignore invalid body; fall back to query params
      }
    }

    term = term.slice(0, 80);
    if (!term) {
      return new Response(JSON.stringify({ tracks: [], error: "Arama terimi gerekli." }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
      });
    }

    if (!/^[A-Z]{2}$/.test(country)) country = "TR";
    const limit = Math.max(1, Math.min(50, Number.isFinite(rawLimit) ? Math.round(rawLimit) : 25));

    const upstream =
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}` +
      `&country=${country}&media=music&entity=song&limit=${limit}`;

    const res = await fetch(upstream, {
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      return new Response(
        JSON.stringify({ tracks: [], error: `iTunes upstream error: ${res.status}` }),
        {
          status: 502,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
        },
      );
    }

    const data = (await res.json()) as { results?: ItunesResult[] };
    const seen = new Set<string>();
    const tracks = [];

    for (const item of data.results ?? []) {
      const previewUrl = (item.previewUrl ?? "").trim();
      const trackName = (item.trackName ?? "").trim();
      const artistName = (item.artistName ?? "").trim();
      if (!previewUrl || !trackName || !artistName) continue;

      const key = `${trackName.toLocaleLowerCase("tr-TR")}::${artistName.toLocaleLowerCase("tr-TR")}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const artRaw = item.artworkUrl100 || item.artworkUrl60 || "";
      const artworkUrl = artRaw ? artRaw.replace(/100x100bb|60x60bb/, "300x300bb") : "";

      tracks.push({
        trackId: item.trackId ?? Math.floor(Math.random() * 1_000_000_000),
        trackName,
        artistName,
        artworkUrl,
        previewUrl,
        trackViewUrl: item.trackViewUrl ?? "",
      });
    }

    return new Response(JSON.stringify({ tracks }), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ tracks: [], error: err instanceof Error ? err.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
      },
    );
  }
});
