import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const latestVersionCode = Number(process.env.APP_LATEST_VERSION_CODE || "1");
  const latestVersionName = process.env.APP_LATEST_VERSION_NAME || "1.0";
  const mandatory = process.env.APP_UPDATE_MANDATORY !== "false";

  return NextResponse.json({
    latestVersionCode: Number.isFinite(latestVersionCode) ? latestVersionCode : 1,
    latestVersionName,
    mandatory,
    apkUrl: `${origin}/downloads/Box-Flix-Player-release.apk`,
    releaseNotes: "Nova atualização disponível com melhorias de desempenho e estabilidade.",
  });
}
