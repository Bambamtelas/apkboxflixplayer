import { NextRequest, NextResponse } from "next/server";
import { ClientConfig, normalizeMac, readStore, writeStore } from "@/lib/store";

export async function GET() {
  const store = readStore();
  return NextResponse.json(store.clients);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const store = readStore();

    const id = body.id || `client-${Date.now()}`;
    const macs: string[] = Array.isArray(body.macs)
      ? body.macs.map((m: string) => normalizeMac(m)).filter(Boolean)
      : [];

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
      active: body.active !== false,
      updatedAt: new Date().toISOString(),
    };

    const idx = store.clients.findIndex((c) => c.id === id);
    if (idx >= 0) {
      store.clients[idx] = client;
    } else {
      store.clients.unshift(client);
    }

    writeStore(store);
    return NextResponse.json(client);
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
  const store = readStore();
  store.clients = store.clients.filter((c) => c.id !== id);
  writeStore(store);
  return NextResponse.json({ ok: true });
}
