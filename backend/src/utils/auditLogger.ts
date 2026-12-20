import { firestore } from '../config/firebase';

export async function writeAuditLog(entry: {
  actorId: string | null | undefined;
  action: string;
  targetId: string;
  ip?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await firestore.collection('audit_logs').add({
    actorId: entry.actorId ?? null,
    action: entry.action,
    targetId: entry.targetId,
    ip: entry.ip ?? 'unknown',
    timestamp: new Date().toISOString(),
    ...(entry.metadata ? { metadata: entry.metadata } : {}),
  });
}
