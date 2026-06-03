import { cookies } from "next/headers";

const KEY = "ac_flash";

export type FlashType = "success" | "error";
export interface Flash {
  type: FlashType;
  text: string;
}

// Server Action context only.
export async function setFlash(type: FlashType, text: string) {
  const c = await cookies();
  c.set(KEY, JSON.stringify({ type, text }), {
    path: "/",
    maxAge: 8,
    httpOnly: false,
    sameSite: "lax",
  });
}

// Read-only — safe to call from page render.
export async function getFlash(): Promise<Flash | null> {
  const c = await cookies();
  const raw = c.get(KEY)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Flash;
    if (parsed.type !== "success" && parsed.type !== "error") return null;
    return parsed;
  } catch {
    return null;
  }
}
