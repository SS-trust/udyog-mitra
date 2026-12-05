# UdyogMitra — launch readiness (updated 2026-12-06)

## Implemented in GitHub, independent from SST Seva
- Approved-member-only account login, pending registration, approvals, role administration, audit and suspensions
- Initial controlled admin bootstrap, one-time activation token flow for imported members
- Bulk member preview and atomic commit (maximum 100 rows per batch, quoted CSV supported)
- Jobs, search (up to 50 keyword searches/member/UTC day), posting, closing and category filters
- Candidate profiles with explicit consent, private/network visibility, opt-out and paused application state
- Two-way matching by saved candidate skills, desired roles, location and experience (no paid AI)
- Application/referral tracking, restricted resume PDF/DOCX upload (2MiB) and scoped download
- Mentors, guidance requests, volunteer acceptance, completion and cancellation
- Direct recruiter invitations and candidate-initiated job interest with in-app notifications
- Candidate-controlled email/mobile sharing, decline, report and block controls
- Durable opportunity status history, administrator moderation and monthly/quarterly/yearly impact reports with filters and CSV
- Existing application records included in impact reports using current status (legacy status history/outcome verification still limited)
- Staging `/api/health` endpoint and post-deploy smoke gate
- Free resume outline, interview preparation guidance and link to NCS
- JavaScript syntax and matching checks plus clean database migration CI

## Must finish before opening to actual users
- Trigger the manual GitHub Actions workflow **Deploy UdyogMitra staging** on `main`; it applies pending migrations, deploys the staging Worker and verifies `/api/health`. Confirm the run succeeds before browser UAT.
- Benchmark PBKDF2 on Cloudflare Workers CPU limits and verify R2 billing/storage limits. Staging Worker and separate D1/R2 resources are provisioned; production hostname mapping remains a later step.
- Full authenticated browser UAT: login, roles/approvals, session expiry, concurrency, search quota, CSRF handling, admin bootstrap, opportunity contact/response, report/block and impact-report totals.
- Resume downloads are disabled for Phase 1. ClamAV scanner service, independent scanner tests and explicit approval policy are Phase 2 prerequisites before enabling downloads. Candidate discovery is profile-based and independent of scanner approval.
- Activation/reset tokens are administrator-issued, time-limited and hashed at rest; secure private delivery remains an operational manual step until a verified delivery provider is approved.
- Complete browser/mobile layout QA, independent penetration test, D1/R2 backup and restore drill, monitoring/alerts, admin MFA and approved password recovery delivery.
- Opportunity notifications are in-app only; no email delivery provider is configured. Opportunity hires retain candidate/recruiter/independent verification sources. Legacy application hires have no stored verification source.

## Deployment policy
- Do **not** deploy UdyogMitra using SST Seva D1, R2 or login.
- No paid AI APIs, SMS or analytics services are included.
- Treat GitHub code and tests as a development milestone, **not proof of readiness to collect real resumes**.
- Staging resources exist and the first superadmin has logged in. Deploy the current main branch, complete all migration and end-to-end tests, close release blockers, then seek explicit production approval.


## Verified source status

Latest main CI commit: `63d57d672c7f362aa72d6ac4f03f3df8b36536d3`; workflow run `47562822752` passed 117 tests, syntax/JSON checks, fresh SQLite migration validation and secret scanning. This does not prove staging deployment, browser UAT or production readiness. The staging workflow is manual (`workflow_dispatch`); the current session has not triggered it.
