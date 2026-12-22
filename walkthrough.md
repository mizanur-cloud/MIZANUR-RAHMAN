# Security Summary

**Reviewed Files**: 14  
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Oversized Global Request Limit & Missing Rate Limiting | `server.ts` | 236 | A 22 MB JSON parser applied globally to all routes and AI parsing routes lacked rate limiting. | Medium | Fixed | Scoped the 22 MB parser strictly to the 3 authenticated file-parsing routes, set a 256 KB default global cap, capped `rawText` at 200,000 chars, and added per-IP/user rate limits. |
| Cross-Origin Request Guard & Token Freshness | `server.ts` | 89 | Certificate rotation misses were not retried once, `iat` was unchecked, and POST endpoints did not validate `Origin` against host. | Medium | Fixed | Added one-time cert refresh on unknown key id, `AbortSignal.timeout(8000)`, `iat` / email validation, and same-origin `Origin` check on POST routes. |
| Missing Production Security Headers (Vercel) | `vercel.json` | 1 | No `vercel.json` existed to apply HTTP security headers (`HSTS`, `CSP`, `X-Frame-Options`, `COOP`) or SPA rewrites on Vercel. | High | Fixed | Created `vercel.json` with strict security headers, `Cross-Origin-Opener-Policy: same-origin-allow-popups` for Firebase popup sign-in, `camera=(self)` for QR scan, and SPA fallback rewrite. |
| Render-Time Unvalidated Worksheet Links | `src/components/AnnualLessonPlanModule.tsx`, `src/services/rbacService.ts` | 716, 877, 1063 | Lesson plan `resourceUrl` values were bound directly to anchor `href` without re-validating protocol at render time and before Firestore write. | High | Fixed | Enforced `validateSafeResourceUrl` at render time (mobile & desktop) and inside `buildSanitizedLessonPlanDoc`. |
| Unsanitized Contact Link Schemes | `src/components/TeacherQuickRoutineModal.tsx` | 342, 368 | `tel:` and `mailto:` links interpolated teacher phone/email strings without stripping unexpected characters or checking email format. | Low | Fixed | Sanitized `tel:` digits/punctuation and validated/encoded `mailto:` addresses before rendering. |
| Repository Secret Ignore Hardening & Admin Guidance | `.gitignore`, `src/components/ControlPanelView.tsx`, `src/components/LoginModal.tsx` | 7, 275, 439 | `.gitignore` lacked rules for `.vercel/`, `*.pem`, `*.key`, and admin SDK JSON files; Super Admin lacked an in-app security maintenance checklist. | Medium | Fixed | Extended `.gitignore`, clarified least-privilege self-registration in `LoginModal.tsx`, and added the Super Admin `নিরাপত্তা গাইড` tab in `ControlPanelView.tsx`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts`, `.env.example` | `GEMINI_API_KEY` stays strictly server-side in `process.env` and is never exposed to browser bundles or GitHub. |
| Database Access Control | `firestore.rules` | Default deny-all rule; public users are strictly Read-Only on published routine, calendar, and syllabus docs, while `routine_private/staff_contacts`, `proxy_logs`, `daily_absences`, `admins`, and `audit_logs` require verified Admin/Super Admin authorization. |
| Teacher Contact Privacy (PII) | `src/services/storage.ts`, `src/services/rbacService.ts`, `src/App.tsx` | `stripTeacherPii` removes teacher emails/phones from public Firestore metadata, snapshots, and `localStorage`; `clearSensitiveOfflineCaches()` wipes sensitive caches on logout or non-admin sessions. |
| Spreadsheet Export Safety | `src/services/exportExcel.ts`, `src/services/exportProxyDoc.ts` | Uses `sanitizeSpreadsheetCell` to prevent spreadsheet formula injection across exports. |
| Dependency Security Check | `package.json`, `bun.lock` | Ran read-only `bun audit`; noted 20 transitive advisories inside `exceljs` / `firebase-compat` / `eslint` / `vite-plugin-pwa` / `jspdf` / `@google/genai` (top-level packages are already on current majors, and untrusted HTML is never passed to PDF/HTML sinks). |

## PoC Verification

### Unvalidated Lesson Plan Worksheet URL
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Dynamic Link (`javascript:` / `data:` URL) |
| Impact | High |
| Affected File | `src/components/AnnualLessonPlanModule.tsx:714`, `src/services/rbacService.ts:1063` |
| Test Scenario | A tampered lesson plan record carrying `resourceUrl: "javascript:alert(1)"` is rendered in the mobile card or desktop table, or submitted to `buildSanitizedLessonPlanDoc`. |

#### How It Was Fixed
Both render sites and the Firestore payload sanitizer now pass `resourceUrl` through `validateSafeResourceUrl`, which allows only `http:` and `https:` URLs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Record enters `AnnualLessonPlanModule.tsx` or `buildSanitizedLessonPlanDoc` with `javascript:alert(1)` | Input enters handler |
| 2 | Reaches `validateSafeResourceUrl(entry.resourceUrl)` at render and write boundaries | Rejected (`ok: false`) |
| 3 | Anchor element is omitted (render) and `resourceUrl` is stripped (write) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Unsafe URL schemes can no longer be rendered as clickable links or persisted through the lesson plan sanitizer.

### Unauthenticated / Cross-Origin / Flooded Request to Protected AI Routes
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Rate Limit, Broad Body Limit & Cross-Origin Guard |
| Impact | Medium |
| Affected File | `server.ts:225` |
| Test Scenario | A forged cross-origin `POST /api/parse-schedule-file` or a burst of >15 requests/minute hits the server, or a >256 KB JSON payload hits `/api/auth/status`. |

#### How It Was Fixed
Scoped the 22 MB body parser exclusively to the 3 file-parsing POST routes, added `verifySameOriginOnPost`, enforced `requireActiveAdmin` Firebase ID token verification (including `iat` & cert rotation retry), and added sliding-window rate limiting (`60/min` auth status, `15/min` parse routes).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Cross-origin or oversized payload arrives at `/api/auth/status` or `/api/parse-schedule-file` | Request hits middleware chain |
| 2 | `express.json({ limit: '256kb' })` rejects oversized non-upload payloads; `verifySameOriginOnPost` rejects mismatched `Origin` with `403` | Blocked before parsing |
| 3 | `requireActiveAdmin` rejects missing/invalid/unverified/non-admin tokens with `401`/`403`; `aiParseRateLimit` returns `429` above 15 req/min | **Handled Safely** |

#### Conclusion
**Fix Verified** - Protected server routes reject cross-origin abuse, unauthenticated callers, oversized bodies, and request floods safely.

### Vercel Production Clickjacking & Header Protection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Production HTTP Security Headers |
| Impact | High |
| Affected File | `vercel.json:1` |
| Test Scenario | External site attempts to embed the published Vercel URL inside an `<iframe>` or downgrade HTTPS to HTTP. |

#### How It Was Fixed
Added `vercel.json` defining `X-Frame-Options: DENY`, `frame-ancestors 'none'` in CSP, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, and `Cross-Origin-Opener-Policy: same-origin-allow-popups`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Browser requests the deployed Vercel site over HTTP or inside a foreign iframe | Response headers applied |
| 2 | `HSTS` forces HTTPS; `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'` block framing | Embedding blocked |
| 3 | `Cross-Origin-Opener-Policy: same-origin-allow-popups` preserves Google Sign-In popup functionality | **Handled Safely** |

#### Conclusion
**Fix Verified** - Vercel production deployments serve strict framing, transport, script, and permission headers without breaking Google login or QR scanning.
