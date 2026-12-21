import { Router, Request, Response, NextFunction } from 'express';
import { verifyToken } from '../../middleware/verifyToken';
import { combinedRateLimiter } from '../../middleware/rateLimiter';
import { validate } from '../../middleware/validate';
import { firestore } from '../../config/firebase';
import { deletePushSubscriptionSchema, pushSubscriptionSchema } from './notifications.schema';
import { deletePushToken, upsertPushToken } from './notifications.service';

const router = Router();

function toNotification(doc: FirebaseFirestore.DocumentSnapshot) {
  const data = (doc.data() || {}) as Record<string, unknown>;
  return {
    id: doc.id,
    userId: typeof data.userId === 'string' ? data.userId : '',
    type: typeof data.type === 'string' ? data.type : '',
    title: typeof data.title === 'string' ? data.title : '',
    message: typeof data.message === 'string' ? data.message : '',
    ...(typeof data.pitchId === 'string' && data.pitchId ? { pitchId: data.pitchId } : {}),
    read: data.read === true,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
  };
}

// GET /api/v1/notifications
router.get(
  '/',
  verifyToken,
  combinedRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });

      const snap = await firestore
        .collection('notifications')
        .where('userId', '==', uid)
        .limit(100)
        .get();

      const all = snap.docs
        .map(toNotification)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

      const unreadCount = all.filter((n) => !n.read).length;
      const notifications = all.slice(0, 25);

      return res.status(200).json({ notifications, unreadCount });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/v1/notifications/push-subscription
router.post(
  '/push-subscription',
  verifyToken,
  combinedRateLimiter,
  validate(pushSubscriptionSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });
      const body = req.body as { token: string; platform: 'web' };
      await upsertPushToken(uid, body.token, body.platform);
      return res.status(200).json({ ok: true });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/v1/notifications/push-subscription
router.delete(
  '/push-subscription',
  verifyToken,
  combinedRateLimiter,
  validate(deletePushSubscriptionSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });
      const body = req.body as { token: string };
      const deleted = await deletePushToken(uid, body.token);
      return res.status(200).json({ ok: true, deleted });
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/v1/notifications/read-all
router.patch(
  '/read-all',
  verifyToken,
  combinedRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });

      const snap = await firestore
        .collection('notifications')
        .where('userId', '==', uid)
        .where('read', '==', false)
        .limit(100)
        .get();

      if (snap.empty) {
        return res.status(200).json({ updated: 0 });
      }

      const batch = firestore.batch();
      snap.docs.forEach((doc) => batch.set(doc.ref, { read: true }, { merge: true }));
      await batch.commit();

      return res.status(200).json({ updated: snap.size });
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/v1/notifications/:id/read
router.patch(
  '/:id/read',
  verifyToken,
  combinedRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });

      const { id } = req.params as { id: string };
      const ref = firestore.collection('notifications').doc(id);
      const doc = await ref.get();
      if (!doc.exists) return res.status(404).json({ error: 'Notification not found' });

      const data = (doc.data() || {}) as Record<string, unknown>;
      if (data.userId !== uid) {
        return res.status(403).json({ error: 'Permission denied.' });
      }

      await ref.set({ read: true }, { merge: true });
      return res.status(200).json({ id, read: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
