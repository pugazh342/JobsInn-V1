/**
 * Consent-Gated Chat Panel.
 * - Reads messages via Firestore `onSnapshot` ONLY when `pitch.status === "accepted"`.
 * - Sends messages strictly through `POST /api/v1/conversations/:pitchId/messages`.
 */

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, Lock, MessageSquare, Send, X } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '@/auth';
import { useSendMessageMutation } from '@/api';
import { useConversationMessages } from '@/hooks/useConversationMessages';
import { formatDateTime } from '@/lib/format';
import type { Pitch } from '@/types';

interface ConsentChatPanelProps {
  pitch: Pitch;
  onClose?: () => void;
}

export function ConsentChatPanel({ pitch, onClose }: ConsentChatPanelProps) {
  const { user } = useAuth();
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const isAccepted = pitch.status === 'accepted';
  const { messages, loading, error } = useConversationMessages(
    isAccepted ? pitch.id : null,
    isAccepted ? pitch.status : null,
  );
  const sendMutation = useSendMessageMutation(pitch.id);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !isAccepted || sendMutation.isPending) return;

    await sendMutation.mutateAsync({ body: trimmed });
    setDraft('');
  };

  return (
    <div className="flex h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="h-4 w-4 text-indigo-600" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{pitch.roleTitle}</h3>
            <p className="text-xs text-slate-500">
              {pitch.companyName} · {pitch.talentName ?? pitch.talentAlias}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {!isAccepted ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Lock className="h-5 w-5" />
          </span>
          <h4 className="mt-4 text-sm font-semibold text-slate-900">
            Conversation locked until consent
          </h4>
          <p className="mt-1 max-w-xs text-xs text-slate-500">
            Realtime messaging and identity details unlock only after the talent accepts this
            pitch.
          </p>
        </div>
      ) : (
        <>
          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {loading ? (
              <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Connecting to realtime thread…
              </div>
            ) : error ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                {error}
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <p className="text-sm font-medium text-slate-700">Mutual match unlocked!</p>
                <p className="mt-1 text-xs text-slate-500">
                  Start the conversation below. Messages are verified and stored via the JobsInn
                  API.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isOwn = msg.senderUid === user?.uid;
                return (
                  <div
                    key={msg.id}
                    className={clsx('flex flex-col', isOwn ? 'items-end' : 'items-start')}
                  >
                    <span className="mb-1 text-[11px] font-medium text-slate-500">
                      {isOwn ? 'You' : msg.senderName} · {formatDateTime(msg.createdAt)}
                    </span>
                    <div
                      className={clsx(
                        'max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                        isOwn
                          ? 'rounded-tr-sm bg-indigo-600 text-white'
                          : 'rounded-tl-sm bg-slate-100 text-slate-800',
                      )}
                    >
                      {msg.body}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {sendMutation.isError && (
            <div className="border-t border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-700">
              {sendMutation.error instanceof Error
                ? sendMutation.error.message
                : 'Failed to send message.'}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 bg-white px-4 py-3"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a message…"
              maxLength={2000}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sendMutation.isPending}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              aria-label="Send message"
            >
              {sendMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
