"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/session-token";
import { getI18n } from "@/lib/i18n/server";

export type LoginState = { error?: string };

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export async function loginAction(
  _prev: LoginState,
  fd: FormData,
): Promise<LoginState> {
  const { t } = await getI18n();
  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected) {
    return { error: t.login.notConfigured };
  }

  const password = fd.get("password");
  if (typeof password !== "string" || !safeEqual(password, expected)) {
    // kleine Bremse gegen Durchprobieren
    await new Promise((r) => setTimeout(r, 800));
    return { error: t.login.wrong };
  }

  (await cookies()).set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });

  redirect("/");
}
