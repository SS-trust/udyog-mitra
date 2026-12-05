# UdyogMitra — release and UAT readiness

Updated: 5 December 2026

## Current scope

- Closed community, approved-member access.
- Community-posted jobs only; external job board APIs remain deferred.
- Deterministic keyword ranking and candidate-to-job matching using structured profile fields.
- Candidate consent, applications/referrals, private resume storage, mentoring and member administration.
- JD/structured-requirement candidate discovery and responsible resume access have initial source/UI implementation. PDF/DOCX JD parsing and deployed verification remain outstanding.

## Implemented source baseline

- Responsive member workspace and role-gated administration navigation; server APIs remain authoritative.
- Server-side feature/permission checks for jobs, candidates, applications and employment support.
- Application lifecycle transition validation; owner-authorized job and candidate editing.
- Candidate consent metadata and withdrawal/anonymization flow.
- Private R2 resume storage, 2 MB upload cap and basic MIME/signature checks.
- Security headers, same-origin mutation checks, hashed-IP rate limiting, hashed identifier+IP login lockout and request-size checks.
- Architecture, database schema, deployment, maintenance, UAT and security documentation.

Latest verified CI: 92 tests passed, including syntax, unit/negative/UI contract checks, fresh D1 migration integrity and secret scanning. This does not prove staging deployment, malware safety, browser UAT or penetration-test completion.

## Recent security migrations

- `0012_resume_deletion_queue.sql`: durable R2 deletion retry queue.
- `0013_login_throttle_privacy.sql`: hashed identifier/IP login throttling to avoid raw identifier storage and account-wide lockout.

## Candidate discovery and resume terms

The requested JD-to-candidate search and terms-before-download flow is documented in [candidate discovery and resume access terms](candidate-discovery-and-resume-access-terms.md). Required implementation includes:
- Search by typed/pasted JD, plain-text .txt/.md upload or structured requirements (source/UI added; PDF/DOCX JD extraction and staging verification remain).
- Only active, opted-in candidates; anonymized results with no direct identifiers.
- Explainable matching and bounded/rate-limited input.
- Separate candidate resume-disclosure opt-in, plus requester-specific purpose/terms acceptance.
- Mandatory server-enforced, versioned terms acceptance before each applicable download.
- Download and acceptance audit trail, immediate consent revocation and durable R2 deletion retries.
- Trust contribution clause only after formal percentage/calculation approval and legal review.

## Blocking before customer UAT

- Deploy latest main to isolated staging with dedicated D1/private R2; apply every migration.
- Complete browser/device UAT for all roles and all critical negative tests.
- Verify role boundaries, IDOR, CSRF, CSP, session expiry, search limits and file access.
- Test Worker CPU and concurrent search/load behavior.
- Confirm no UI errors, inaccessible controls or mobile overflow.

## Domain preparation

The registered `udyog-mitra.in` domain is intentionally not connected to the application yet. Follow [domain cutover checklist](domain-cutover-checklist.md) only after staging acceptance and production resource provisioning. Do not point the apex or `www` hostname at staging.

## Blocking before production

- New uploads are quarantined; approval now fails closed unless the isolated `RESUME_SCANNER` service binding returns a clean result with engine and signature version. Deploy and test that scanner Worker before enabling resume approvals.
- Purpose-specific candidate consent and mandatory terms acceptance for resume disclosure (server-side gate added; staging verification pending).
- New uploads are quarantined pending administrator review; actual malware scanning is still required.
- Durable R2 deletion outbox with a 15-minute scheduled retry, exponential backoff and repeated-failure logs; per-member 8 MiB and platform 8 GiB default resume quotas are enforced in source. Verify scheduled execution and alerting in staging. Retention schedule and privacy/grievance process still need approval.
- Trust-approved contribution formula and terms, reviewed by qualified Indian legal/tax/charitable-trust advisers.
- Admin MFA decision, verified account recovery/delivery and abuse monitoring.
- D1/R2 backup-restore drills, operational alerts, incident response owner and independent security testing.
- Production hostname, secrets and resource IDs only after staging sign-off.
- Product owner, security owner and UAT sign-off.

## Status

This is a development/UAT preparation milestone. Documentation does not constitute feature implementation, successful deployment, security certification or production approval. Do not advertise the new JD search or terms gate as available until its backend, UI, migrations and negative tests are merged and deployed.
