export const MAX_CHAT_LEN = 140;

export function sanitizeChatText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CHAT_LEN)
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}
