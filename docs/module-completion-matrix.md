# UdyogMitra module completion matrix

Updated: 5 December 2026 (JD discovery and resume-access implementation in progress)  
Branch: main  
Latest verified CI: 87 tests passed; JavaScript syntax, package/Wrangler JSON, fresh D1 migration integrity and secret scan passed. This does not prove staging deployment or browser acceptance.

Percentages are engineering estimates, not code coverage, security certification or UAT pass rates. Do not inflate them to meet a target. Integration remains below implementation until deployed staging flows are exercised.

| Module | Backend | Frontend | Integration | Remaining work |
|---|---:|---:|---:|---|
| Registration, login, activation | 93% | 90% | 75% | Verified delivery provider, recovery, session-expiry UAT |
| Membership approval and roles | 92% | 88% | 75% | Full role matrix UAT, admin MFA |
| Bulk onboarding and member directory | 92% | 88% | 78% | Large CSV UAT, filters/export |
| Job posting, editing and closure | 94% | 90% | 80% | Browser ownership tests, edge cases |
| Job search and filters | 95% | 86% | 78% | Quota UX, concurrency tests |
| Candidate profiles and privacy | 92% | 90% | 75% | Purpose-specific consent, retention/deletion UAT |
| Candidate discovery / JD search | 72% | 70% | 0% | Source/UI added for typed/pasted JD, .txt/.md upload and structured search; PDF/DOCX JD extraction and deployed browser integration still pending |
| Matching | 90% | 82% | 65% | Structured-field matching only; resume text extraction not implemented |
| Applications and referrals | 93% | 88% | 78% | Multi-role browser journey, notification handling |
| Resume storage and access | 84% | 82% | 55% | Versioned terms gate and manual quarantine review added; scanner service binding and deployment, hard quota, deletion retry and UAT remain |
| Career support and mentoring | 90% | 85% | 70% | Volunteer journey, notifications, retry refinement |
| Service impact reporting | 70% | 78% | 55% | Filters, drill-down, verified vs member-reported outcomes |
| Security and audit | 88% | 84% | 65% | Quarantine/manual review and access audit added; actual malware scanner, MFA, browser CSRF/CSP checks and penetration test remain |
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

Source changes now add POST /api/candidate-discovery/search, separate candidate resume-disclosure opt-in, versioned purpose-scoped resume terms acceptance, third-party download enforcement, per-IP search/download limits, and an administrator quarantine queue. New uploads default to pending review; third-party downloads are blocked until an administrator records approval. This is a manual quarantine control, not malware scanning. The source commit with these features passed 87 CI tests and fresh-migration checks. Staging deployment/UAT have not been verified.

## Remaining policy and security decisions

See [Candidate discovery and responsible resume access](candidate-discovery-and-resume-access-terms.md) for full requirements and draft terms. The first source implementation is committed; the contribution formula, legal review, malware scanning and deployed verification remain open.

## Gates before claiming 98%+

1. Complete CI and staging/UAT for JD-to-candidate search, separate consent filtering, explainable ranking and abuse limits.
2. Complete staging tests for server-enforced terms acceptance, candidate-specific consent, download audit and denial cases.
3. A scanner service contract is now required before approval; deploy/configure the isolated scanner Worker binding. Per-member and platform storage quotas plus durable R2 deletion retry queue/scheduled processing are in source. Verify retries, quota boundaries and scanner failures in staging.
4. Approve contribution percentage/calculation, privacy notice, retention/deletion, grievance and breach processes with Trust management and qualified counsel.
5. Decide and implement admin MFA and verified account recovery.
6. Deploy current main and all migrations to staging; run browser/device UAT for all roles.
7. Complete D1/R2 backup/restore, alerting, load/concurrency tests and independent security testing.
8. Close all critical/high findings and repeat the full CI/UAT evidence pack.

## Deployment boundary

The first superadmin was previously reported as successfully bootstrapped on staging. The repository last pushed on 22 November 2026; there is no deployment evidence in this document proving that latest main was deployed. Do not claim production readiness or 98% integration until deployment and UAT evidence are recorded.
