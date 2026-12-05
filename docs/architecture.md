# UdyogMitra — application architecture

## Scope and trust boundary
UdyogMitra is a closed, approval-based community employment and referral portal. It is an independent application: its users, sessions, D1 database and R2 resume bucket must never be shared with SST Seva. Current job discovery searches only vacancies posted into UdyogMitra by its members. External job feeds and APIs are explicitly out of scope for this release.

## Logical architecture
```mermaid
flowchart TB
  B[Member browser] -->|HTTPS| W[Cloudflare Worker<br/>src/worker.js]
  B -->|Static assets| A[Cloudflare Assets<br/>public/]
  W --> I[Identity & sessions<br/>accounts.js / security.js]
  W --> J[Jobs & applications<br/>jobs.js / job-search.js]
  W --> C[Candidate matching<br/>matching.js]
  W --> E[Mentoring & profile discovery<br/>engagement.js]
  W --> O[Opportunity contact & reporting<br/>opportunities.js]
  W --> R[Private resume service<br/>resumes.js]
  W --> M[Administration<br/>admin.js]
  I --> D[(Independent D1)]
  J --> D
  C --> D
  E --> D
  O --> D
  M --> D
  R --> D
  R --> S[(Private R2 bucket)]
  R --> Q[(D1 deletion outbox)]
  Q -->|15-minute retry trigger| W
  R -->|Phase 2 only; approvals fail closed until provisioned| X[Isolated resume scanner service]
  W --> L[Audit log tables]
  G[GitHub repository + Actions] -->|reviewed source| W
```

## Request flow
1. Browser loads static assets from the Worker assets binding.
2. API requests use the same origin and an HttpOnly, Secure, SameSite=Lax session cookie.
3. Worker hashes the session token and resolves the approved member from D1.
4. Each route checks feature permissions and resource ownership on the server. Hiding a menu item is not an authorization control.
5. Jobs are searched and ranked only from open, non-expired community postings. Search quota is 50 keyword searches per member per UTC day.
6. Candidate matches are indicative, explainable keyword/skill, location and experience scores; they are not guarantees of eligibility. Discovery requires active profile consent, network visibility and seeking status; it does not require a resume or scanner approval.
7. Recruiter invitations and candidate-initiated interest are stored in `opportunity_contacts`; in-app notifications and immutable status events are written to D1. Candidate email/mobile are shared with a job poster only after explicit opt-in. Candidates can decline, report or block recruiter invitations.
8. Resume objects remain private R2 objects. All resume download endpoints are disabled during Phase 1. New uploads are quarantined; resume approval fails closed until the isolated `RESUME_SCANNER` service is provisioned in Phase 2. Failed R2 deletions are persisted in D1 and retried by a 15-minute scheduled Worker trigger.

## Domain modules
| Module | Responsibility |
|---|---|
| `src/worker.js` | HTTP routing, session gate, registration, approval, common error boundary |
| `src/security.js` | PBKDF2 password hashing, session resolution, feature authorization, privacy-preserving hashed login throttling |
| `src/accounts.js` | account activation and private account lifecycle |
| `src/admin.js` | role assignment, bulk import, suspension |
| `src/jobs.js` | job search/post/close, candidate records, applications |
| `src/job-search.js` | weighted keyword ranking, related terms and filters |
| `src/matching.js` | candidate-to-job relevance scoring |
| `src/application-workflow.js` | allowed application status transitions |
| `src/engagement.js` | opt-in candidate discovery, mentors and guidance |
| `src/opportunities.js` | recruiter invitations, candidate interest, notifications, status events, reports and impact dashboard |
| `src/resumes.js` | private R2 resume upload/download, quota enforcement and deletion queueing |

## Reusable foundation patterns
The supplied `varadatechworks/app-skeleton` was reviewed. UdyogMitra adopts its small, explicit state-machine approach for application lifecycle and its deny-by-default authorization and security review principles. The skeleton is a reference library, not a drop-in framework; Node-specific adapters are not imported into the Cloudflare Worker. Confirm repository ownership/licensing before redistributing skeleton-derived material outside the organization.

## Deployment topology
See [deployment diagram and runbook](deployment-runbook.md). Cloudflare Worker, D1 and R2 are separate resources from SST Seva. GitHub Actions validates source and migrations; CI success is not proof of browser/UAT or production readiness.


## Impact-report data boundary

`GET /api/impact/report` combines opportunity records with existing `applications` rows. New opportunity status transitions have immutable event history and outcome-source classification. Legacy application rows are aggregated by current status only; they do not yet have equivalent immutable stage history or outcome verification. Member activity counts are opportunity/application participation counts, not all platform logins.
