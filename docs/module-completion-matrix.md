# UdyogMitra module completion matrix

Updated: 6 December 2026 (direct candidate contact and impact-reporting specification added)  
Branch: main  
Latest verified source CI: 92 tests passed; JavaScript syntax, package/Wrangler JSON, fresh D1 migration integrity and secret scan passed. This CI run covers the source commit containing the deletion queue, quotas and scanner fail-closed gate; later documentation-only commits are separately checked. This does not prove staging deployment or browser acceptance.

Percentages are engineering estimates, not code coverage, security certification or UAT pass rates. Do not inflate them to meet a target. Integration remains below implementation until deployed staging flows are exercised.

| Module | Backend | Frontend | Integration | Remaining work |
|---|---:|---:|---:|---|
| Registration, login, activation | 93% | 90% | 75% | Verified delivery provider, recovery, session-expiry UAT |
| Membership approval and roles | 92% | 88% | 75% | Full role matrix UAT, admin MFA |
| Bulk onboarding and member directory | 92% | 88% | 78% | Large CSV UAT, filters/export |
| Job posting, editing and closure | 94% | 90% | 80% | Browser ownership tests, edge cases |
| Job search and filters | 95% | 86% | 78% | Quota UX, concurrency tests |
| Candidate profiles and privacy | 92% | 90% | 75% | Purpose-specific consent, retention/deletion UAT |
| Candidate discovery / JD search | 74% | 73% | 0% | Direct invitation/contact workflow specified; current discovery query is still coupled to approved resumes and must be decoupled for Phase 1 while preserving consent checks |
| Matching | 90% | 86% | 65% | Match percentage now visible in candidate-to-job and JD-to-candidate result cards; structured-field matching only; resume text extraction not implemented |
| Applications and referrals | 72% | 70% | 0% | Direct recruiter invitations, candidate interest/decline, poster notifications and durable status history specified; implementation and browser integration pending |
| Resume storage and access | 89% | 84% | 55% | Versioned terms gate and manual quarantine review added; scanner service binding and deployment, hard quota, deletion retry and UAT remain |
| Career support and mentoring | 90% | 85% | 70% | Volunteer journey, notifications, retry refinement |
| Service impact reporting | 35% | 25% | 0% | Existing endpoint is only aggregate counts; industry, period filters, contributor rankings, referral funnel, exports and outcome verification specified but not implemented |
| Security and audit | 90% | 85% | 65% | Quarantine/manual review and access audit added; actual malware scanner, MFA, browser CSRF/CSP checks and penetration test remain |
| Deployment and operations | 85% | N/A | 60% | Current deploy confirmation, backup/restore, alerts, production controls |

## Overall engineering estimate (last measured baseline)

| Dimension | Estimated completion |
|---|---:|
| Backend implementation | 90% |
| Frontend implementation | 86% |
| Integration verified | 70% |

These are the last measured baseline estimates from the 22 November milestone, not a claim that work completed on 5 December. The JD-search and responsible resume access requirements have initial source/UI implementation, but are not counted as complete until CI, staging and UAT pass.

## Current code-level baseline

- Server-side job and candidate editing with ownership checks and audit events.
- Application state transitions enforced by the API.
- Candidate consent version/timestamp and withdrawal/anonymization workflow.
- Hashed-IP throttling, same-origin mutation checks, security headers and declared request-size caps.
- Private R2 resume storage with basic MIME/signature checks; no malware scanning.
- Searchable member directory, CSV preview and improved UI loading/error states.

## JD discovery and resume-access implementation status

Source changes now add POST /api/candidate-discovery/search, separate candidate resume-disclosure opt-in, versioned purpose-scoped resume terms acceptance, third-party download enforcement, per-IP search/download limits, and an administrator quarantine queue. New uploads default to pending review; approvals fail closed unless an isolated `RESUME_SCANNER` service binding returns a clean verdict with engine and signature version. A durable R2 deletion outbox, 15-minute retry trigger, exponential backoff, 8 MiB/member plus 8 GiB/platform default quotas and administrator storage-health view are implemented in source. The scanner service itself is not yet provisioned, and staging deployment/UAT have not been verified. The source commit with these features passed 87 CI tests and fresh-migration checks. Staging deployment/UAT have not been verified.

## Remaining policy and security decisions

See [Candidate discovery and responsible resume access](candidate-discovery-and-resume-access-terms.md) for full requirements and draft terms. Source controls are committed; the Trust contribution formula and legal review, provisioning the isolated ClamAV scanner service, staging deployment/UAT, MFA, backup/restore evidence and operational alerting remain open.

## Gates before claiming 98%+

1. Complete CI and staging/UAT for JD-to-candidate search, separate consent filtering, explainable ranking and abuse limits.
2. Complete staging tests for server-enforced terms acceptance, candidate-specific consent, download audit and denial cases.
3. A scanner service contract is now required before approval; deploy/configure the isolated scanner adapter and Worker binding. Per-member and platform storage quotas plus durable R2 deletion retry queue/scheduled processing are in source. Verify retries, quota boundaries and scanner failures in staging.
4. Approve contribution percentage/calculation, privacy notice, retention/deletion, grievance and breach processes with Trust management and qualified counsel.
5. Decide and implement admin MFA and verified account recovery.
6. Deploy current main and all migrations to staging; run browser/device UAT for all roles.
7. Complete D1/R2 backup/restore, alerting, load/concurrency tests and independent security testing.
8. Close all critical/high findings and repeat the full CI/UAT evidence pack.

## Deployment boundary

The first superadmin was previously reported as successfully bootstrapped on staging. The repository last pushed on 22 November 2026; there is no deployment evidence in this document proving that latest main was deployed. Do not claim production readiness or 98% integration until deployment and UAT evidence are recorded.


## ClamAV deployment decision

SST selected self-hosted ClamAV. ClamAV is GPLv2 open source with no licence fee, but it still requires a suitable always-on host; official Docker guidance recommends 4 GiB RAM. The Cloudflare Worker runtime is not suitable for running the daemon. See [ClamAV scanner deployment](clamav-scanner-deployment.md). No scanner host/service has been provisioned; resume approvals remain fail-closed until the full private scanner path is deployed and tested.


## Direct candidate contact and impact reporting (6 December 2026)

A Phase 1 specification is committed in [candidate contact and impact reporting](candidate-contact-and-impact-reporting.md). The agreed model removes Trust-office mediation: recruiters can send an opportunity invitation with their own contact email and optional application URL; candidates can express interest or decline; candidate-initiated job interest notifies the poster. The platform records each opportunity and status history for reports. Resume downloads remain deferred/restricted while ClamAV is a Phase 2 item.

Important implementation dependency: current JD candidate search joins only candidates with a resume whose scan_status is approved. Because resume approval currently fails closed without the scanner service, this must be changed before Phase 1 contact discovery can work without ClamAV. Search should be based on active candidate discovery consent and profile fields, not resume scan approval. Resume download endpoints must remain blocked during the interim.

The current /api/impact endpoint returns only basic aggregate counts; it is not the requested quarter/year/industry/contributor reporting system. The new reporting specification must be implemented with durable opportunity records and immutable status events before claiming those reports are available.
