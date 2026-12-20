# JobsInn — Independent Phase 4 Security Audit Report

**Date:** 2026-12-20  
**Scope audited (present in workspace):** `backend/src/**`, `backend/tests/**`, `backend/package.json`, `backend/.env.example`, `frontend/vercel.json`, `infra/**`, root files.  
**Scope missing (not present):** `frontend/src/**`, `firebase/firestore.rules`, `firebase/firestore.indexes.json`, most backend modules/routes (`talent`, `companies`, `pitches`, `resumes`, `admin`, `conversations`), `/.gitignore`.  
**Method:** Manual code review + targeted pattern grep. No backend/frontend source code was modified.  
**Task 1 (applied):** `frontend/vercel.json` CSP `connect-src` now explicitly includes `https://firestore.googleapis.com` (kept alongside existing `https://*.googleapis.com`) for real-time consent-gated chat listeners.

---

## Executive summary

The codebase is an **early scaffold** (auth/onboard only). The core AGENTS.md security controls for the JobsInn business flows are mostly **not implemented yet**. The only implemented endpoint is `POST /api/v1/auth/onboard` (`backend/src/modules/auth/auth.router.ts:20-31`), plus `/health` (`backend/src/server.ts:35-37`).

**Severity counts:** CRITICAL 4, HIGH 5, MEDIUM 5, LOW 4.

---

## Requested control checks (evidence)

| Requested check | Result | Evidence |
|---|---|---|
| Zero Client-Side Firestore Writes (`setDoc/addDoc/updateDoc/deleteDoc/writeBatch` in `frontend/src/`) | **PASS (no frontend source present)** | `frontend/src/` does not exist; grep for `setDoc/addDoc/updateDoc/deleteDoc/writeBatch` returned `FRONTEND_SRC_MISSING` (no matches). Only `frontend/vercel.json` exists. |
| PII Leak Check: `GET /api/v1/discovery/talent` never touches `talent_private` and enforces `blockedDomains` | **FAIL (not implemented)** | No discovery route/module exists under `backend/src/modules/` (only `auth/`). `backend/src/server.ts:40` mounts only `authRouter`. No `talent_private` / `blockedDomains` logic anywhere in `backend/src`. |
| RBAC & Privilege Escalation: onboarding cannot assign `platform_admin` or overwrite existing role; every protected route enforces `verifyToken → requireRole → rateLimiter → validate` | **PARTIAL / FAIL** | Onboarding schema blocks `platform_admin` (`backend/src/modules/auth/auth.schema.ts:8-10`) and controller checks existing claims (`backend/src/modules/auth/auth.controller.ts:24-48`) — good. But route order is `verifyToken, validate` only (`backend/src/modules/auth/auth.router.ts:20-24`), no `requireRole`, no per-route `rateLimiter`; server applies IP limiter globally (`backend/src/server.ts:32`) but not per-UID. Role is taken from Firestore, not custom claims (`backend/src/middleware/verifyToken.ts:48-52`, `backend/src/middleware/requireRole.ts:17-21`). |
| Cloudinary Vault: no public resume URLs stored/returned; signed URLs enforce 5-min TTL + `pitch.status === "accepted"` | **FAIL (not implemented)** | No resume/cloudinary module exists. `backend/package.json` has no Cloudinary SDK. No `resumePublicId`/signed-URL/audit code in `backend/src`. |
| Secrets & Bundle Hygiene: no backend secrets in `frontend/` or any `VITE_*` | **PASS for frontend; FAIL for repo hygiene** | No `FIREBASE_PRIVATE_KEY`/`CLOUDINARY_API_SECRET`/`VITE_` found in `frontend/` or `backend/src`. However `backend/.env.example` contains secret-shaped values (`backend/.env.example:4-10`) and there is no root `.gitignore`. |

---

## Findings

### CRITICAL

#### C1 — Firestore deny-by-default rules & indexes are missing
- **Files:** `firebase/firestore.rules` (missing), `firebase/firestore.indexes.json` (missing); `firebase/` directory absent.
- **Issue:** AGENTS requires `firebase/firestore.rules` to default to `allow read, write: if false;` and composite indexes for discovery. Without rules, the security boundary is undefined/un-enforced and any deployed Firestore project may rely on unsafe defaults.
- **Fix:** Create `firebase/firestore.rules` with root deny-by-default:
  ```rules
  rules_version = '2';
  service cloud.firestore {
    match /databases/{database}/documents {
      match /{document=**} {
        allow read, write: if false;
      }
    }
  }
  ```
  Add `firebase/firestore.indexes.json` for discovery queries (at minimum indexes supporting `talent_public` filters used by discovery). Deploy via Firebase CLI; block release until rules are active.

#### C2 — No root `.gitignore`; `node_modules` present in workspace (secret/dependency leak risk)
- **Files:** `.gitignore` (missing). Observed: `backend/node_modules/` exists.
- **Issue:** AGENTS requires "Never commit .env files, private keys, or API secrets." With no `.gitignore`, `.env`, keys, and `node_modules` can be committed accidentally (also breaks the 20 GB InstaBox discipline).
- **Fix:** Add root `.gitignore` including at minimum: `.env`, `.env.*`, `!.env.example`, `**/node_modules/`, `**/dist/`, `*.pem`, `*.key`, `service-account*.json`, `.DS_Store`. Ensure `.env` is not tracked (`git rm --cached` if ever added).

#### C3 — `.env.example` contains secret-shaped credentials (private key / API secret)
- **File:** `backend/.env.example:4-10`
  - `FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...` (line 7)
  - `CLOUDINARY_API_SECRET=abcdefghijklmnopqrstuvwxyz` (line 10)
  - concrete-looking project/email/cloud/key values (lines 4-9)
- **Issue:** Violates secrets hygiene policy intent ("Never commit .env files, private keys, or API secrets"). Even placeholders that resemble real keys encourage copy/paste of real secrets into tracked files and can trigger secret scanners / accidental reuse.
- **Fix:** Replace with obviously fake placeholders, e.g. `FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n<REPLACE_ME>\n-----END PRIVATE KEY-----\n"`, `CLOUDINARY_API_SECRET=<REPLACE_ME>`, and keep only `.env.example` committed (real `.env` gitignored). Add a pre-commit/CI secret scan.

#### C4 — Required security-critical modules are absent (PII isolation, consent gate, resume vault, admin audit)
- **Files/paths missing:** `backend/src/modules/talent/`, `companies/`, `pitches/`, `resumes/`, `admin/`, `conversations/`; `backend/src/utils/auditLogger.*`; `backend/src/utils/pdf*`.
- **Issue:** AGENTS-mandated controls cannot be enforced because the endpoints do not exist: no `talent_public`/`talent_private` split, no discovery blocklist enforcement, no verified-company/pitch quota/comp-range checks, no 14-day expiry, no accepted-pitch chat lock, no authenticated Cloudinary PDF vault with 5-min signed URLs, no admin verification/audit logs.
- **Fix:** Implement modules per AGENTS contract. Do not expose any endpoint until its RBAC + Zod + rate-limit + audit + tests are in place. Prioritize: Firestore rules (C1), onboarding hardening (H1-H3), then resumes/discovery/pitches with the exact gates.

### HIGH

#### H1 — Onboarding accepts unvalidated client-controlled fields and can overwrite arbitrary company docs (IDOR/cross-tenant)
- **File:** `backend/src/modules/auth/auth.controller.ts:22,58,77-99`
  - Validates only `role` (`result.data`) but reads `req.body.companyId/companyName/domain/industry/size/website` directly (lines 58, 86-92).
  - Client-supplied `companyId` is used as document ID (`claimsToSet.companyId = req.body.companyId || ...`, line 58; `companies.doc(claimsToSet.companyId).set(..., {merge:true})`, line 98).
- **Issue:** An authenticated new user can target/overwrite an existing `companies/{companyId}` record (including verification-related fields) by supplying a known ID; unvalidated strings can poison records; violates "Never trust ... field sent in a request body" / server-side control.
- **Fix:** Define a strict Zod schema for onboard body (e.g. `companyName/domain/industry/size/website` only for `company_admin`, `.strict()`), reject unknown keys; **never** accept `companyId` from client. Generate `companyId` server-side (`crypto.randomUUID()` or Firestore auto-id). Use a transaction: refuse if company doc exists; do not `merge` untrusted fields into existing docs. Validate domain format and normalize.

#### H2 — RBAC uses Firestore role, not Firebase Custom Claims (source-of-truth violation)
- **Files:** `backend/src/middleware/verifyToken.ts:33-53`; `backend/src/middleware/requireRole.ts:17-21`
  - `verifyToken` loads `users/{uid}` and sets `req.user.role/companyId` from Firestore (lines 48-52), only falling back to claims when the user doc is missing (lines 41-43).
  - `requireRole` authorizes based on `req.user.role`.
- **Issue:** AGENTS requires roles stored exclusively in Firebase Custom Claims and server-side RBAC only. Firestore role can diverge from claims (or be manipulated if rules are misconfigured). This breaks the security model.
- **Fix:** Make custom claims authoritative:
  ```ts
  const decoded = await admin.auth().verifyIdToken(token, true); // checkRevoked
  req.user = { uid: decoded.uid, email: decoded.email, role: decoded.role as Role, companyId: decoded.companyId as string | undefined };
  ```
  Use Firestore only for profile/status (e.g., deny suspended users). Ensure `requireRole` checks the claim-sourced role.

#### H3 — Required middleware order/coverage not enforced (`verifyToken → requireRole → rateLimiter → validate`)
- **Files:** `backend/src/modules/auth/auth.router.ts:20-24`; `backend/src/server.ts:15-33`; `backend/src/modules/auth/auth.schema.ts`
  - Route uses `verifyToken, validate(onboardSchema,'body')` only (no `requireRole`, no per-UID/rate limiter). Server applies IP rate limiter globally before routes.
  - AGENTS requires `verifyToken → requireRole → rateLimiter → validate(schema)` on every backend route.
- **Issue:** Missing per-UID throttling and missing explicit role gate (onboarding relies on "new user" semantics but does not enforce allowed-role/state middleware consistently). Future routes may copy this pattern.
- **Fix:** For onboarding, apply an explicit gate: `verifyToken` → `requireNoExistingRole` (or equivalent) → `rateLimiter` (IP+UID) → `validate(onboardSchema)`. For protected routes, enforce the exact AGENTS order via a shared router helper. Add per-UID limiter to auth endpoints (account creation/claim setting is abuse-prone).

#### H4 — `verifyToken` does not force revoked-token check and has weak error handling
- **File:** `backend/src/middleware/verifyToken.ts:25,56-73`
  - Uses `verifyIdToken(token)` (no `checkRevoked=true`).
  - Catches broad errors and returns 401 for many non-auth failures (line 72); logs error object (line 71).
- **Issue:** Revoked sessions may remain valid until expiry; operational errors can be misclassified as auth failures; logs may leak details.
- **Fix:** Use `verifyIdToken(token, true)`. Map only known auth errors to 401; return 500 for unexpected errors without leaking internals. Remove/replace console error with redacted structured logger.

#### H5 — Global error/logging can leak sensitive information
- **Files:** `backend/src/server.ts:48-51`; `backend/src/middleware/verifyToken.ts:71`; `backend/src/modules/auth/auth.controller.ts:45,110`; `backend/src/config/firebase.ts:26`
- **Issue:** `console.error` logs raw error objects (`err`/`error`) which can include request context, tokens, stack traces, or secrets. AGENTS: "Never console.log of tokens, PII, or secrets" and "Log all sensitive events..." to audit logs (not console).
- **Fix:** Introduce a minimal logger that redacts `authorization`, cookies, tokens, private keys, emails/phones. Log only safe codes/messages. For sensitive events, write append-only `audit_logs` entries via Firestore Admin. Never log `req.headers.authorization` or token material.

### MEDIUM

#### M1 — Onboarding is not atomic / no audit log for privileged action
- **File:** `backend/src/modules/auth/auth.controller.ts:65-101`
- **Issue:** Sets custom claims (line 66), then writes user doc (81), then writes company doc (98) as separate operations; no transaction/compensation. Partial failures can leave orphaned claims/users/companies. No `audit_logs` entry.
- **Fix:** Use a Firestore transaction/batch for DB writes and a compensating rollback for claims on failure (or an outbox pattern). Write an `audit_logs` record (actorId, action=`USER_ONBOARDED`/company created, targetId, ip, timestamp). Handle "already exists" with 409 deterministically.

#### M2 — Request body size / abuse controls are minimal
- **File:** `backend/src/server.ts:19,32`
- **Issue:** `express.json()` uses default limits; no per-UID limiter, no route-specific stricter limits for auth endpoints.
- **Fix:** Set `express.json({ limit: '100kb' })` (tune as needed). Add per-UID + per-IP rate limits on `/auth/onboard` (and stricter on future resume/pitch endpoints). Add request timeout.

#### M3 — Validation middleware/schema hardening gaps
- **Files:** `backend/src/middleware/validate.ts:8-24`; `backend/src/modules/auth/auth.schema.ts:8-32`
- **Issue:** `onboardSchema` is not `.strict()`; unused `userProfileSchema` mixes PII fields and is not used by any route (risk of accidental misuse). `validate` returns 500 on non-Zod errors but also `parse` throws; no unknown-key stripping.
- **Fix:** Use `.strict()` schemas per endpoint. Split PII/public schemas per AGENTS model. For onboard, only allow required fields. Consider `safeParse` for consistent 400 handling.

#### M4 — Test suite is not aligned with the AGENTS Definition of Done
- **Files:** `backend/tests/auth.test.ts:9-166`; `backend/tests/setup.ts:1-105`
  - Tests mock `firebase-admin` after importing in a conflicting way and also call a hardcoded external base URL (`http://localhost:4000`) instead of using `supertest(app)` reliably.
  - `setup.ts` duplicates `firestore` key (lines 66-71) and uses `require` (line 102).
  - No tests for 201 happy path, real 409 duplicate onboarding, 403 wrong role, or claim-overwrite prevention.
- **Issue:** Cannot satisfy "pnpm test passes with zero failures" / endpoint coverage contract; false confidence.
- **Fix:** Rework tests to import `app` and use `supertest(app)` (no listening port). Mock Firebase Admin deterministically. Add required cases: 201, 400, 401 (missing/invalid/expired/revoked), 409 existing role, and assert no `platform_admin` can be set / no companyId accepted from body.

#### M5 — Env/config validation missing at startup
- **Files:** `backend/src/config/firebase.ts:14-29`; `backend/src/server.ts:54-63`
- **Issue:** Missing required Firebase env vars are not validated; server may start in a broken state (except test mode swallow).
- **Fix:** Validate required env vars with Zod at boot (`FIREBASE_PROJECT_ID/CLIENT_EMAIL/PRIVATE_KEY`, `PORT`, `CORS_ORIGIN` allowlist). Fail fast in non-test environments.

### LOW

#### L1 — `verifyToken` loads Firestore user doc on every request
- **File:** `backend/src/middleware/verifyToken.ts:33-53`
- **Issue:** Extra read per authenticated request; also couples authz to mutable Firestore state (see H2).
- **Fix:** Rely on claims; only read Firestore when checking suspension/status for sensitive routes.

#### L2 — Unused PII-bearing schema increases future leak risk
- **File:** `backend/src/modules/auth/auth.schema.ts:14-34`
- **Issue:** `userProfileSchema` contains private fields (fullName/email/phone/linkedin/github) but is not wired to split public/private storage.
- **Fix:** Remove until implemented, or split into `talentPublicSchema` / `talentPrivateSchema` with strict server-side mapping.

#### L3 — Server binds 0.0.0.0 by default and logs startup
- **File:** `backend/src/server.ts:54-62`
- **Issue:** Minor operational hardening gap; startup log is fine but ensure no secrets in env are logged.
- **Fix:** Bind to configured host (default localhost behind reverse proxy) if applicable; keep logs free of secrets.

#### L4 — `frontend/vercel.json` CSP uses placeholder API origin and broad wildcards
- **File:** `frontend/vercel.json:9`
- **Issue:** `https://api.jobsinn.com` is a placeholder (must be replaced with real InstaBox API origin). `https://*.googleapis.com` is broad (though needed in practice for Firebase); explicit `https://firestore.googleapis.com` is now present (Task 1).
- **Fix:** Replace placeholder with the real API origin before production. Tighten CSP once exact Firebase endpoints are confirmed; keep `https://firestore.googleapis.com` explicit.

---

## AGENTS.md rule compliance matrix (current state)

| Rule | Status | Notes |
|---|---|---|
| No Dockerfiles / docker-compose | **PASS** | None found; infra uses native `systemd` + `pnpm`. |
| Zero client-side Firestore writes | **PASS (no frontend src)** | No `frontend/src`; no Firestore write APIs found. |
| Firebase rules deny-by-default | **FAIL** | `firebase/firestore.rules` missing. |
| Server-side RBAC only (Custom Claims) | **FAIL** | Role sourced from Firestore in `verifyToken` (H2). |
| Onboarding cannot assign `platform_admin` | **PASS (schema-level)** | `onboardSchema` enum only allows `talent/company_admin` (`auth.schema.ts:8-10`). |
| Onboarding cannot overwrite existing role (409) | **PARTIAL** | Claim check exists (`auth.controller.ts:24-48`) but needs hardening/atomicity (H1/M1). |
| Strict PII isolation (public/private split) | **FAIL (not implemented)** | No talent modules/collections logic. |
| Recruiter never receives `talent_private` without accepted pitch | **FAIL (not implemented)** | No discovery/pitch/resume endpoints. |
| Company `blockedDomains` enforced in discovery | **FAIL (not implemented)** | No discovery endpoint. |
| Cloudinary authenticated raw PDF, 5-min signed URL, accepted-pitch gate | **FAIL (not implemented)** | No resume module. |
| Consent-gated communication / verified company / quotas / 14-day expiry | **FAIL (not implemented)** | No pitches/chat modules. |
| Zod validation on every route (body/params/query) | **PARTIAL** | Onboard body validated; no params/query schemas; missing routes. |
| Audit logging for sensitive events | **FAIL** | No `audit_logs` implementation. |
| No secrets committed / no `VITE_` backend secrets | **PARTIAL** | No VITE secrets found; `.env.example` contains secret-shaped values; no `.gitignore` (C2/C3). |
| Required middleware order | **FAIL** | Onboard route missing requireRole/rateLimiter; order differs (H3). |

---

## Concrete remediation priority (do first)

1. Add root `.gitignore` and sanitize `backend/.env.example` (C2/C3).
2. Add `firebase/firestore.rules` deny-by-default + indexes (C1).
3. Harden onboarding: strict Zod schema (no client `companyId`), server-generated IDs, claim-as-authoritative RBAC, per-IP+UID rate limit, atomic writes + audit log (H1-H5, M1-M4).
4. Implement missing modules with AGENTS gates (C4) before exposing any PII/resume/chat flows.
5. Replace `frontend/vercel.json` CSP `connect-src` API placeholder with the real InstaBox API origin (L4); keep explicit `https://firestore.googleapis.com` (done).

*End of report.*