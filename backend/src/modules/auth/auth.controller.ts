/**
 * auth.controller.ts
 * Authentication and onboarding logic
 * Sets Firebase Custom Claims server-side
 * Creates base users/{uid} doc (and companies/{companyId} if company_admin)
 */

import { Request, Response } from 'express';
import { admin, firestore } from '../../config/firebase';
import { onboardSchema } from './auth.schema';
import { requireRole } from '../../middleware/requireRole';

export const onboard = async (req: Request, res: Response) => {
  try {
    // Validate onboard payload
    const result = onboardSchema.safeParse(req.body);

    if (!result.success) {
      const details = (result.error as any).issues ?? (result.error as any).errors ?? [];
      return res.status(400).json({ error: 'Invalid onboard data', details });
    }

    const { role } = result.data;

    // Prevent re-onboarding if a role claim already exists (409)
    // Check Firebase custom claims via uid from verified token
    const userId = req.user?.uid;

    if (userId) {
      try {
        const userRecord = await admin.auth().getUser(userId);
        const currentClaims = userRecord.customClaims;

        if (currentClaims && currentClaims.role) {
          return res.status(409).json({ error: 'Role already exists. User has already onboarded.' });
        }
      } catch (claimsError: any) {
        if (!claimsError || claimsError.code !== 'auth/user-not-found') {
          console.error('Error fetching user claims:', claimsError);
        }
      }
    }

    // Set Firebase Custom Claims server-side
    // Never set platform_admin via public onboarding
    const claimsToSet: Record<string, any> = {};

    if (role === 'talent') {
      claimsToSet.role = 'talent';
    } else if (role === 'company_admin') {
      claimsToSet.role = 'company_admin';
      claimsToSet.companyId = req.body.companyId || `company_${userId}_${Date.now()}`;
    }

    if (!userId) {
      return res.status(500).json({ error: 'User ID not available after token verification' });
    }

    await admin.auth().setCustomUserClaims(userId, claimsToSet);

    // Create users/{uid} doc in Firestore
    const userData: Record<string, any> = {
      uid: userId,
      role,
      email: req.user?.email,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (role === 'company_admin') {
      userData.companyId = claimsToSet.companyId;
    }

    await firestore.collection('users').doc(userId).set(userData, { merge: true });

    // If company_admin, also create companies/{companyId} doc with verificationStatus: "pending"
    if (role === 'company_admin' && claimsToSet.companyId) {
      const companyData: Record<string, any> = {
        name: req.body.companyName || `Company ${userId}`,
        domain: req.body.domain || '',
        logoUrl: '',
        industry: req.body.industry || '',
        size: req.body.size || '',
        website: req.body.website || '',
        verificationStatus: 'pending',
        dailyPitchLimit: 100,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await firestore.collection('companies').doc(claimsToSet.companyId).set(companyData, { merge: true });
    }

    return res.status(201).json({
      message: 'Onboarding successful',
      user: {
        uid: userId,
        role,
        email: req.user?.email,
      },
    });
  } catch (error: any) {
    console.error('Onboarding error:', error);

    // Handle specific error cases
    if (error.code === 'auth/email-already-exists') {
      return res.status(409).json({ error: 'Email already exists in Firebase Auth' });
    }
    if (error.code === 'auth/invalid-credential') {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    return res.status(500).json({ error: 'Internal server error during onboarding' });
  }
};

export default { onboard };