# UdyogMitra module completion matrix

Updated: 6 December 2026
Repository: SS-trust/udyog-mitra
Audited main commit: 769efd7eb75238019b546d5228185ac1a0e5b3ae

> Completion percentages are engineering estimates, not code coverage, UAT pass rates, security certification or deployment proof. The last measured aggregate baseline remains 90% backend, 86% frontend and 70% integration (22 November). The 5 December source changes have not yet been independently re-scored in staging; do not present a new 98% figure.

## Module status

| Module | Backend | Frontend | Integration | Current evidence / remaining work |
|---|---:|---:|---:|---|
| Registration, login, activation | 93% | 90% | 75% | Source and automated checks; verified delivery/recovery and session-expiry browser UAT remain |
| Membership approval and roles | 92% | 88% | 75% | Server RBAC and admin flows; MFA and full role matrix UAT remain |
| Bulk onboarding and directory | 92% | 88% | 78% | CSV validation and searchable directory; large-file and role-scoped export UAT remain |
| Jobs and job search | 94% | 90% | 80% | Create/edit/close/search source; browser ownership, quota and concurrency UAT remain |
| Candidate profiles and privacy | 92% | 90% | 75% | Consent, withdrawal/anonymization and discovery preferences; approved retention/deletion policy and UAT remain |
| Candidate discovery / JD search | 90% | 85% | 60% | Profile-based bounded search and explainable matching in source; browser tests, consent edge cases and deployed verification remain |
| Matching | 90% | 86% | 65% | Structured profile matching and visible match scores; resume-text extraction intentionally not implemented |
| Applications, invitations and referrals | 90% | 88% | 65% | Direct recruiter invitation, candidate interest/decline, optional candidate contact sharing, notifications, block/report, status history in source; full browser/UAT and delivery checks remain |
| Resume storage and access | 89% | 84% | 45% | Private R2, quarantine, terms, quotas and deletion queue in source; scanner service absent, so approvals fail closed; no resume-download launch |
| Career support and mentoring | 90% | 85% | 70% | Core journeys in source; volunteer notifications/retry and role-based UAT remain |
| Service impact reporting | 85% | 80% | 55% | Date/industry/location/source/status/job filters, monthly breakdown, contributors/requesters, outcome-source grouping and CSV export in source; reconciliation, CSV/browser UAT and staging verification remain |
| Security and audit | 90% | 85% | 60% | Headers, origin checks, hashed rate limits, consent/audit, quarantine and immutable opportunity events in source; MFA, recovery, scanner, browser validation, backups, alerting and penetration test remain |
| Deployment and operations | 85% | N/A | 50% | Manual staging workflow and migration/backup runbooks exist; latest deployment, smoke checks, restore drill and operational alerting not evidenced |

The module estimates above are a planning view derived from source review, not a fresh independent measurement. Integration percentages remain deliberately lower because the audited main commit has not been proven deployed and exercised in staging.

## Current repository verification

- Main branch at audited commit `769efd7eb75238019b546d5228185ac1a0e5b3ae`. Latest CI run 47560967342 passed all steps with 116 tests, fresh SQLite migration integrity, syntax/JSON validation and tracked-source secret grep.
- Latest main CI run 47562164443 passed on 5 December 2026 for commit c814cee7ee20ef71ad4763b95a94b3ec96023a3b: 116 tests passed; JavaScript syntax, package/Wrangler JSON, fresh SQLite migration integrity and tracked-source secret grep all passed.
- PR #2 containing the security/readiness documentation was merged into main at commit c814cee7ee20ef71ad4763b95a94b3ec96023a3b. PR #1 was superseded and closed without merge.
- A follow-up branch `security-readiness-2026-12-06-v2` passed 106 tests and all CI steps at commit `aca7b229d3c4653f7047a8131426393be941cb0e`; this includes the privacy test-fixture correction and documentation refresh. The update is not yet merged.\n- CI success does not establish staging deployment, browser UAT, malware scanning, backup/restore, penetration testing or production readiness.

## Important current feature status

### Direct candidate contact and reporting

The Phase 1 direct-contact flow is now implemented in source: recruiter invitations carry recruiter contact email and optional application URL; candidates can respond interested/declined; candidate job interest notifies the poster; candidate contact details are shared only when the candidate explicitly chooses; block/report and administrator moderation endpoints exist. Opportunity status changes are recorded in an append-only event table. The reporting endpoint supports current month, quarter, year or custom dates; industry/location/source/status/job filters; approved-member and opportunity-active-member counts; viewed opportunities; contributor/requester lists; industry percentages; monthly trends; recruiter invitation funnel/conversion rates; average response/hire timing; outcome-source breakdown; and CSV export. Member inboxes now support progress updates and outcome-source capture. It combines new opportunity records with the existing applications table. Legacy application statuses have no immutable stage history or stored verification source; the recruiter invitation funnel and response/hire timing are based on the new opportunity flow.

The specification is in [candidate contact and impact reporting](candidate-contact-and-impact-reporting.md). This is not yet staging-verified. The report endpoint's aggregate metrics must be reconciled against seeded event histories and checked for role scoping before the feature is called complete.

### Resume safety

New uploads default to pending quarantine. The approval endpoint requires an isolated `RESUME_SCANNER` service binding and a clean verdict containing engine and signature version. The scanner host/adapter is not provisioned and the current Wrangler configuration has no service binding. Resume approvals/downloads must remain disabled until scanner deployment and EICAR/infected/timeout/unavailable tests pass.

### Security and operations

See [security implementation status](SECURITY-IMPLEMENTATION-STATUS.md) for the current controls register and closure sequence. MFA, verified recovery, scanner deployment, restore drill, alerting, browser security validation and independent penetration testing remain open.

## Deployment reliability update (6 December 2026)\n\nA D1-backed `/api/health` endpoint and post-deploy staging smoke check are now implemented and passed CI (115/115 tests). Staging deployment itself has not yet been triggered or verified. This closes an automation gap, not the staging integration gate.\n\n## 98% completion gates

1. Deploy audited main to isolated staging and record deployed SHA plus migration status.
2. Complete all role-based desktop/mobile UAT and critical negative tests for registration, approvals, jobs, candidate discovery, invitations, candidate responses, contact-sharing consent, reports and admin moderation.
3. Provision isolated scanner and prove clean/infected/EICAR/timeout/unavailable behavior; preserve fail-closed resume handling.
4. Implement admin MFA and secure verified account recovery.
5. Verify consent withdrawal, account/data deletion, durable R2 deletion retry and retention rules.
6. Reconcile impact report totals, distinct-person counts, event funnel and outcome-source integrity; verify CSV export and formula-injection handling.
7. Complete D1/R2 backup and restore drill, operational alerts, load/concurrency tests and independent penetration testing.
8. Close all critical/high findings and attach repeatable evidence.

Do not raise the overall integration estimate to 98% until these gates are evidenced.
