import { normalizeRoomCode } from "@hamsy/protocol";

export const CHAT_HISTORY_LIMIT = 20;
export const RATE_WINDOW_MS = 5000;
export const RATE_MAX_MSGS = 4;
export const ROOM_ALARM_TTL_MS = 30 * 60 * 1000;

/**
 * Checks per-socket chat sliding window (4 msgs / 5s).
 * Returns retryAfterMs if rate-limited, or allowed and records hit if permitted.
 */
export function evaluateChatRateLimit(
  history: number[],
  nowMs: number,
  windowMs = RATE_WINDOW_MS,
  maxMsgs = RATE_MAX_MSGS,
): { allowed: true; updated: number[] } | { allowed: false; updated: number[]; retryAfterMs: number } {
  const active = history.filter((ts) => nowMs - ts < windowMs);
  if (active.length >= maxMsgs) {
    const oldest = active[0] ?? nowMs;
    const retryAfterMs = Math.max(250, windowMs - (nowMs - oldest));
    return { allowed: false, updated: active, retryAfterMs };
  }
  return { allowed: true, updated: [...active, nowMs] };
}

/**
 * Rewrites `/api/room/:code/ws` and `/parties/game-rooms/:code` routes to
 * PartyServer's canonical `/parties/game_rooms/:CODE` path matching `env.GAME_ROOMS`.
 */
export function rewriteRoomRequest(request: Request): Request | null {
  const url = new URL(request.url);
  const apiMatch = url.pathname.match(/^\/api\/room\/([A-Za-z0-9]{4,8})\/ws$/);
  const partyMatch = url.pathname.match(
    /^\/parties\/game[-_]rooms\/([A-Za-z0-9]{4,8})(\/.*)?$/i,
  );
  const rawCode = apiMatch?.[1] ?? partyMatch?.[1];
  if (!rawCode) return null;

  const code = normalizeRoomCode(rawCode);
  if (code.length < 4) return null;

  const suffix = partyMatch?.[2] ?? "";
  const rewrittenUrl = new URL(url.toString());
  rewrittenUrl.pathname = `/parties/game_rooms/${code}${suffix}`;

  return new Request(rewrittenUrl.toString(), {
    method: request.method,
    headers: request.headers,
  });
}
