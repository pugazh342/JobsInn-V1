import crypto from 'node:crypto';
import { admin, firestore } from '../../config/firebase';

export type NotificationType =
  | 'pitch_received'
  | 'pitch_accepted'
  | 'pitch_declined'
  | 'pipeline_stage_updated';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  pitchId?: string;
}

interface PushTokenDoc {
  userId: string;
  token: string;
  platform: 'web';
  updatedAt: string;
  createdAt?: string;
}

function tokenDocId(userId: string, token: string): string {
  const hash = crypto.createHash('sha256').update(`${userId}:${token}`).digest('hex').slice(0, 32);
  return `pt_${hash}`;
}

function isInvalidPushTokenError(code: string | undefined): boolean {
  return (
    code === 'messaging/registration-token-not-registered' ||
    code === 'messaging/invalid-registration-token' ||
    code === 'messaging/invalid-argument'
  );
}

export async function upsertPushToken(userId: string, token: string, platform: 'web'): Promise<void> {
  const now = new Date().toISOString();
  const id = tokenDocId(userId, token);
  const ref = firestore.collection('push_tokens').doc(id);
  const existing = await ref.get();
  await ref.set(
    {
      id,
      userId,
      token,
      platform,
      updatedAt: now,
      ...(existing.exists ? {} : { createdAt: now }),
    },
    { merge: true }
  );
}

export async function deletePushToken(userId: string, token: string): Promise<boolean> {
  const id = tokenDocId(userId, token);
  const ref = firestore.collection('push_tokens').doc(id);
  const doc = await ref.get();
  if (!doc.exists) return false;
  const data = (doc.data() || {}) as Partial<PushTokenDoc>;
  if (data.userId !== userId) return false;
  await ref.delete();
  return true;
}

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  const id = `ntf_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await firestore.collection('notifications').doc(id).set({
    id,
    userId: input.userId,
    type: input.type,
    title: input.title,
    message: input.message,
    ...(input.pitchId ? { pitchId: input.pitchId } : {}),
    read: false,
    createdAt: now,
  });
}

export async function sendWebPushSafe(input: {
  userId: string;
  title: string;
  body: string;
  link: string;
}): Promise<void> {
  try {
    const snap = await firestore.collection('push_tokens').where('userId', '==', input.userId).limit(20).get();
    if (snap.empty) return;

    const targets = snap.docs
      .map((doc) => ({ id: doc.id, ...(doc.data() as Partial<PushTokenDoc>) }))
      .filter((t): t is { id: string; userId: string; token: string; platform: 'web' } =>
        typeof t.id === 'string' && typeof t.token === 'string' && t.token.length > 0 && t.platform === 'web'
      );

    if (targets.length === 0) return;

    // Privacy: generic payload only. No candidate name/email/phone/resume URL/HR notes.
    const message = {
      token: '',
      notification: { title: input.title, body: input.body },
      data: {
        link: input.link,
        title: input.title,
        body: input.body,
      },
      webpush: {
        fcmOptions: { link: input.link },
        notification: {
          title: input.title,
          body: input.body,
        },
      },
    };

    await Promise.all(targets.map(async (target) => {
      try {
        await admin.messaging().send({ ...message, token: target.token });
      } catch (err: any) {
        const code = typeof err?.code === 'string' ? err.code : undefined;
        if (isInvalidPushTokenError(code)) {
          try {
            await firestore.collection('push_tokens').doc(target.id).delete();
          } catch {
            // ignore prune failure
          }
          return;
        }
        console.error('[push] send failed', { userId: input.userId, code });
      }
    }));
  } catch (error) {
    // Non-blocking by design.
    console.error('[push] sendWebPushSafe failed', { userId: input.userId, error });
  }
}

function pushCopyFor(input: CreateNotificationInput): { title: string; body: string; link: string } {
  switch (input.type) {
    case 'pitch_received':
      return { title: 'New pitch received on JobsIn', body: 'A recruiter sent you a new pitch. Open JobsIn to review it.', link: '/talent?tab=pitches' };
    case 'pitch_accepted':
      return { title: 'Pitch accepted on JobsIn', body: 'A candidate accepted a pitch. Open JobsIn for details.', link: '/recruiter?tab=pipeline' };
    case 'pitch_declined':
      return { title: 'Pitch update on JobsIn', body: 'A candidate responded to a pitch. Open JobsIn for details.', link: '/recruiter?tab=pipeline' };
    case 'pipeline_stage_updated':
      return { title: 'Application stage updated', body: 'Your application stage was updated on JobsIn.', link: '/talent?tab=pitches' };
    default:
      return { title: 'JobsIn update', body: 'You have a new update on JobsIn.', link: '/' };
  }
}

export async function createNotificationSafe(input: CreateNotificationInput): Promise<void> {
  try {
    await createNotification(input);
  } catch (error) {
    // Non-blocking by design: notification failures must never fail the primary mutation.
    console.error('Notification creation failed:', { type: input.type, userId: input.userId, pitchId: input.pitchId, error });
  }

  // Web push is also non-blocking and privacy-safe.
  const copy = pushCopyFor(input);
  void sendWebPushSafe({ userId: input.userId, title: copy.title, body: copy.body, link: copy.link });
}
