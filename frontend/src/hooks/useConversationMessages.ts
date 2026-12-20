/**
 * Read-only Firestore listener for consent-gated chat.
 * Subscribes to `conversations/{pitchId}/messages` ONLY when `pitchStatus === "accepted"`.
 * Sending messages MUST go through POST /api/v1/conversations/:pitchId/messages.
 */

import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '@/auth/firebase';
import { isUserRole, type ChatMessage, type PitchStatus } from '@/types';

interface ConversationState {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
}

export function useConversationMessages(
  pitchId: string | null,
  pitchStatus: PitchStatus | null,
): ConversationState {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubscribe = Boolean(db && pitchId && pitchStatus === 'accepted');

  useEffect(() => {
    if (!canSubscribe || !db || !pitchId) {
      setMessages([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const messagesRef = collection(db, 'conversations', pitchId, 'messages');
    const orderedQuery = query(messagesRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(
      orderedQuery,
      (snapshot) => {
        const nextMessages: ChatMessage[] = snapshot.docs.map((doc) => {
          const data = doc.data();
          const rawCreatedAt = data.createdAt;
          const createdAt =
            typeof rawCreatedAt === 'string'
              ? rawCreatedAt
              : rawCreatedAt && typeof rawCreatedAt.toDate === 'function'
                ? rawCreatedAt.toDate().toISOString()
                : new Date().toISOString();

          return {
            id: doc.id,
            pitchId,
            senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
            senderRole: isUserRole(data.senderRole) ? data.senderRole : 'talent',
            senderName: typeof data.senderName === 'string' ? data.senderName : 'Participant',
            body: typeof data.body === 'string' ? data.body : '',
            createdAt,
          };
        });

        setMessages(nextMessages);
        setLoading(false);
      },
      (err) => {
        setError(err.message || 'Unable to listen to conversation messages.');
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [canSubscribe, pitchId]);

  return { messages, loading, error };
}
