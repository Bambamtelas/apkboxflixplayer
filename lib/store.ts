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
  backgroundUrl?: string;
  active: boolean;
  updatedAt: string;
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
    backgroundUrl: String(row.background_url || ""),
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
    background_url: client.backgroundUrl || "",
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
      if (errText.includes("background_url")) {
        const { background_url: _removed, ...fallbackPayload } = payload;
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
