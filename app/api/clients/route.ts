import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/app/api/auth/route";
import {
  ClientConfig,
  deleteClientById,
  getAllClients,
  normalizeMac,
  upsertClient,
} from "@/lib/store";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json([]);
  }
  const clients = await getAllClients();
  if (session.role === "reseller") {
    return NextResponse.json(clients.filter((c) => c.ownerId === session.userId));
  }
  return NextResponse.json(clients.filter((c) => !c.ownerId || c.ownerId === "admin"));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const id = body.id || `client-${Date.now()}`;
    const macs: string[] = Array.isArray(body.macs)
      ? body.macs.map((m: string) => normalizeMac(m)).filter(Boolean)
      : [];

    const session = getSessionFromRequest(req);
    const client: ClientConfig = {
      id,
      name: String(body.name || "Novo Cliente").trim(),
      code: String(body.code || "").trim().toUpperCase(),
      macs,
      showLogo: body.showLogo !== false,
      logoUrl: String(body.logoUrl || "").trim(),
      banners: [
        String(body.banners?.[0] || "").trim(),
        String(body.banners?.[1] || "").trim(),
        String(body.banners?.[2] || "").trim(),
      ],
      slideIntervalSeconds: Math.max(1, Number(body.slideIntervalSeconds) || 5),
      playlistUrl: String(body.playlistUrl || "").trim(),
      playlistName: String(body.playlistName || "").trim(),
      extraPlaylists: Array.isArray(body.extraPlaylists)
        ? body.extraPlaylists.map((u: string) => String(u || "").trim()).filter(Boolean)
        : [],
      extraPlaylistNames: Array.isArray(body.extraPlaylistNames)
        ? body.extraPlaylistNames.map((n: string) => String(n || "").trim())
        : [],
      backgroundUrl: String(body.backgroundUrl || "").trim(),
      ownerId: session?.role === "reseller" ? session.userId : String(body.ownerId || ""),
      active: body.active !== false,
      updatedAt: new Date().toISOString(),
    };

    const saved = await upsertClient(client);
    return NextResponse.json(saved);
  } catch (err) {
    return NextResponse.json(
      { error: "Erro ao salvar cliente", details: String(err) },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });
  }
  await deleteClientById(id);
  return NextResponse.json({ ok: true });
}
