import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://box-flix-apk-player.shardweb.app";
  let latestVersionCode = Number(process.env.APP_LATEST_VERSION_CODE || "1");
  let latestVersionName = process.env.APP_LATEST_VERSION_NAME || "1.0";
  let mandatory = process.env.APP_UPDATE_MANDATORY !== "false";

  try {
    const versionFile = path.join(process.cwd(), "public", "downloads", "version.json");
    if (fs.existsSync(versionFile)) {
      const raw = fs.readFileSync(versionFile, "utf-8").replace(/^\uFEFF/, "");
      const parsed = JSON.parse(raw);
      if (typeof parsed.latestVersionCode === "number") latestVersionCode = parsed.latestVersionCode;
      if (typeof parsed.latestVersionName === "string") latestVersionName = parsed.latestVersionName;
      if (typeof parsed.mandatory === "boolean") mandatory = parsed.mandatory;
    }
  } catch {
    // fallback to env/defaults
  }

  return NextResponse.json({
    latestVersionCode: Number.isFinite(latestVersionCode) ? latestVersionCode : 1,
    latestVersionName,
    mandatory,
    apkUrl: `${baseUrl}/downloads/Box-Flix-Player-release.apk`,
    releaseNotes: "Nova atualização disponível com melhorias de desempenho e estabilidade.",
  });
}
