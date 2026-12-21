/**
 * pitches.router.ts
 * Pitches & Consent-Gated Chat endpoints.
 */

import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { requireVerifiedEmail } from '../../middleware/requireVerifiedEmail';
import { validate } from '../../middleware/validate';
import { combinedRateLimiter } from '../../middleware/rateLimiter';
import { firestore } from '../../config/firebase';
import { writeAuditLog } from '../../utils/auditLogger';
import { sanitizeMessageBody } from '../../utils/sanitize';
import { createNotificationSafe } from '../notifications/notifications.service';
import {
  createPitchNoteBodySchema,
  createPitchNoteParamsSchema,
  createPitchSchema,
  getPitchesQuerySchema,
  respondPitchBodySchema,
  respondPitchParamsSchema,
  sendMessageBodySchema,
  sendMessageParamsSchema,
  updatePitchStageBodySchema,
  updatePitchStageParamsSchema,
} from './pitches.schema';

const router = Router();

function toPitch(
  doc: FirebaseFirestore.DocumentSnapshot,
  talentPrivate?: Record<string, any> | null,
  options?: { includeInternal?: boolean }
) {
  const data = (doc.data() || {}) as Record<string, any>;
  const status = data.status === 'accepted' || data.status === 'declined' || data.status === 'expired' ? data.status : 'pending';
  const compensation = data.compensation && typeof data.compensation === 'object' ? data.compensation : {};
  const includeInternal = options?.includeInternal === true;

  const pitch: Record<string, any> = {
    id: doc.id,
    talentId: typeof data.talentId === 'string' ? data.talentId : '',
    talentAlias: typeof data.talentAlias === 'string' ? data.talentAlias : `Talent ${String(data.talentId || doc.id).slice(0, 6)}`,
    recruiterId: typeof data.recruiterId === 'string' ? data.recruiterId : '',
    recruiterName: typeof data.recruiterName === 'string' ? data.recruiterName : '',
    companyId: typeof data.companyId === 'string' ? data.companyId : '',
    companyName: typeof data.companyName === 'string' ? data.companyName : '',
    ...(typeof data.companyDomain === 'string' ? { companyDomain: data.companyDomain } : {}),
    ...(typeof data.companyVerified === 'boolean' ? { companyVerified: data.companyVerified } : {}),
    roleTitle: typeof data.roleTitle === 'string' ? data.roleTitle : '',
    location: typeof data.location === 'string' ? data.location : '',
    workMode: data.workMode === 'remote' || data.workMode === 'hybrid' || data.workMode === 'onsite' ? data.workMode : 'remote',
    compensation: {
      min: typeof compensation.min === 'number' ? compensation.min : Number(data.compMin ?? 0),
      max: typeof compensation.max === 'number' ? compensation.max : Number(data.compMax ?? 0),
      currency: typeof compensation.currency === 'string' ? compensation.currency : 'USD',
      period: compensation.period === 'monthly' ? 'monthly' : 'annual',
    },
    pitchMessage: typeof data.pitchMessage === 'string' ? data.pitchMessage : '',
    status,
    ...(typeof data.responseNote === 'string' && data.responseNote ? { responseNote: data.responseNote } : {}),
    ...(typeof data.pipelineStage === 'string' ? { pipelineStage: data.pipelineStage } : {}),
    ...(typeof data.stageUpdatedAt === 'string' ? { stageUpdatedAt: data.stageUpdatedAt } : {}),
    ...(typeof data.stageUpdatedBy === 'string' ? { stageUpdatedBy: data.stageUpdatedBy } : {}),
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
  };

  // PII unlock ONLY when accepted.
  if (status === 'accepted' && talentPrivate) {
    if (typeof talentPrivate.fullName === 'string') pitch.talentName = talentPrivate.fullName;
    if (typeof talentPrivate.email === 'string') pitch.talentEmail = talentPrivate.email;
  }

  // Internal HR notes/ratings are company-only and MUST NEVER be returned to talent.
  if (includeInternal) {
    if (typeof data.hrRating === 'number') pitch.hrRating = data.hrRating;
    if (Array.isArray(data.internalNotes)) {
      pitch.internalNotes = data.internalNotes
        .filter((n: unknown) => n && typeof n === 'object')
        .map((n: any) => ({
          id: typeof n.id === 'string' ? n.id : '',
          note: typeof n.note === 'string' ? n.note : '',
          ...(typeof n.rating === 'number' ? { rating: n.rating } : {}),
          authorUid: typeof n.authorUid === 'string' ? n.authorUid : '',
          companyId: typeof n.companyId === 'string' ? n.companyId : '',
          createdAt: typeof n.createdAt === 'string' ? n.createdAt : '',
        }));
    }
  }

  return pitch;
}

async function getCompany(companyId: string): Promise<Record<string, any> | null> {
  const doc = await firestore.collection('companies').doc(companyId).get();
  if (!doc.exists) return null;
  return { id: doc.id, ...(doc.data() as Record<string, any>) };
}

async function getDailyPitchCount(recruiterId: string): Promise<number> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const startIso = start.toISOString();
  const snap = await firestore
    .collection('pitches')
    .where('recruiterId', '==', recruiterId)
    .where('createdAt', '>=', startIso)
    .get();
  return snap.size;
}

// POST /api/v1/pitches (recruiter, company_admin)
router.post(
  '/pitches',
  verifyToken,
  requireRole(['recruiter', 'company_admin']),
  requireVerifiedEmail,
  combinedRateLimiter,
  validate(createPitchSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      const companyId = req.user?.companyId;
      if (!uid || !companyId) {
        return res.status(403).json({ error: 'Company context required' });
      }

      const company = await getCompany(companyId);
      if (!company) return res.status(403).json({ error: 'Company not found' });
      if (company.verificationStatus !== 'verified') {
        return res.status(403).json({ error: 'Unverified company. Company must be verified to send pitches.' });
      }

      const dailyLimit = typeof company.dailyPitchLimit === 'number' ? company.dailyPitchLimit : 100;
      const usedToday = await getDailyPitchCount(uid);
      if (usedToday >= dailyLimit) {
        return res.status(429).json({ error: 'Daily pitch quota exceeded' });
      }

      const body = req.body as {
        talentId: string;
        roleTitle: string;
        location: string;
        workMode: 'remote' | 'hybrid' | 'onsite';
        compensation: { min: number; max: number; currency: string; period: 'annual' | 'monthly' };
        pitchMessage: string;
      };

      // Ensure talent exists (public profile) before creating pitch.
      const talentPublicDoc = await firestore.collection('talent_public').doc(body.talentId).get();
      if (!talentPublicDoc.exists) {
        return res.status(404).json({ error: 'Talent not found' });
      }
      const talentPublic = (talentPublicDoc.data() || {}) as Record<string, any>;
      const talentAlias =
        typeof talentPublic.alias === 'string' && talentPublic.alias
          ? talentPublic.alias
          : `Talent ${body.talentId.slice(0, 6)}`;

      const now = new Date();
      const expiresAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      const pitchId = `pitch_${crypto.randomUUID()}`;
      const pitchData = {
        companyId,
        recruiterId: uid,
        recruiterName: typeof req.user?.email === 'string' ? req.user.email : '',
        companyName: typeof company.name === 'string' ? company.name : '',
        companyDomain: typeof company.domain === 'string' ? company.domain : '',
        companyVerified: true,
        talentId: body.talentId,
        talentAlias,
        roleTitle: body.roleTitle,
        employmentType: body.compensation.period === 'monthly' ? 'contract' : 'full_time',
        location: body.location,
        workMode: body.workMode,
        compensation: body.compensation,
        compMin: body.compensation.min,
        compMax: body.compensation.max,
        locationPolicy: body.workMode,
        pitchMessage: body.pitchMessage,
        status: 'pending' as const,
        expiresAt: expiresAt.toISOString(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      await firestore.collection('pitches').doc(pitchId).set(pitchData, { merge: false });

      // Non-blocking notification (must never fail the pitch creation).
      void createNotificationSafe({
        userId: body.talentId,
        type: 'pitch_received',
        title: 'New structured pitch received',
        message: `${pitchData.companyName || 'A verified company'} sent you a pitch for ${pitchData.roleTitle}.`,
        pitchId,
      });

      return res.status(201).json(toPitch({ id: pitchId, data: () => pitchData } as any));
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/v1/pitches (talent, recruiter, company_admin)
router.get(
  '/pitches',
  verifyToken,
  requireRole(['talent', 'recruiter', 'company_admin']),
  combinedRateLimiter,
  validate(getPitchesQuerySchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      const role = req.user?.role;
      const companyId = req.user?.companyId;
      if (!uid || !role) return res.status(401).json({ error: 'Authentication required' });

      let query: FirebaseFirestore.Query = firestore.collection('pitches');
      if (role === 'talent') {
        query = query.where('talentId', '==', uid);
      } else if (role === 'company_admin') {
        if (!companyId) return res.status(403).json({ error: 'Company context required' });
        query = query.where('companyId', '==', companyId);
      } else {
        // recruiter
        query = query.where('recruiterId', '==', uid);
      }

      const snap = await query.get();
      const includeInternal = role === 'recruiter' || role === 'company_admin';
      const pitches = await Promise.all(
        snap.docs.map(async (doc) => {
          const data = doc.data() as Record<string, any>;
          let talentPrivate: Record<string, any> | null = null;
          if (data.status === 'accepted' && typeof data.talentId === 'string') {
            const privateDoc = await firestore.collection('talent_private').doc(data.talentId).get();
            if (privateDoc.exists) talentPrivate = privateDoc.data() as Record<string, any>;
          }
          return toPitch(doc, talentPrivate, { includeInternal });
        })
      );

      pitches.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return res.status(200).json(pitches);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/v1/pitches/:id/respond (talent)
router.patch(
  '/pitches/:id/respond',
  verifyToken,
  requireRole(['talent']),
  combinedRateLimiter,
  validate(respondPitchParamsSchema, 'params'),
  validate(respondPitchBodySchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });

      const { id } = req.params as { id: string };
      const { decision, note } = req.body as { decision: 'accepted' | 'declined'; note?: string };
      const pitchRef = firestore.collection('pitches').doc(id);
      const pitchDoc = await pitchRef.get();
      if (!pitchDoc.exists) return res.status(404).json({ error: 'Pitch not found' });

      const pitch = (pitchDoc.data() || {}) as Record<string, any>;
      if (pitch.talentId !== uid) {
        return res.status(403).json({ error: 'Permission denied. This pitch does not belong to you.' });
      }
      if (pitch.status !== 'pending') {
        return res.status(403).json({ error: 'Pitch cannot be responded to. Pitch is not pending.' });
      }

      const expiresAt = typeof pitch.expiresAt === 'string' ? Date.parse(pitch.expiresAt) : NaN;
      if (!Number.isNaN(expiresAt) && expiresAt < Date.now()) {
        await pitchRef.set({ status: 'expired', updatedAt: new Date().toISOString() }, { merge: true });
        return res.status(403).json({ error: 'Pitch has expired.' });
      }

      const now = new Date().toISOString();
      await pitchRef.set(
        {
          status: decision,
          ...(note ? { responseNote: note } : {}),
          respondedAt: now,
          updatedAt: now,
        },
        { merge: true }
      );

      if (decision === 'accepted') {
        await writeAuditLog({
          actorId: uid,
          action: 'PITCH_ACCEPTED',
          targetId: id,
          ip: req.ip,
          metadata: {
            talentId: pitch.talentId,
            recruiterId: pitch.recruiterId,
            companyId: pitch.companyId,
          },
        });
      }

      if (typeof pitch.recruiterId === 'string' && pitch.recruiterId) {
        void createNotificationSafe({
          userId: pitch.recruiterId,
          type: decision === 'accepted' ? 'pitch_accepted' : 'pitch_declined',
          title: decision === 'accepted' ? 'Pitch accepted' : 'Pitch declined',
          message:
            decision === 'accepted'
              ? `Your pitch for ${String(pitch.roleTitle || 'a role')} was accepted.`
              : `Your pitch for ${String(pitch.roleTitle || 'a role')} was declined.`,
          pitchId: id,
        });
      }

      const updatedDoc = await pitchRef.get();
      let talentPrivate: Record<string, any> | null = null;
      if (decision === 'accepted' && typeof pitch.talentId === 'string') {
        const privateDoc = await firestore.collection('talent_private').doc(pitch.talentId).get();
        if (privateDoc.exists) talentPrivate = privateDoc.data() as Record<string, any>;
      }

      return res.status(200).json(toPitch(updatedDoc, talentPrivate));
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/v1/conversations/:pitchId/messages (talent, recruiter, company_admin)
router.post(
  '/conversations/:pitchId/messages',
  verifyToken,
  requireRole(['talent', 'recruiter', 'company_admin']),
  combinedRateLimiter,
  validate(sendMessageParamsSchema, 'params'),
  validate(sendMessageBodySchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      const role = req.user?.role;
      if (!uid || !role) return res.status(401).json({ error: 'Authentication required' });

      const { pitchId } = req.params as { pitchId: string };
      const bodyRaw = typeof req.body?.body === 'string' ? req.body.body : '';
      const body = sanitizeMessageBody(bodyRaw);
      if (!body) {
        return res.status(400).json({ error: 'Message body is required' });
      }

      const pitchDoc = await firestore.collection('pitches').doc(pitchId).get();
      if (!pitchDoc.exists) return res.status(404).json({ error: 'Pitch not found' });
      const pitch = (pitchDoc.data() || {}) as Record<string, any>;

      if (pitch.status !== 'accepted') {
        return res.status(403).json({ error: 'Cannot send messages. Pitch must be accepted.' });
      }

      const isTalent = pitch.talentId === uid;
      const isRecruiter = pitch.recruiterId === uid;
      // company_admin may participate if they belong to the same company as the pitch
      const isCompanyAdmin = role === 'company_admin' && !!req.user?.companyId && pitch.companyId === req.user.companyId;
      if (!isTalent && !isRecruiter && !isCompanyAdmin) {
        return res.status(403).json({ error: 'Permission denied. You are not a participant in this pitch.' });
      }

      const now = new Date().toISOString();
      const messageId = `msg_${crypto.randomUUID()}`;
      const message = {
        id: messageId,
        pitchId,
        senderUid: uid,
        senderRole: role,
        senderName: typeof req.user?.email === 'string' ? req.user.email : uid,
        body,
        createdAt: now,
      };

      await firestore
        .collection('conversations')
        .doc(pitchId)
        .collection('messages')
        .doc(messageId)
        .set(message, { merge: false });

      return res.status(201).json(message);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/v1/pitches/:id/stage (recruiter, company_admin)
router.patch(
  '/pitches/:id/stage',
  verifyToken,
  requireRole(['recruiter', 'company_admin']),
  requireVerifiedEmail,
  combinedRateLimiter,
  validate(updatePitchStageParamsSchema, 'params'),
  validate(updatePitchStageBodySchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      const companyId = req.user?.companyId;
      if (!uid || !companyId) {
        return res.status(403).json({ error: 'Company context required' });
      }

      const { id } = req.params as { id: string };
      const { pipelineStage } = req.body as {
        pipelineStage: 'shortlisted' | 'interviewing' | 'offer' | 'rejected' | 'hired';
      };

      const pitchRef = firestore.collection('pitches').doc(id);
      const pitchDoc = await pitchRef.get();
      if (!pitchDoc.exists) return res.status(404).json({ error: 'Pitch not found' });

      const pitch = (pitchDoc.data() || {}) as Record<string, any>;
      if (pitch.companyId !== companyId) {
        return res.status(403).json({ error: 'Permission denied. Pitch does not belong to your company.' });
      }
      if (pitch.status !== 'accepted') {
        return res.status(403).json({ error: 'Pitch must be accepted before it can be moved in the shortlist/ATS pipeline.' });
      }

      const now = new Date().toISOString();
      await pitchRef.set(
        {
          pipelineStage,
          stageUpdatedAt: now,
          stageUpdatedBy: uid,
          updatedAt: now,
        },
        { merge: true }
      );

      if (typeof pitch.talentId === 'string' && pitch.talentId) {
        void createNotificationSafe({
          userId: pitch.talentId,
          type: 'pipeline_stage_updated',
          title: 'Application stage updated',
          message: `Your application stage was updated to ${pipelineStage}.`,
          pitchId: id,
        });
      }

      const updatedDoc = await pitchRef.get();
      let talentPrivate: Record<string, any> | null = null;
      if (typeof pitch.talentId === 'string') {
        const privateDoc = await firestore.collection('talent_private').doc(pitch.talentId).get();
        if (privateDoc.exists) talentPrivate = privateDoc.data() as Record<string, any>;
      }

      return res.status(200).json(toPitch(updatedDoc, talentPrivate, { includeInternal: true }));
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/v1/pitches/:id/notes (recruiter, company_admin)
router.post(
  '/pitches/:id/notes',
  verifyToken,
  requireRole(['recruiter', 'company_admin']),
  requireVerifiedEmail,
  combinedRateLimiter,
  validate(createPitchNoteParamsSchema, 'params'),
  validate(createPitchNoteBodySchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      const companyId = req.user?.companyId;
      if (!uid || !companyId) {
        return res.status(403).json({ error: 'Company context required' });
      }

      const { id } = req.params as { id: string };
      const { rating, note } = req.body as { rating?: number; note: string };

      const pitchRef = firestore.collection('pitches').doc(id);
      const pitchDoc = await pitchRef.get();
      if (!pitchDoc.exists) return res.status(404).json({ error: 'Pitch not found' });

      const pitch = (pitchDoc.data() || {}) as Record<string, any>;
      if (pitch.companyId !== companyId) {
        return res.status(403).json({ error: 'Permission denied. Pitch does not belong to your company.' });
      }
      if (pitch.status !== 'accepted') {
        return res.status(403).json({ error: 'Pitch must be accepted before adding internal HR notes/ratings.' });
      }

      const now = new Date().toISOString();
      const noteEntry: Record<string, unknown> = {
        id: `note_${crypto.randomUUID()}`,
        note: note.trim(),
        ...(typeof rating === 'number' ? { rating } : {}),
        authorUid: uid,
        companyId,
        createdAt: now,
      };

      const existingNotes = Array.isArray(pitch.internalNotes) ? pitch.internalNotes : [];
      const updates: Record<string, unknown> = {
        internalNotes: [...existingNotes, noteEntry],
        updatedAt: now,
      };
      if (typeof rating === 'number') {
        updates.hrRating = rating;
      }

      await pitchRef.set(updates, { merge: true });

      const updatedDoc = await pitchRef.get();
      let talentPrivate: Record<string, any> | null = null;
      if (typeof pitch.talentId === 'string') {
        const privateDoc = await firestore.collection('talent_private').doc(pitch.talentId).get();
        if (privateDoc.exists) talentPrivate = privateDoc.data() as Record<string, any>;
      }

      return res.status(201).json(toPitch(updatedDoc, talentPrivate, { includeInternal: true }));
    } catch (error) {
      next(error);
    }
  }
);

export default router;
