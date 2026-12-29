import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/app/api/auth/route";
import { getAllResellers, createReseller } from "@/lib/store";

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

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (session?.role !== "admin") {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }
  const list = await getAllResellers();
  return NextResponse.json(list);
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (session?.role !== "admin") {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }
  try {
    const { name, email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: "E-mail e senha são obrigatórios" }, { status: 400 });
    }
    const created = await createReseller(String(name || email), String(email), String(password));
    if (!created) {
      return NextResponse.json({ error: "Erro ao criar cadastro (e-mail já existe?)" }, { status: 400 });
    }
    return NextResponse.json(created);
  } catch {
    return NextResponse.json({ error: "Requisição inválida" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (session?.role !== "admin") {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const id = String(body.id || "").trim();
    if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

    const patch: Record<string, unknown> = {};
    if (typeof body.name === "string") patch.name = body.name.trim();
    if (typeof body.email === "string") patch.email = body.email.trim().toLowerCase();
    if (typeof body.password === "string" && body.password.trim()) patch.password = body.password.trim();
    if (typeof body.active === "boolean") patch.active = body.active;

    await fetch(`${SUPABASE_URL}/rest/v1/boxflix_resellers?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: headers(),
      body: JSON.stringify(patch),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erro ao atualizar" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (session?.role !== "admin") {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

  await fetch(`${SUPABASE_URL}/rest/v1/boxflix_resellers?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: headers(),
  });
  return NextResponse.json({ ok: true });
}
