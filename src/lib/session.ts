import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionToken } from "./session-token";

/**
 * Prüft die Session (zusätzlich zum Proxy) – in jeder Seite und jeder
 * Server Action aufrufen. Leitet ohne gültige Session zum Login um.
 */
export async function requireSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const valid = await verifySessionToken(token);
  if (!valid) redirect("/login");
}
