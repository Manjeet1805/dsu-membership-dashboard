import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * Server-seitiger Supabase-Client mit Secret Key.
 * Läuft ausschließlich auf dem Server – der Key landet nie im Browser.
 * Die Tabellen haben RLS ohne Policies, sind also nur über diesen Key erreichbar.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL und SUPABASE_SECRET_KEY müssen als Umgebungsvariablen gesetzt sein.",
    );
  }

  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
