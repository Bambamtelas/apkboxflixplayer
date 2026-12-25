-- Execute este SQL no SQL Editor do seu projeto Supabase:
CREATE TABLE IF NOT EXISTS boxflix_clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT DEFAULT '',
  macs JSONB NOT NULL DEFAULT '[]'::jsonb,
  show_logo BOOLEAN NOT NULL DEFAULT true,
  logo_url TEXT DEFAULT '',
  banners JSONB NOT NULL DEFAULT '["","",""]'::jsonb,
  slide_interval_seconds INTEGER NOT NULL DEFAULT 5,
  playlist_url TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE boxflix_clients ADD COLUMN IF NOT EXISTS playlist_url TEXT DEFAULT '';

ALTER TABLE boxflix_clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read and write for boxflix_clients"
  ON boxflix_clients
  FOR ALL
  USING (true)
  WITH CHECK (true);
