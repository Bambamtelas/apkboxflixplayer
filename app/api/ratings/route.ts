import { NextRequest, NextResponse } from "next/server";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://gjgbzyuzapeyukaxiwak.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_sNqDBPiihEPDvLsxowqTPA_0mg9alHt";

function headers() {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
}

async function getStats(itemId: string) {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/boxflix_ratings?item_id=eq.${encodeURIComponent(itemId)}&select=rating`,
      { headers: headers(), cache: "no-store" }
    );
    if (!res.ok) return { itemId, average: 0, count: 0 };
    const rows = (await res.json()) as { rating: number }[];
    if (!rows.length) return { itemId, average: 0, count: 0 };
    const sum = rows.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    return {
      itemId,
      average: Number((sum / rows.length).toFixed(1)),
      count: rows.length,
    };
  } catch {
    return { itemId, average: 0, count: 0 };
  }
}

export async function GET(req: NextRequest) {
  const itemId = req.nextUrl.searchParams.get("itemId") || "";
  if (!itemId) {
    return NextResponse.json({ error: "itemId obrigatório" }, { status: 400 });
  }
  return NextResponse.json(await getStats(itemId));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const itemId = String(body.itemId || "").trim();
    const rating = Math.min(10, Math.max(1, Math.round(Number(body.rating) || 0)));
    const deviceMac = String(body.deviceMac || "anon").trim();
    if (!itemId || !rating) {
      return NextResponse.json({ error: "itemId e rating (1-10) obrigatórios" }, { status: 400 });
    }
    const id = `${itemId}_${deviceMac}`;
    await fetch(`${SUPABASE_URL}/rest/v1/boxflix_ratings?on_conflict=id`, {
      method: "POST",
      headers: { ...headers(), Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({
        id,
        item_id: itemId,
        device_mac: deviceMac,
        rating,
        updated_at: new Date().toISOString(),
      }),
    });
    return NextResponse.json(await getStats(itemId));
  } catch (err) {
    return NextResponse.json({ error: "Erro ao salvar nota", details: String(err) }, { status: 400 });
  }
}
