# Security implementation and release status

Updated: 6 December 2026
Repository: `SS-trust/udyog-mitra`
Branch audited: `main`
Audited commit: `c814cee7ee20ef71ad4763b95a94b3ec96023a3b`

## Evidence boundary

This is a source and GitHub Actions review, not a live environment assessment. The merged health endpoint change is at `c814cee7ee20ef71ad4763b95a94b3ec96023a3b`; its post-merge CI run `47562164443` passed all steps, including 116 tests, syntax checks, package/Wrangler JSON validation, fresh SQLite migration integrity and tracked-source secret grep. This confirms source and automated checks only. The staging deployment workflow has not been executed for this commit, and no live health check, browser UAT, backup/restore drill, scanner service health or independent penetration test is evidenced. Do not infer these from CI.

## Implemented in source (deployment and runtime verification pending)

- Password hashing uses PBKDF2-SHA-256 at 100,000 iterations to stay within the Cloudflare Workers Web Crypto limit documented in source.
- Session lookup uses a hashed session token, expiry check, approved-user check; response cookies and session behavior still require live browser verification.
- Server-side permission checks are used by protected APIs.
- Security response headers include CSP, HSTS, frame denial, MIME sniffing protection, referrer policy, permissions policy, and cross-origin resource policy.
- Authenticated mutation requests enforce same-origin Origin checks and reject cross-site Fetch Metadata.
- Request-size limits and hashed-key rate limiting cover registration, login, activation, admin bootstrap, selected writes, candidate discovery, opportunity invitations, resume upload/download and admin mutations.
- Login throttling stores hashed identifier/IP pairs.
- Candidate discovery checks active network-consent state, network visibility and seeking status; it is decoupled from resume scan approval and returns profile-based matches without names, contact details or resume URLs.
- Resume uploads are quarantined; approval requires a configured `RESUME_SCANNER` service binding returning a clean verdict, engine and signature version. Failure is closed.
- Resume access terms are versioned and stored server-side, but all resume download endpoints are blocked during Phase 1; terms do not override the Phase 1 block.
- Resume deletion has a durable D1 queue, scheduled retry and exponential backoff; source exposes storage/deletion queue status.
- Per-member and platform resume quotas are enforced in source.
- Opportunity invitations and candidate interest are recorded; candidates can respond, explicitly share email/mobile when they choose, block/report senders and receive in-app notifications. Member inboxes expose allowed progress updates with status history. Consent withdrawal closes active opportunities and clears platform-held candidate contact details. Status history is protected by database triggers against update/delete.
- Impact reporting source includes month/quarter/year/custom dates, industry/location/source/status/job filters, approved-member and opportunity-active-member counts, viewed opportunities, contributor/requester summaries, industry percentages, monthly breakdown, recruiter invitation funnel/conversion rates, average response/hire timing, outcome-source breakdown and CSV export. Report access is administrator-gated; CSV cells are formula-injection guarded. Legacy application records are not yet consolidated.

## Security controls still not complete / not evidenced

| Control | Current state | Required closure evidence |
|---|---|---|
| Admin MFA | Not implemented | Approved MFA design, enforced enrollment/challenge/recovery, negative tests |
| Password recovery | No verified delivery provider evidenced | Secure single-use expiring token flow, provider verification, abuse controls and end-to-end tests |
| Malware scanner | Application contract exists; service not provisioned | Isolated ClamAV host/adapter, private authenticated path, current signatures, clean/EICAR/infected/timeout/unavailable tests |
| Staging deployment | Not verified for audited commit | Successful deployment workflow run, deployed commit SHA, migration confirmation, health check |
| D1/R2 backup and restore | Script/runbook exists; drill not evidenced | Backup artifact, restore to isolated target, integrity check and recorded recovery time |
| Monitoring and alerting | Not evidenced as operational | Alerts for Worker errors, auth abuse, scanner health, deletion queue failures, storage quota and DB/R2 health |
| CSRF/CSP browser validation | Source controls exist | Real-browser same-origin/cross-origin tests, CSP report/console review and response-header checks |
| Privacy lifecycle | Consent/withdrawal source exists | Approved notice, purposes, retention schedule, deletion SLA, grievance and breach process; verify deletion in staging |
| Penetration testing | Not evidenced | Independent authenticated role/IDOR, session, CSRF, injection, file and abuse assessment; critical/high findings closed |
| Load/concurrency testing | Not evidenced | Search, login, invitation, reporting and quota concurrency results |
| Dependency/supply-chain review | CI currently does not show a dependency audit/SBOM step | Lockfile policy, dependency audit, pinned action versions and SBOM/review record |

## Prioritized implementation sequence

1. **Before enabling real resume downloads:** provision the isolated scanner and prove fail-closed behavior end to end. Keep resume approvals/downloads disabled until this gate passes.
2. **Account protection:** implement admin MFA and secure password recovery with an approved verified delivery provider. Do not add an unapproved paid provider or expose secrets in repository configuration.
3. **Operational safety:** deploy audited main to isolated staging, verify migrations, add post-deploy smoke checks, configure alerts, and perform D1/R2 backup/restore.
4. **Privacy and audit:** obtain Trust/legal approval for privacy notice, retention, grievance, breach handling and contribution terms; test withdrawal/deletion and immutable opportunity event history.
5. **Independent assurance:** run browser/device UAT, role/IDOR/CSRF/CSP tests, load tests and independent penetration testing; close critical/high findings.
6. **Only then recalculate completion:** score each requirement as implemented, automated-tested, staging-integrated and operationally verified. 98% is a target, not a status to be declared without evidence.

## Immediate operational caution

The staging deployment workflow remains manual (`workflow_dispatch`) and applies remote D1 migrations before deploying the Worker. It now runs a post-deployment `/api/health` smoke check that verifies Worker reachability and a minimal D1 query. This is not a full application, R2, scanner or user-journey health check. The workflow has not been run against staging after this change; deployment remains unverified.

The current Wrangler configuration declares D1, R2 and a 15-minute Cron Trigger but does not declare a `RESUME_SCANNER` service binding. That binding must be configured when the isolated scanner service is provisioned. Do not manually approve resumes as a workaround.

## Deployment reliability update (6 December 2026)\n\nA minimal unauthenticated `GET /api/health` endpoint now returns only `ok` or `unavailable` after a read-only D1 query. It does not expose database identifiers or exception details. The staging workflow polls this endpoint after deploy and fails if the Worker/D1 pair does not become healthy. The endpoint and workflow change passed post-merge CI with 116/116 tests. See [deployment health verification](deployment-health-check.md).\n\n## Deployment reliability update (6 December 2026)

A minimal unauthenticated `GET /api/health` endpoint now returns only `ok` or `unavailable` after a read-only D1 query. It does not expose database identifiers or exception details. The staging workflow polls this endpoint after deploy and fails if the Worker/D1 pair does not become healthy. The merged change passed post-merge CI with 116/116 tests. See [deployment health verification](deployment-health-check.md).

## Links

- [Repository](https://github.com/SS-trust/udyog-mitra)
- [Audited commit](https://github.com/SS-trust/udyog-mitra/commit/c814cee7ee20ef71ad4763b95a94b3ec96023a3b)
- [Latest successful CI run](https://github.com/SS-trust/udyog-mitra/actions/runs/47562164443)
- [Release readiness](release-readiness.md)
- [UI and security audit](QA-UI-SECURITY-AUDIT.md)
- [ClamAV deployment decision](clamav-scanner-deployment.md)


## Phase 1 boundaries

Candidate discovery does not require a resume or ClamAV approval. It requires confirmed profile consent, network visibility, seeking status and no withdrawal. Candidate email/mobile are not returned in search; candidate-initiated interest stores them for the poster only after an explicit `share_contact` choice. Notifications are in-app only. The impact report aggregates new opportunity records, not all historical application records or every platform login. All resume download endpoints remain disabled during Phase 1.
