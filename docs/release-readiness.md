# UdyogMitra — release and UAT readiness

Updated: 6 December 2026
Audited main commit: 63d57d672c7f362aa72d6ac4f03f3df8b36536d3

## Current scope

- Closed community, approved-member access.
- Community-posted jobs; external job-board APIs remain deferred.
- Structured candidate/job matching and JD-based profile discovery.
- Candidate privacy and consent, direct recruiter invitations, candidate interest/decline, optional contact sharing, notifications, block/report and status history.
- Private resume storage with quarantine, versioned access terms and deletion queue.
- Mentoring, member administration and service-impact reporting with date and business filters plus CSV export.

## Repository and CI evidence

The audited main commit `63d57d672c7f362aa72d6ac4f03f3df8b36536d3` includes the D1-backed health endpoint and post-deploy staging smoke check. Post-merge GitHub Actions run `47562822752` passed 117/117 tests plus JavaScript syntax, package/Wrangler JSON validation, fresh SQLite migration integrity and tracked-source secret checks. This is source/CI evidence only. There is no evidence that this exact commit was deployed to staging, that all migrations were applied to live staging D1, or that browser UAT passed.

## Implemented in source; staging verification pending

- Server-side role/permission checks and ownership validation.
- Candidate consent, withdrawal and privacy preferences.
- Candidate discovery based on active network discovery consent; results withhold names, contact details and resume URLs.
- Recruiter-to-candidate invitations with recruiter email and optional application URL; candidate response and poster notifications.
- Candidate job interest with optional explicit sharing of candidate email/mobile.
- Block/report and admin moderation endpoints.
- Append-only opportunity status events and filtered impact reporting, including approved members, opportunity/application-active members, contributor/requester summaries, combined industry percentages, monthly trends, invitation funnel/conversion rates, average response/hire timing, legacy application status, industry, location, contributor and monthly summaries, outcome-source breakdown and CSV export.
- Security headers, same-origin mutation checks, hashed rate limits, request-size limits and hashed identifier/IP login throttling.
- Resume quarantine, server-side terms acceptance, per-member/platform quotas and durable deletion retries.

## Phase 1 resume policy

All resume download endpoints are explicitly disabled. Candidate discovery is profile-based and does not require a scanner-approved resume. Resume approvals remain fail-closed; ClamAV is Phase 2.

## Blocking before enabling real resume downloads

- Isolated ClamAV scanner host/adapter and Cloudflare `RESUME_SCANNER` binding are not provisioned. Approval must remain fail-closed. Do not manually approve resumes.
- Verify EICAR, infected, malformed, too-large, scanner-timeout and scanner-unavailable cases.
- Verify consent withdrawal between discovery and download, terms-version changes, requester/purpose scoping and deletion retries.

## Blocking before customer UAT

- Deploy audited main to isolated staging and record the exact deployed SHA.
- Confirm every D1 migration is applied and the R2 bucket is private.
- The post-deploy D1-backed smoke check is now implemented; run the staging workflow and record its successful result and deployed SHA.
- Complete desktop/mobile browser UAT for every role, including direct candidate contact, optional contact sharing, candidate responses, inbox progress updates, block/report, admin moderation and impact reporting.
- Verify CSRF/Origin/Fetch Metadata behavior, CSP, cookies, session expiry, role/IDOR boundaries, rate limits and error states.
- Reconcile report metrics against seeded opportunities/events; test filters, date boundaries, CSV output and formula-injection protection. The report includes legacy application rows using current statuses, but those rows lack immutable status-event history and outcome-source verification. The dashboard does not count all platform logins.
- Benchmark Worker CPU, candidate search and reporting queries under concurrent load.

## Blocking before production

- Admin MFA and secure password recovery with an approved verified delivery provider.
- Approved privacy notice, data purposes, retention/deletion schedule, grievance and breach response.
- D1/R2 backup and restore drill, monitoring and operational alerts, including scanner and deletion queue failures.
- Independent authenticated security assessment and penetration testing; close all critical/high findings.
- Product owner, security owner and UAT sign-off.

## Deployment health gate (6 December 2026)

The staging Worker now exposes a minimal D1-backed `/api/health` endpoint. The manual staging workflow polls it after deployment and fails if the endpoint does not return `{status: ok}` within 60 seconds. This verifies only Worker reachability and D1 query availability; it does not replace browser UAT, R2/scanner checks or security testing. Post-merge CI passed 117/117 tests for this change. See [deployment health verification](deployment-health-check.md).

## Deployment policy

- Do not use SST Seva D1, R2 or login resources.
- No paid AI, SMS or analytics services without explicit approval.
- Do not connect the production hostname to staging.
- Documentation and CI are not deployment proof or security certification.

## Current status

This is a development and staging-preparation milestone, not production approval. See [module completion matrix](module-completion-matrix.md), [security implementation status](SECURITY-IMPLEMENTATION-STATUS.md), [UI/security audit](QA-UI-SECURITY-AUDIT.md) and [ClamAV deployment decision](clamav-scanner-deployment.md).
