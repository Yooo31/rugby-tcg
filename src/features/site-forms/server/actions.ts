"use server";

import { siteEmailData } from "@/data/server";
import { parseToken } from "./unsubscribe";

export type WaitlistLinkState = "idle" | "done" | "invalid";

/** Le jeton, connu du seul destinataire de l'e-mail, tient lieu d'identité. */
export async function confirmWaitlistAction(
  _previous: WaitlistLinkState,
  formData: FormData,
): Promise<WaitlistLinkState> {
  const token = parseToken(formData.get("jeton"));
  return token && (await siteEmailData.confirm(token)) ? "done" : "invalid";
}

export async function leaveWaitlistByLinkAction(
  _previous: WaitlistLinkState,
  formData: FormData,
): Promise<WaitlistLinkState> {
  const token = parseToken(formData.get("jeton"));
  if (!token) return "invalid";
  await siteEmailData.leave(token);
  return "done";
}
