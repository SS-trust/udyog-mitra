# UdyogMitra — release and UAT readiness

Updated: 6 December 2026
Audited main commit: `769efd7eb75238019b546d5228185ac1a0e5b3ae`

## Current scope

- Closed community, approved-member access.
- Community-posted jobs; external job-board APIs remain deferred.
- Structured candidate/job matching and JD-based profile discovery.
- Candidate privacy and consent, direct recruiter invitations, candidate interest/decline, optional contact sharing, notifications, block/report and status history.
- Private resume storage with quarantine, versioned access terms and deletion queue.
- Mentoring, member administration and service-impact reporting with date and business filters plus CSV export.

## Repository and CI evidence

The latest main commit is `769efd7eb75238019b546d5228185ac1a0e5b3ae` (5 December 2026). GitHub Actions run 47560967342 passed 108 tests, JavaScript syntax checks, package/Wrangler JSON validation, fresh SQLite migration integrity and tracked-source secret grep.

PR #1 (`security-readiness-2026-12-06`) is being rebased against this main commit to bring the updated documentation forward. Source/CI evidence does not prove staging deployment, live D1 migration application or browser UAT.

## Implemented in source; staging verification pending

- Server-side role/permission checks and ownership validation.
- Candidate consent, withdrawal and privacy preferences.
- Candidate discovery based on active network discovery consent; results withhold names, contact details and resume URLs.
- Recruiter-to-candidate invitations with recruiter email and optional application URL; candidate response and poster notifications.
- Candidate job interest with optional explicit sharing of candidate email/mobile.
- Block/report and admin moderation endpoints.
- Append-only opportunity status events and date/industry/location/source/status/job-filtered impact reporting, including approved members, members active in opportunities, contributor/requester summaries, industry percentages, monthly trends, invitation funnel/conversion rates, response/hire timing, outcome-source breakdown and CSV export.
- Security headers, same-origin mutation checks, hashed rate limits, request-size limits and hashed identifier/IP login throttling.
- Resume quarantine, server-side terms acceptance, per-member/platform quotas and durable deletion retries.

## Phase 1 resume policy

All resume download endpoints are explicitly disabled. Candidate discovery is profile-based and does not require a scanner-approved resume. Resume approvals remain fail-closed. ClamAV is Phase 2 and must be provisioned and tested before downloads are enabled.

## Blocking before enabling real resume downloads

- Isolated ClamAV scanner host/adapter and Cloudflare `RESUME_SCANNER` binding are not provisioned. Approval must remain fail-closed. Do not manually approve resumes.
- Verify EICAR, infected, malformed, too-large, scanner-timeout and scanner-unavailable cases.
- Verify consent withdrawal between discovery and download, terms-version changes, requester/purpose scoping and deletion retries.

## Blocking before customer UAT

- Deploy audited main to isolated staging and record the exact deployed SHA.
- Confirm every D1 migration is applied and the R2 bucket is private.
- Add a post-deploy smoke test to the manual staging workflow.
- Complete desktop/mobile browser UAT for every role, including direct candidate contact, optional contact sharing, candidate responses, block/report, admin moderation and impact reporting.
- Verify CSRF/Origin/Fetch Metadata behavior, CSP, cookies, session expiry, role/IDOR boundaries, rate limits and error states.
- Reconcile report metrics against known seeded opportunities/events; test filters, date boundaries, CSV output and formula-injection protection.
- Benchmark Worker CPU, candidate search and reporting queries under concurrent load.

## Blocking before production

- Admin MFA and secure password recovery with an approved verified delivery provider.
- Approved privacy notice, data purposes, retention/deletion schedule, grievance and breach response.
- D1/R2 backup and restore drill, monitoring and operational alerts, including scanner and deletion queue failures.
- Independent authenticated security assessment and penetration testing; close all critical/high findings.
- Product owner, security owner and UAT sign-off.

## Deployment policy

- Do not use SST Seva D1, R2 or login resources.
- No paid AI, SMS or analytics services without explicit approval.
- Do not connect the production hostname to staging.
- Documentation and CI are not deployment proof or security certification.

## Current status

This is a development and staging-preparation milestone, not production approval. See [module completion matrix](module-completion-matrix.md), [security implementation status](SECURITY-IMPLEMENTATION-STATUS.md), [UI/security audit](QA-UI-SECURITY-AUDIT.md) and [ClamAV deployment decision](clamav-scanner-deployment.md).
