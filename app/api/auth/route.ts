import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "boxflix_admin_session";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const expected = process.env.ADMIN_SESSION_SECRET || "boxflix-session-active";
  return NextResponse.json({ authenticated: token === expected });
}

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();
    const validUser = process.env.ADMIN_USER;
    const validPass = process.env.ADMIN_PASSWORD;

    if (!validUser || !validPass) {
      return NextResponse.json(
        { ok: false, error: "Credenciais ADMIN_USER / ADMIN_PASSWORD não configuradas no servidor." },
        { status: 500 }
      );
    }

    if (username === validUser && password === validPass) {
      const expected = process.env.ADMIN_SESSION_SECRET || "boxflix-session-active";
      const res = NextResponse.json({ ok: true });
      res.cookies.set(COOKIE_NAME, expected, {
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
