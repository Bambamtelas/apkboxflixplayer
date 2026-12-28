import { NextResponse } from "next/server";

interface CachedMatches {
  timestamp: number;
  matches: unknown[];
}

let cache: CachedMatches | null = null;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos para economizar o limite de 100 req/dia

// Principais competições (1ª e 2ª divisões + copas, IDs oficiais da API-Football):
const PRIORITY_LEAGUE_IDS = [
  71, 72, 73,       // Brasil: Série A, Série B, Copa do Brasil
  13, 11,           // CONMEBOL: Libertadores, Sul-Americana
  2, 3, 848,        // UEFA: Champions, Europa, Conference
  39, 40, 45, 48,   // Inglaterra: Premier League, Championship, FA Cup, EFL Cup
  140, 141, 143,    // Espanha: La Liga, Segunda División, Copa del Rey
  94, 95, 96,       // Portugal: Primeira Liga, Segunda Liga, Taça de Portugal
  135, 136, 137,    // Itália: Serie A, Serie B, Coppa Italia
  78, 79, 81,       // Alemanha: Bundesliga, 2. Bundesliga, DFB Pokal
  61, 62, 66,       // França: Ligue 1, Ligue 2, Coupe de France
  88, 89,           // Holanda: Eredivisie, Eerste Divisie
  128, 129,         // Argentina: Liga Profesional, Primera Nacional
  307, 253,         // Arábia Saudita Pro League, MLS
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
      .filter((item: Record<string, unknown>) => {
        const fixture = (item.fixture || {}) as Record<string, unknown>;
        const league = (item.league || {}) as Record<string, unknown>;
        const status = (fixture.status || {}) as Record<string, unknown>;
        const shortStatus = String(status.short || "NS");
        const leagueId = Number(league.id || 0);
        return (
          PRIORITY_LEAGUE_IDS.includes(leagueId) &&
          !["FT", "AET", "PEN", "CANC", "ABD", "AWD", "WO"].includes(shortStatus)
        );
      })
      .map((item: Record<string, unknown>) => {
        const fixture = (item.fixture || {}) as Record<string, unknown>;
        const league = (item.league || {}) as Record<string, unknown>;
        const teams = (item.teams || {}) as Record<string, Record<string, unknown>>;
        const goals = (item.goals || {}) as Record<string, unknown>;
        const status = (fixture.status || {}) as Record<string, unknown>;

        const leagueId = Number(league.id || 0);
        const rawLeagueName = String(league.name || "");
        const country = String(league.country || "");
        const leagueName =
          country && !rawLeagueName.toLowerCase().includes(country.toLowerCase())
            ? `${rawLeagueName} (${country})`
            : rawLeagueName;
        const priorityIdx = PRIORITY_LEAGUE_IDS.indexOf(leagueId);
        const dateStr = String(fixture.date || "");
        const time = dateStr.length >= 16 ? dateStr.substring(11, 16) : "--:--";
        const shortStatus = String(status.short || "NS");
        const isLive = ["1H", "2H", "HT", "ET", "P", "LIVE"].includes(shortStatus);

        return {
          id: String(fixture.id || ""),
          leagueId,
          league: leagueName,
          homeName: String(teams.home?.name || ""),
          awayName: String(teams.away?.name || ""),
          homeLogo: String(teams.home?.logo || ""),
          awayLogo: String(teams.away?.logo || ""),
          time,
          status: isLive ? "AO VIVO" : time,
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
