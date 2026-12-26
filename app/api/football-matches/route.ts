import { NextResponse } from "next/server";

interface CachedMatches {
  timestamp: number;
  matches: unknown[];
}

let cache: CachedMatches | null = null;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos para economizar o limite de 100 req/dia

const PRIORITY_LEAGUES = [
  "brasileir",
  "copa do brasil",
  "libertadores",
  "sul-americana",
  "champions league",
  "premier league",
  "la liga",
];

export async function GET() {
  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey) {
    return NextResponse.json({
      configured: false,
      matches: [],
      message: "API_FOOTBALL_KEY não configurada no servidor.",
    });
  }

  if (cache && Date.now() - cache.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({ configured: true, cached: true, matches: cache.matches });
  }

  try {
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "America/Sao_Paulo",
    });
    const res = await fetch(
      `https://v3.football.api-sports.io/fixtures?date=${today}&timezone=America/Sao_Paulo`,
      {
        headers: { "x-apisports-key": apiKey },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return NextResponse.json({ configured: true, matches: cache?.matches || [] });
    }

    const json = await res.json();
    const rawList = Array.isArray(json?.response) ? json.response : [];

    const mapped = rawList
      .map((item: Record<string, unknown>) => {
        const fixture = (item.fixture || {}) as Record<string, unknown>;
        const league = (item.league || {}) as Record<string, unknown>;
        const teams = (item.teams || {}) as Record<string, Record<string, unknown>>;
        const goals = (item.goals || {}) as Record<string, unknown>;
        const status = (fixture.status || {}) as Record<string, unknown>;

        const leagueName = String(league.name || "");
        const priorityIdx = PRIORITY_LEAGUES.findIndex((p) =>
          leagueName.toLowerCase().includes(p)
        );
        const dateStr = String(fixture.date || "");
        const time = dateStr.length >= 16 ? dateStr.substring(11, 16) : "--:--";
        const shortStatus = String(status.short || "NS");
        const isLive = ["1H", "2H", "HT", "ET", "P", "LIVE"].includes(shortStatus);

        return {
          id: String(fixture.id || ""),
          league: leagueName,
          homeName: String(teams.home?.name || ""),
          awayName: String(teams.away?.name || ""),
          homeLogo: String(teams.home?.logo || ""),
          awayLogo: String(teams.away?.logo || ""),
          time,
          status: isLive ? "AO VIVO" : shortStatus === "FT" ? "ENCERRADO" : time,
          isLive,
          homeScore: goals.home ?? null,
          awayScore: goals.away ?? null,
          priority: priorityIdx >= 0 ? priorityIdx : 99,
        };
      })
      .sort((a: { priority: number; isLive: boolean }, b: { priority: number; isLive: boolean }) => {
        if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
        return a.priority - b.priority;
      })
      .slice(0, 4);

    cache = { timestamp: Date.now(), matches: mapped };
    return NextResponse.json({ configured: true, cached: false, matches: mapped });
  } catch {
    return NextResponse.json({ configured: true, matches: cache?.matches || [] });
  }
}
