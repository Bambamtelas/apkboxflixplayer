import { NextRequest, NextResponse } from "next/server";
import { findClientByMac } from "@/lib/store";

function resolveUrl(origin: string, url: string): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${origin}${url.startsWith("/") ? "" : "/"}${url}`;
}

export async function GET(req: NextRequest) {
  const mac = req.nextUrl.searchParams.get("mac") || "";
  const origin = req.nextUrl.origin;
  const client = await findClientByMac(mac);

  if (!client) {
    return NextResponse.json({
      found: false,
      mac,
      clientName: "Box Flix Player",
      showLogo: true,
      logoUrl: "",
      banners: ["", "", ""],
      slideIntervalSeconds: 5,
      playlistUrl: "",
      playlistName: "",
      extraPlaylists: [],
      extraPlaylistNames: [],
      backgroundUrl: "",
    });
  }

  return NextResponse.json({
    found: true,
    mac,
    clientName: client.name,
    code: client.code,
    showLogo: client.showLogo,
    logoUrl: resolveUrl(origin, client.logoUrl),
    banners: client.banners.map((b) => resolveUrl(origin, b)),
    slideIntervalSeconds: client.slideIntervalSeconds,
    playlistUrl: client.playlistUrl || "",
    playlistName: client.playlistName || "",
    extraPlaylists: client.extraPlaylists || [],
    extraPlaylistNames: client.extraPlaylistNames || [],
    backgroundUrl: resolveUrl(origin, (client as { backgroundUrl?: string }).backgroundUrl || ""),
  });
}
