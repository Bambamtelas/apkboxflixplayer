import { NextRequest, NextResponse } from "next/server";

const cache = new Map<string, { data: unknown; expiresAt: number }>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawTitle = (searchParams.get("title") || "").trim();
  const year = (searchParams.get("year") || "").trim();
  const type = searchParams.get("type") === "tv" ? "tv" : "movie";

  if (!rawTitle) {
    return NextResponse.json({ configured: true, synopsis: null });
  }

  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ configured: false, synopsis: null });
  }

  const cleanTitle = rawTitle
    .replace(/\(\d{4}\)/g, "")
    .replace(/\[.*?\]/g, "")
    .replace(/\b(FHD|HD|SD|4K|UHD|DUB|LEG|DUBLADO|LEGENDADO)\b/gi, "")
    .trim();

  const cacheKey = `${type}:${cleanTitle.toLowerCase()}:${year}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.data);
  }

  try {
    const endpoint = type === "tv" ? "search/tv" : "search/movie";
    const params = new URLSearchParams({
      api_key: apiKey,
      query: cleanTitle,
      language: "pt-BR",
    });
    if (year && /^\d{4}$/.test(year)) {
      params.set(type === "tv" ? "first_air_date_year" : "year", year);
    }

    const res = await fetch(`https://api.themoviedb.org/3/${endpoint}?${params.toString()}`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return NextResponse.json({ configured: true, synopsis: null });
    }

    const json = await res.json();
    const first = Array.isArray(json?.results) ? json.results[0] : null;
    const payload = {
      configured: true,
      synopsis: typeof first?.overview === "string" && first.overview.trim() ? first.overview.trim() : null,
      rating: typeof first?.vote_average === "number" ? first.vote_average : null,
      posterUrl: typeof first?.poster_path === "string" && first.poster_path ? `https://image.tmdb.org/t/p/w342${first.poster_path}` : null,
    };

    cache.set(cacheKey, { data: payload, expiresAt: Date.now() + CACHE_TTL_MS });
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({ configured: true, synopsis: null });
  }
}
