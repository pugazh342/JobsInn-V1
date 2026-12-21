import crypto from 'node:crypto';
import { firestore } from '../../config/firebase';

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

export async function createNotificationSafe(input: CreateNotificationInput): Promise<void> {
  try {
    await createNotification(input);
  } catch (error) {
    // Non-blocking by design: notification failures must never fail the primary mutation.
    console.error('Notification creation failed:', { type: input.type, userId: input.userId, pitchId: input.pitchId, error });
  }
}
