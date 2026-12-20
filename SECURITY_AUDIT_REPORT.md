# JobsInn — Final Security Audit Report (Re-Verification)

**Date:** 2026-12-20  
**Scope (audited):** `backend/`, `frontend/`, `firebase/`, `infra/` (workspace as-is).  
**Method:** Static evidence audit + command verification (`pnpm run typecheck`, `pnpm test`). No frontend/infra source modified in this pass; fixes applied in `backend/` and `firebase/`.

## VERDICT: **GO** (blocking CRITICAL/HIGH findings remediated)

Blocking findings from the previous NO-GO were remediated and re-verified. Residual non-blocking hardening items remain (see below).

---

## Re-Verification Summary (Blocking Fixes)

| Prior blocker | Status | Evidence |
|---|---|---|
| Talent profile route not mounted; middleware chain missing | **FIXED** | `backend/src/server.ts:13,41-48` mounts `talentProfileRouter` under `/api/v1`. `backend/src/modules/talent/talent.profile.router.ts:20-27` enforces `verifyToken → requireRole(['talent']) → combinedRateLimiter → validate(userProfileSchema,'body')` and splits to `talent_public`/`talent_private` (PII only in private). |
| Resume routes missing middleware chain + Zod validation | **FIXED** | `backend/src/modules/resumes/resume.router.ts:26-33` (upload-signature) and `83-90` (resume-url) enforce full chain with `combinedRateLimiter` + Zod (`resume.schema.ts`). |
| Cloudinary vault used placeholder signatures/URLs | **FIXED** | `backend/src/config/cloudinary.ts` configures real Cloudinary v2 SDK. Upload: `cloudinary.utils.api_sign_request({timestamp,folder,public_id,type:'authenticated',resource_type:'raw',allowed_formats:'pdf'}, process.env.CLOUDINARY_API_SECRET)` (`resume.router.ts:50-63`). Download: `cloudinary.utils.private_download_url(publicId,'pdf',{resource_type:'raw',type:'authenticated',expires_at: Math.floor(Date.now()/1000)+300})` (`resume.router.ts:139-144`) — strict 5-min TTL. Accepted+ownership+`RESUME_SIGNED_URL_ISSUED` audit preserved (`resume.router.ts:106-159`). |
| Auth onboard chain exception undocumented | **FIXED (documented exception)** | `backend/src/modules/auth/auth.router.ts:24-37` keeps `verifyToken → onboardRateLimiter(uidRateLimiter) → validate(onboardSchema,'body')` with inline comment: no `requireRole` because onboarding occurs before role claim exists; controller rejects existing roles with 409. |
| Firestore rules/indexes missing | **FIXED** | `firebase/firestore.rules` deny-by-default (`allow read, write: if false;` root) + owner-only reads for `users/{uid}`, `talent_public/{uid}`, `talent_private/{uid}`; participant-only reads for `pitches/{pitchId}`; accepted-pitch participant-only reads for `conversations/{pitchId}/messages/{msgId}`. `firebase/firestore.indexes.json` includes composite indexes for `talent_public` discovery and `pitches` (`recruiterId+createdAt`, `talentId+createdAt`, `companyId+createdAt`). |
| `.env.example` secret-shaped values | **FIXED** | `backend/.env.example` sanitized to obvious placeholders (`REPLACE_WITH_*`, no real-looking secrets/private key material). |

---

## Required Checks (Re-verified)

| Required check | Verdict | Evidence |
|---|---|---|
| Zero client-side Firestore writes (`setDoc/addDoc/updateDoc/deleteDoc/writeBatch/runTransaction` in `frontend/src`) | **PASS** | No matches in `frontend/src/**` grep; frontend uses REST API (`frontend/src/api/*`). |
| `GET /api/v1/discovery/talent` never touches `talent_private` and strips `blockedDomains` | **PASS** | `backend/src/modules/discovery/discovery.router.ts:49-52` queries `talent_public` only; blocklist enforced via `experiencedMeta.blockedDomains` (`58-74`); returned cards do not include `blockedDomains`/PII (`76-107`). |
| `GET /api/v1/pitches` returns `talent_private` only when `pitch.status === "accepted"` | **PASS** | `backend/src/modules/pitches/pitches.router.ts:72-77,211-218`. |
| Protected routes enforce `verifyToken → requireRole → rateLimiter → validate` and read role/companyId from Firebase custom claims | **PASS (with documented onboarding exception)** | Claims source: `backend/src/middleware/verifyToken.ts:27-37`. Full chain on companies/admin/discovery/pitches/resume/talent-profile routes. Onboarding exception documented (`auth.router.ts:24-37`, no role claim yet; controller enforces 409 on existing role). |
| Cloudinary vault: upload-signature locks raw+authenticated+PDF<=5MB; resume-url enforces accepted + 5-min TTL + audit_logs | **PASS** | Upload: Zod enforces PDF content type + <=5MB (`resumes/resume.schema.ts`), signed params locked to raw/authenticated/allowed_formats=pdf (`resume.router.ts:44-75`). Resume URL: accepted + ownership checks, 5-min TTL via `expires_at`, real `private_download_url`, audit `RESUME_SIGNED_URL_ISSUED` (`resume.router.ts:96-159`). |
| `.gitignore` excludes `.env`, `node_modules/`, `dist/`; no backend secrets in frontend/ or `VITE_*` | **PASS** | `.gitignore` contains `.env`, `node_modules/`, `dist/`. No backend secret keys in frontend source; only public `VITE_FIREBASE_*` client vars. `.env.example` sanitized. |

---

## Verification Commands (passed)

- `cd backend && pnpm run typecheck` — **exit 0**
- `cd backend && pnpm test` — **exit 0**

**Test result:** 4 files passed, 31 tests passed (`auth.test.ts`, `company-admin.test.ts`, `marketplace-security.test.ts`, `talent-resume-security.test.ts`).

New/updated coverage includes:
- mounted `PUT /api/v1/talent/profile` (401/403/400/200 split into `talent_public` + `talent_private`)
- real Cloudinary signing calls (mocked `cloudinary.utils.api_sign_request` + `private_download_url`) asserting raw/authenticated/pdf/5-min TTL params and `RESUME_SIGNED_URL_ISSUED` audit log.

---

## Residual (Non-blocking) Hardening Notes

- **LOW:** Firestore rules/indexes are authored but must be deployed to the target Firebase project (Admin SDK bypasses rules; rules protect any client access).
- **LOW:** `.gitignore` can be further tightened (`.env.*`, key/cert/service-account patterns) as defense-in-depth.
- **LOW:** Resume public-id persistence/confirmation flow should be completed when upload client is wired (signed upload currently enforces locked params).
- **LOW:** Replace console error logging with redacted structured logging for production.

**Final status: GO (with residual low-risk hardening notes).**