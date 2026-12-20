/**
 * Minimal server-side message sanitization.
 * Strips control chars, trims, and enforces max length.
 */
export function sanitizeMessageBody(input: string, maxLen = 2000): string {
  const stripped = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  return stripped.slice(0, maxLen);
}
