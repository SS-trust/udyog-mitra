# UdyogMitra UI, workflow and security review

Review date: 6 December 2026  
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

Latest main CI run 47562822752 passed 117 tests, JavaScript syntax, package/Wrangler JSON, fresh SQLite migration integrity and tracked-source secret scanning. A minimal D1-backed `/api/health` endpoint and post-deploy staging smoke check are now included in main. This is not a penetration test or browser UAT.

## Candidate contact and reporting implementation update (6 December 2026)

The direct recruiter invitation, candidate interest/decline, optional candidate contact sharing, in-app notifications, block/report, administrator moderation, append-only status events and impact reporting endpoints are now present in source. The opportunity API has initial automated tests. Staging/browser UAT, report reconciliation and role/abuse edge-case verification remain outstanding. See [candidate contact and impact reporting](candidate-contact-and-impact-reporting.md) and [security implementation status](SECURITY-IMPLEMENTATION-STATUS.md).

## New requirement specification (implemented in source; verification pending)

JD candidate discovery uses active network discovery consent and profile fields, not resume scan approval. Results are anonymized. All resume download endpoints are blocked during Phase 1; resume terms and scanner controls remain for later enablement after ClamAV is deployed. The Trust contribution/profit-sharing clause must remain a draft until management approves the financial formula and counsel reviews it.

## Security findings and production blockers

1. **Resume malware handling:** New uploads default to pending quarantine. Approval is now denied unless an isolated `RESUME_SCANNER` service binding returns `status=clean`, an engine name and a signature version. Deploy the scanner service and test infected, malformed, timeout and unavailable responses; no file is approved on scanner failure.
2. **Resume disclosure consent:** Discovery requires active profile consent, network visibility and seeking status; it does not require resume-disclosure consent. Future resume downloads require a separate consent and terms gate, but are disabled now.
3. **Terms acceptance:** Add immutable, versioned acceptance records scoped to requester, candidate and purpose; do not trust client-side acceptance alone.
4. **R2 deletion reliability:** Durable deletion queue, scheduled retry with exponential backoff and repeated-failure logs are now in source. Verify the Cron Trigger, D1 queue and R2 delete behavior in staging; configure an operational alert on repeated failures.
5. **Storage limits:** Source enforces 8 MiB per member and 8 GiB platform resume quotas by default, plus upload/download throttles. Confirm quota settings against the Trust's actual Cloudflare plan and storage budget.
6. **CSRF/CSP:** Browser-test same-site, cross-site, missing-Origin and non-browser requests; validate CSP on HTML, JS, CSS, API and resume responses.
7. **Account protection:** Decide admin MFA; login lockout now stores hashed identifier/IP pairs to avoid raw PII and global identifier-only lockouts; still verify abuse thresholds and distributed-IP behavior; complete recovery delivery.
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
- [ ] Candidate creation with profile consent; verify discovery requires network visibility, seeking status and active consent. Resume-disclosure consent is not required for profile discovery.
- [ ] JD search using pasted description and structured criteria.
- [ ] Candidate match explanations and no direct identifiers in result payload.
- [ ] Verify resume downloads are denied for candidate, member and admin during Phase 1; separately test terms in the Phase 2 scanner-enabled environment.
- [ ] Resume download endpoints consistently return the Phase 1 disabled response; no R2 object is served.
- [ ] Resume deletion retry and orphan detection.
- [ ] Recruiter invitation, candidate interest/decline, optional contact sharing, block/report, admin moderation, inbox progress updates, month/quarter/year reports, filters and CSV. Verify legacy application current-status, industry, location, contributor and monthly aggregates separately; legacy rows do not have immutable stage history or stored outcome verification.
- [ ] Verify headers, cookies, CSP, console/network errors and mobile overflow.

## Verification boundary

Source review and CI are not deployment proof. Staging deployment, migration application, real-browser role journeys, backup/restore and independent security testing must be recorded before the platform is called production-ready.
