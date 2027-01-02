import fs from "fs";
import path from "path";

export interface ClientConfig {
  id: string;
  name: string;
  code: string;
  macs: string[];
  showLogo: boolean;
  logoUrl: string;
  banners: [string, string, string];
  slideIntervalSeconds: number;
  playlistUrl: string;
  playlistName?: string;
  extraPlaylists?: string[];
  extraPlaylistNames?: string[];
  backgroundUrl?: string;
  ownerId?: string;
  active: boolean;
  updatedAt: string;
}

export interface ResellerAccount {
  id: string;
  name: string;
  email: string;
  password?: string;
  active: boolean;
  createdAt: string;
}

export interface StoreData {
  clients: ClientConfig[];
}

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://gjgbzyuzapeyukaxiwak.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_sNqDBPiihEPDvLsxowqTPA_0mg9alHt";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

export function normalizeMac(mac: string): string {
  return mac.trim().toUpperCase().replace(/-/g, ":");
}

function supabaseHeaders() {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
}

function mapRowToClient(row: Record<string, unknown>): ClientConfig {
  const bannersRaw = Array.isArray(row.banners) ? row.banners : ["", "", ""];
  return {
    id: String(row.id || ""),
    name: String(row.name || ""),
    code: String(row.code || ""),
    macs: Array.isArray(row.macs) ? row.macs.map(String) : [],
    showLogo: row.show_logo !== false,
    logoUrl: String(row.logo_url || ""),
    banners: [
      String(bannersRaw[0] || ""),
      String(bannersRaw[1] || ""),
      String(bannersRaw[2] || ""),
    ],
    slideIntervalSeconds: Number(row.slide_interval_seconds) || 5,
    playlistUrl: String(row.playlist_url || ""),
    ...((): { playlistName: string; extraPlaylists: string[]; extraPlaylistNames: string[] } => {
      const raw = Array.isArray(row.extra_playlists) ? row.extra_playlists : [];
      let mainName = "";
      const urls: string[] = [];
      const names: string[] = [];
      for (const item of raw) {
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          if (typeof obj.__mainName === "string") {
            mainName = obj.__mainName;
          } else if (typeof obj.url === "string") {
            urls.push(obj.url);
            names.push(typeof obj.name === "string" ? obj.name : "");
          }
        } else if (typeof item === "string" && item.trim()) {
          urls.push(item);
          names.push("");
        }
      }
      return { playlistName: mainName, extraPlaylists: urls, extraPlaylistNames: names };
    })(),
    backgroundUrl: String(row.background_url || ""),
    ownerId: String(row.owner_id || ""),
    active: row.active !== false,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function readLocalStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_FILE)) return { clients: [] };
    return JSON.parse(fs.readFileSync(STORE_FILE, "utf-8")) as StoreData;
  } catch {
    return { clients: [] };
  }
}

function writeLocalStore(data: StoreData): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch {
    // ignore in read-only environments
  }
}

export async function getAllClients(): Promise<ClientConfig[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/boxflix_clients?select=*&order=updated_at.desc`,
      { headers: supabaseHeaders(), cache: "no-store" }
    );
    if (res.ok) {
      const rows = (await res.json()) as Record<string, unknown>[];
      return rows.map(mapRowToClient);
    }
  } catch {
    // fallback to local
  }
  return readLocalStore().clients;
}

export async function upsertClient(client: ClientConfig): Promise<ClientConfig> {
  const payload: Record<string, unknown> = {
    id: client.id,
    name: client.name,
    code: client.code,
    macs: client.macs,
    show_logo: client.showLogo,
    logo_url: client.logoUrl,
    banners: client.banners,
    slide_interval_seconds: client.slideIntervalSeconds,
    playlist_url: client.playlistUrl,
    extra_playlists: [
      ...(client.playlistName ? [{ __mainName: client.playlistName }] : []),
      ...(client.extraPlaylists || []).map((url, idx) => ({
        name: client.extraPlaylistNames?.[idx] || "",
        url,
      })),
    ],
    background_url: client.backgroundUrl || "",
    owner_id: client.ownerId || "",
    active: client.active,
    updated_at: client.updatedAt,
  };

  const postToSupabase = (body: Record<string, unknown>) =>
    fetch(`${SUPABASE_URL}/rest/v1/boxflix_clients?on_conflict=id`, {
      method: "POST",
      headers: {
        ...supabaseHeaders(),
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify(body),
    });

  try {
    let res = await postToSupabase(payload);
    if (!res.ok && res.status === 400) {
      const errText = await res.text();
      if (errText.includes("background_url") || errText.includes("owner_id") || errText.includes("extra_playlists")) {
        const { background_url: _b, owner_id: _o, extra_playlists: _e, ...fallbackPayload } = payload;
        res = await postToSupabase(fallbackPayload);
      }
    }
    if (res.ok) {
      const rows = (await res.json()) as Record<string, unknown>[];
      if (rows[0]) return mapRowToClient(rows[0]);
    }
  } catch {
    // fallback to local
  }
  const store = readLocalStore();
  const idx = store.clients.findIndex((c) => c.id === client.id);
  if (idx >= 0) store.clients[idx] = client;
  else store.clients.unshift(client);
  writeLocalStore(store);
  return client;
}

export async function deleteClientById(id: string): Promise<void> {
  try {
    await fetch(
      `${SUPABASE_URL}/rest/v1/boxflix_clients?id=eq.${encodeURIComponent(id)}`,
      { method: "DELETE", headers: supabaseHeaders() }
    );
  } catch {
    // fallback
  }
  const store = readLocalStore();
  store.clients = store.clients.filter((c) => c.id !== id);
  writeLocalStore(store);
}

export async function findClientByMac(
  mac: string
): Promise<ClientConfig | undefined> {
  const target = normalizeMac(mac);
  if (!target) return undefined;
  const clients = await getAllClients();
  return clients.find(
    (c) => c.active && c.macs.some((m) => normalizeMac(m) === target)
  );
}

export async function getAllResellers(): Promise<ResellerAccount[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/boxflix_resellers?select=id,name,email,active,created_at&order=created_at.desc`,
      { headers: supabaseHeaders(), cache: "no-store" }
    );
    if (res.ok) {
      const rows = (await res.json()) as Record<string, unknown>[];
      return rows.map((r) => ({
        id: String(r.id || ""),
        name: String(r.name || ""),
        email: String(r.email || ""),
        active: r.active !== false,
        createdAt: String(r.created_at || ""),
      }));
    }
  } catch {
    // ignore
  }
  return [];
}

export async function createReseller(name: string, email: string, password: string): Promise<ResellerAccount | null> {
  const id = `reseller-${Date.now()}`;
  const cleanEmail = email.trim().toLowerCase();
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/boxflix_resellers`, {
      method: "POST",
      headers: { ...supabaseHeaders(), Prefer: "return=representation" },
      body: JSON.stringify({
        id,
        name: name.trim() || cleanEmail,
        email: cleanEmail,
        password,
        active: true,
        created_at: new Date().toISOString(),
      }),
    });
    if (res.ok) {
      const rows = (await res.json()) as Record<string, unknown>[];
      const r = rows[0];
      if (r) {
        return {
          id: String(r.id || id),
          name: String(r.name || name),
          email: String(r.email || cleanEmail),
          active: r.active !== false,
          createdAt: String(r.created_at || ""),
        };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export async function authenticateReseller(email: string, password: string): Promise<ResellerAccount | null> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/boxflix_resellers?email=eq.${encodeURIComponent(cleanEmail)}&password=eq.${encodeURIComponent(password)}&active=eq.true&select=id,name,email,active,created_at`,
      { headers: supabaseHeaders(), cache: "no-store" }
    );
    if (res.ok) {
      const rows = (await res.json()) as Record<string, unknown>[];
      const r = rows[0];
      if (r) {
        return {
          id: String(r.id || ""),
          name: String(r.name || ""),
          email: String(r.email || ""),
          active: r.active !== false,
          createdAt: String(r.created_at || ""),
        };
      }
    }
  } catch {
    // ignore
  }
  return null;
}
