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
  active: boolean;
  updatedAt: string;
}

export interface StoreData {
  clients: ClientConfig[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

const DEFAULT_STORE: StoreData = {
  clients: [
    {
      id: "default-client",
      name: "Cliente Padrão (Demo)",
      code: "BOXFLIX01",
      macs: ["00:11:22:33:44:55"],
      showLogo: true,
      logoUrl: "",
      banners: ["", "", ""],
      slideIntervalSeconds: 5,
      active: true,
      updatedAt: new Date().toISOString(),
    },
  ],
};

export function normalizeMac(mac: string): string {
  return mac.trim().toUpperCase().replace(/-/g, ":");
}

export function readStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STORE_FILE, JSON.stringify(DEFAULT_STORE, null, 2), "utf-8");
      return DEFAULT_STORE;
    }
    const raw = fs.readFileSync(STORE_FILE, "utf-8");
    const parsed = JSON.parse(raw) as StoreData;
    return parsed.clients ? parsed : DEFAULT_STORE;
  } catch {
    return DEFAULT_STORE;
  }
}

export function writeStore(data: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf-8");
}

export function findClientByMac(mac: string): ClientConfig | undefined {
  const target = normalizeMac(mac);
  if (!target) return undefined;
  const store = readStore();
  return store.clients.find(
    (c) => c.active && c.macs.some((m) => normalizeMac(m) === target)
  );
}
