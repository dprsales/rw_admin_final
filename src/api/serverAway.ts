import { toast } from "react-toastify";

/**
 * The server can be out of reach for a moment (an update, a weak signal). Pages that are reading
 * wait and try again by themselves; the person sees at most one message, never a pile.
 */
const TOAST_ID = "server-away";
const WAITS_MS = [1000, 2000, 4000, 8000];
let aboutSaving = false;

export function isServerAway(err: any): boolean {
  if (err?.code === "ERR_CANCELED") return false;
  if (err?.message === "Network Error") return true;
  // Our own API answers with a message (for example when WhatsApp is down): the page shows that one.
  const { status, data } = err?.response || {};
  return (status === 502 || status === 503 || status === 504) && !data?.message;
}

/** Wait before reading again, or null when it should not be tried again. */
export function retryDelay(config: any): number | null {
  if (!config || String(config.method || "get").toLowerCase() !== "get" || config.signal?.aborted) return null;
  return WAITS_MS[config.awayTries || 0] ?? null;
}

export function showServerAway(method?: string) {
  const saving = String(method || "get").toLowerCase() !== "get";
  const text = !navigator.onLine
    ? "You are offline. Check your internet connection."
    : saving
      ? "We could not reach the server. Check whether your change was saved before trying again."
      : "We cannot reach the server right now. This page will work again shortly.";
  if (!toast.isActive(TOAST_ID)) aboutSaving = false;
  aboutSaving = aboutSaving || saving;
  if (toast.isActive(TOAST_ID)) {
    // A failed save matters more than a failed refresh, so it may replace the message.
    if (saving) toast.update(TOAST_ID, { render: text, autoClose: 8000 });
    return;
  }
  toast.error(text, { toastId: TOAST_ID, autoClose: saving ? 8000 : false });
}

/** A message about a save stays for its full time, even once the server is back. */
export function noteServerBack() {
  if (!aboutSaving && toast.isActive(TOAST_ID)) toast.dismiss(TOAST_ID);
}
