import { NextRequest, NextResponse } from "next/server";
import { authenticateReseller, createReseller } from "@/lib/store";

const COOKIE_NAME = "boxflix_admin_session";

export interface SessionUser {
  authenticated: boolean;
  role: "admin" | "reseller";
  userId: string;
  name: string;
}

export function getSessionFromRequest(req: NextRequest): SessionUser | null {
  const raw = req.cookies.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  const expectedAdmin = process.env.ADMIN_SESSION_SECRET || "boxflix-session-active";
  if (raw === expectedAdmin) {
    return { authenticated: true, role: "admin", userId: "admin", name: "Administrador" };
  }
  if (raw.startsWith("reseller:")) {
    const parts = raw.split(":");
    if (parts.length >= 3) {
      return {
        authenticated: true,
        role: "reseller",
        userId: parts[1],
        name: decodeURIComponent(parts.slice(2).join(":")),
      };
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false });
  }
  return NextResponse.json(session);
}

export async function POST(req: NextRequest) {
  try {
    const { action, name, username, password } = await req.json();

    if (action === "register") {
      if (!username || !password) {
        return NextResponse.json({ ok: false, error: "E-mail e senha são obrigatórios." }, { status: 400 });
      }
      const created = await createReseller(String(name || username), String(username), String(password));
      if (!created) {
        return NextResponse.json({ ok: false, error: "Não foi possível criar a conta (verifique se o e-mail já existe)." }, { status: 400 });
      }
      const token = `reseller:${created.id}:${encodeURIComponent(created.name)}`;
      const res = NextResponse.json({ ok: true, role: "reseller", userId: created.id, name: created.name });
      res.cookies.set(COOKIE_NAME, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
      return res;
    }

    const validUser = process.env.ADMIN_USER;
    const validPass = process.env.ADMIN_PASSWORD;

    if (validUser && validPass && username === validUser && password === validPass) {
      const expected = process.env.ADMIN_SESSION_SECRET || "boxflix-session-active";
      const res = NextResponse.json({ ok: true, role: "admin", userId: "admin", name: "Administrador" });
      res.cookies.set(COOKIE_NAME, expected, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    const reseller = await authenticateReseller(String(username || ""), String(password || ""));
    if (reseller) {
      const token = `reseller:${reseller.id}:${encodeURIComponent(reseller.name)}`;
      const res = NextResponse.json({ ok: true, role: "reseller", userId: reseller.id, name: reseller.name });
      res.cookies.set(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    return NextResponse.json({ ok: false, error: "Usuário ou senha inválidos." }, { status: 401 });
  } catch {
    return NextResponse.json({ ok: false, error: "Requisição inválida." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_NAME);
  return res;
}
