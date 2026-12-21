import crypto from 'node:crypto';
import { firestore } from '../config/firebase';

const REDACT_KEYS = new Set(['authorization', 'token', 'otp', 'password', 'email', 'phone', 'api-key', 'apikey', 'secret', 'code']);

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactValue);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACT_KEYS.has(k.toLowerCase())) out[k] = '[REDACTED]';
      else out[k] = redactValue(v);
    }
    return out;
  }
  if (typeof value === 'string') {
    if (/bearer\s+[a-z0-9\-._~+/]+=*/i.test(value)) return '[REDACTED]';
    if (/^[0-9]{6}$/.test(value.trim())) return '[REDACTED]';
  }
  return value;
}

export function makeRequestId(): string {
  return crypto.randomUUID();
}

export async function writeAuditLog(entry: {
  actorId: string | null | undefined;
  action: string;
  targetId: string;
  ip?: string | null;
  requestId?: string | null;
  eventType?: string;
  status?: string | number;
  actorRole?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const payload = {
    actorId: entry.actorId ?? null,
    actorUid: entry.actorId ?? null,
    actorRole: entry.actorRole ?? null,
    action: entry.action,
    eventType: entry.eventType ?? entry.action,
    targetId: entry.targetId,
    ip: entry.ip ?? 'unknown',
    requestId: entry.requestId ?? null,
    status: entry.status ?? null,
    timestamp: new Date().toISOString(),
    ...(entry.metadata ? { metadata: redactValue(entry.metadata) } : {}),
  };

  // Structured JSON log for log collectors (no secrets).
  console.info(JSON.stringify({ level: 'audit', ...payload }));

  await firestore.collection('audit_logs').add(payload);
}
