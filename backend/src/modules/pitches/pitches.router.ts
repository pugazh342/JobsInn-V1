/**
 * pitches.router.ts
 * Pitches & Consent-Gated Chat endpoints
 * POST /api/v1/pitches (recruiter, company_admin)
 * PATCH /api/v1/pitches/:id/respond (talent)
 * POST /api/v1/conversations/:pitchId/messages (talent, recruiter)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { admin, firestore } from '../../config/firebase';

const router = Router();

// POST /api/v1/pitches
// recruiter, company_admin — verified company check, daily quota, mandatory compMin/compMax, 14-day expiresAt

router.post(
  '/pitches',
  verifyToken,
  requireRole(['recruiter', 'company_admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      const userRole = req.user?.role;

      if (!uid) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Verified company check (for recruiter role)
      if (userRole === 'recruiter') {
        const companyDoc = await firestore.collection('companies')
          .where('companyId', '==', uid)
          .where('verificationStatus', '==', 'verified')
          .limit(1)
          .get();

        if (companyDoc.empty) {
          return res.status(403).json({
            error: 'Unverified company. Company must have verificationStatus === "verified" to send pitches.',
          });
        }
      }

      // For company_admin, check their company is verified
      if (userRole === 'company_admin') {
        const companyDoc = await firestore.collection('companies')
          .where('companyId', '==', uid)
          .limit(1)
          .get();

        if (companyDoc.empty) {
          return res.status(403).json({ error: 'Company not found' });
        }

        const companyData = companyDoc.docs[0].data();
        if (companyData.verificationStatus !== 'verified') {
          return res.status(403).json({
            error: 'Unverified company. Company must have verificationStatus === "verified" to send pitches.',
          });
        }
      }

      // Daily quota check
      const today = new Date().toISOString().split('T')[0];
      const pitchesToday = await firestore.collection('pitches')
        .where('recruiterId', '==', uid)
        .where('createdAt', '>=', today)
        .get();

      const maxPitchesPerDay = 50; // Default limit
      const pitchCount = pitchesToday.size;
      if (pitchCount >= maxPitchesPerDay) {
        return res.status(403).json({
          error: 'Daily pitch quota exceeded. Maximum 50 pitches per day.',
        });
      }

      // Mandatory compMin/compMax check
      const compMin = req.body.compMin;
      const compMax = req.body.compMax;

      if (compMin === undefined || compMax === undefined) {
        return res.status(400).json({
          error: 'Mandatory compensation range required. Both compMin and compMax must be provided.',
        });
      }

      // 14-day expiresAt
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 14);
      const expiresAtISO = expiresAt.toISOString();

      const pitchId = `pitch_${uid}_${Date.now()}`;

      const pitchData = {
        pitchId,
        recruiterId: uid,
        talentId: req.body.talentId,
        roleTitle: req.body.roleTitle,
        location: req.body.location,
        workMode: req.body.workMode,
        compensation: {
          compMin,
          compMax,
          currency: req.body.compensation?.currency || 'USD',
          period: req.body.compensation?.period || 'annual',
        },
        locationPolicy: req.body.location,
        pitchMessage: req.body.pitchMessage,
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        expiresAt: expiresAtISO,
      };

      await firestore.collection('pitches').doc(pitchId).set(pitchData);

      return res.status(201).json({
        pitchId,
        status: 'pending',
      });
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/v1/pitches/:id/respond
// talent — accept/decline, unlocks talent_private + chat, logs PITCH_ACCEPTED

router.patch(
  '/pitches/:id/respond',
  verifyToken,
  requireRole(['talent']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pitchId = req.params.id;
      const uid = req.user?.uid;
      const decision = req.body.decision;

      if (!decision || !(decision === 'accepted' || decision === 'declined')) {
        return res.status(400).json({ error: 'Invalid decision. Must be "accepted" or "declined".' });
      }

      if (!uid) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Check pitch status and ownership
      const pitchDoc = await firestore.collection('pitches').doc(pitchId).get();

      if (!pitchDoc.exists) {
        return res.status(404).json({ error: 'Pitch not found' });
      }

      const pitchData = pitchDoc.data() as {
        talentId: string;
        recruiterId: string;
        status: string;
        [key: string]: any;
      };

      if (pitchData.talentId !== uid) {
        return res.status(403).json({
          error: 'Permission denied. This pitch does not belong to you.',
        });
      }

      if (pitchData.status !== 'pending') {
        return res.status(403).json({
          error: 'Pitch cannot be responded to. Pitch is not in pending status.',
        });
      }

      // Update pitch status
      await firestore.collection('pitches').doc(pitchId).update({
        status: decision,
        respondedAt: new Date().toISOString(),
      });

      // If accepted, unlock talent_private and mark for chat
      if (decision === 'accepted') {
        // Mark that the pitch was accepted - this enables talent_private access
        await firestore.collection('pitches').doc(pitchId).update({
          status: 'accepted',
        });
      }

      // Log PITCH_ACCEPTED or PITCH_DECLINED audit event
      const auditAction = decision === 'accepted' ? 'PITCH_ACCEPTED' : 'PITCH_DECLINED';

      await firestore.collection('audit_logs').add({
        actorId: uid,
        action: auditAction,
        targetId: pitchId,
        ip: req.ip || 'unknown',
        timestamp: new Date().toISOString(),
        metadata: {
          decision,
          talentId: pitchData.talentId,
          recruiterId: pitchData.recruiterId,
        },
      });

      return res.status(200).json({
        pitchId,
        status: decision,
        message: decision === 'accepted' ? 'Pitch accepted. talent_private now accessible, chat unlocked.' : 'Pitch declined.',
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/v1/conversations/:pitchId/messages
// talent, recruiter — requires pitch.status === "accepted" and participant ownership

router.post(
  '/conversations/:pitchId/messages',
  verifyToken,
  requireRole(['talent', 'recruiter']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pitchId = req.params.pitchId;
      const uid = req.user?.uid;
      const userRole = req.user?.role;

      if (!uid) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Check pitch status and ownership
      const pitchDoc = await firestore.collection('pitches').doc(pitchId).get();

      if (!pitchDoc.exists) {
        return res.status(404).json({ error: 'Pitch not found' });
      }

      const pitchData = pitchDoc.data() as {
        status: string;
        talentId: string;
        recruiterId: string;
        [key: string]: any;
      };

      if (pitchData.status !== 'accepted') {
        return res.status(403).json({
          error: 'Cannot send messages. Pitch must have status "accepted".',
        });
      }

      // Check participant ownership
      const isTalent = pitchData.talentId === uid;
      const isRecruiter = pitchData.recruiterId === uid;

      if (!isTalent && !isRecruiter) {
        return res.status(403).json({
          error: 'Permission denied. You are not a participant in this pitch.',
        });
      }

      const { body } = req.body;

      if (!body) {
        return res.status(400).json({ error: 'Message body is required' });
      }

      const messageId = `message_${uid}_${Date.now()}`;

      await firestore.collection('messages').doc(messageId).set({
        pitchId,
        senderId: uid,
        senderRole: userRole,
        body,
        status: 'unread',
        createdAt: new Date().toISOString(),
      });

      return res.status(201).json({
        messageId,
        pitchId,
        senderId: uid,
        role: userRole,
        body,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;