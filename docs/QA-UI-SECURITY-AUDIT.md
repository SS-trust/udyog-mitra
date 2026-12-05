# UdyogMitra UI, workflow and security review

Review date: 5 December 2026  
Repository: SS-trust/udyog-mitra

## Verified implementation baseline

The 22 November source milestone included:
- Application state-machine controls, clearer statuses, empty states and progress feedback.
- Membership rejection confirmation and shared error classification.
- CSP and browser security headers, HttpOnly/Secure/SameSite=Lax sessions, server-side RBAC and no-store API responses.
- Hashed-IP rate limits for authentication, activation, bootstrap, resume upload, selected content creation and admin mutation routes.
- Same-origin Origin checks for authenticated mutations and cross-site Fetch Metadata rejection.
- Candidate consent version/timestamp, withdrawal/anonymization and audit events.
- Searchable paginated member directory and bulk CSV preview/validation.
- Server-side ownership checks for job and candidate editing.

Last recorded automated CI was 80 tests passed. It covered syntax, unit/negative/UI contract checks, fresh SQLite migration integrity and secret scanning. It is not a penetration test or browser UAT.

## New requirement specification (not yet implemented)

See [candidate discovery and resume access terms](candidate-discovery-and-resume-access-terms.md). The requested flow is JD text or structured requirements → opted-in anonymized candidates → deliberate resume download → mandatory terms acceptance → authenticated download and audit. The Trust contribution/profit-sharing clause must remain a draft until management approves the financial formula and counsel reviews it.

## Security findings and production blockers

1. **Resume malware handling:** New uploads now default to pending quarantine; administrators can download a review copy and approve/reject with a recorded note. This is not automated malware scanning. Define and use an approved scanner process before approving any file; add automated scanning when a supported service is selected.
2. **Resume disclosure consent:** A separate candidate resume-disclosure opt-in is now required before JD discovery. It is distinct from profile/network discovery consent; re-check it on every download. This is not permission for unrelated contact or onward sharing.
3. **Terms acceptance:** Add immutable, versioned acceptance records scoped to requester, candidate and purpose; do not trust client-side acceptance alone.
4. **R2 deletion reliability:** Current withdrawal path can revoke DB access while an R2 delete fails. Add durable deletion tombstones/outbox, retries and alerting.
5. **Storage limits:** Add per-user and platform-level quotas and upload/download throttles.
6. **CSRF/CSP:** Browser-test same-site, cross-site, missing-Origin and non-browser requests; validate CSP on HTML, JS, CSS, API and resume responses.
7. **Account protection:** Decide admin MFA; tune identifier-based login lockout to reduce account-lockout abuse; complete recovery delivery.
8. **Privacy and governance:** Approve privacy notice, purposes, retention, grievance process, data deletion, breach response and Trust contribution terms with qualified Indian counsel.
9. **Operations:** D1/R2 backup and restore, alerting, incident response owner and log review remain to be evidenced.
10. **Independent security testing:** Complete authenticated role/IDOR tests, penetration testing and load/concurrency tests before production.

## Candidate discovery / JD matching security test cases

- Reject oversized JD, malformed JSON, HTML/script payloads and SQL-like input safely.
- Ensure private, paused, withdrawn and anonymized candidates never appear, including through direct API calls.
- Search results must not expose name, mobile, email, resume URL or storage key.
- A member cannot alter candidate IDs to access another candidate's resume.
- Direct resume URL/API access without terms acceptance must fail.
- Acceptance replay for a different candidate, purpose, opportunity, user or terms version must fail.
- Material terms version change requires fresh acceptance.
- Candidate consent withdrawal between search and download must block download.
- Quarantined, missing or deleted resume must fail closed.
- Rate limits must prevent candidate enumeration and mass downloads.
- Audit both successful and denied access without logging resume content or unnecessary direct identifiers.

## Required staging UAT

- [ ] Desktop/mobile layout, keyboard navigation and focus visibility.
- [ ] Registration, duplicates, invalid inputs and pending approval.
- [ ] Admin login, session refresh, logout and session revocation.
- [ ] Role matrix: member cannot call admin APIs; approver/admin scope validated.
- [ ] Job create/edit/close ownership and search quota.
- [ ] Candidate creation with/without profile consent and separate resume-disclosure opt-in; private/paused/withdrawn discovery behavior.
- [ ] JD search using pasted description and structured criteria.
- [ ] Candidate match explanations and no direct identifiers in result payload.
- [ ] Terms modal, unchecked acceptance, acceptance persistence and re-acceptance after version change.
- [ ] Resume download: authorized, unauthorized, cross-user, stale consent, quarantined, missing object and revoked session.
- [ ] Resume deletion retry and orphan detection.
- [ ] Applications, referrals, mentoring and impact metrics.
- [ ] Verify headers, cookies, CSP, console/network errors and mobile overflow.

## Verification boundary

Source review and CI are not deployment proof. Staging deployment, migration application, real-browser role journeys, backup/restore and independent security testing must be recorded before the platform is called production-ready.
