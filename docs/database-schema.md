# UdyogMitra — database schema and migration reference

Database: Cloudflare D1 (SQLite dialect). Database name: `udyog-mitra-db`. The staging database is the independent UdyogMitra D1 resource `udyog-mitra-db` (ID `d83a50cf-1048-4608-9567-97cba13bbd71`). Never point this application to SST Seva D1. Never point this application to SST Seva D1.

## Entity relationship diagram
```mermaid
erDiagram
 USERS ||--o{ WEB_USER_SESSIONS : has
 USERS ||--o{ USER_APP_ROLES : assigned
 APP_ROLES ||--o{ USER_APP_ROLES : grants
 APP_ROLES ||--o{ ROLE_PERMISSIONS : contains
 APP_FEATURES ||--o{ ROLE_PERMISSIONS : controls
 USERS ||--o{ APPROVAL_REQUESTS : requests
 USERS ||--o{ ADMIN_AUDIT_LOG : acts
 USERS ||--o{ JOBS : posts
 USERS ||--o{ CANDIDATES : creates
 CANDIDATES ||--o{ APPLICATIONS : receives
 JOBS ||--o{ APPLICATIONS : receives
 USERS ||--o{ APPLICATIONS : submits
 USERS ||--o{ OPPORTUNITY_CONTACTS : sends
 USERS ||--o{ OPPORTUNITY_CONTACTS : receives
 CANDIDATES ||--o{ OPPORTUNITY_CONTACTS : involved
 JOBS ||--o{ OPPORTUNITY_CONTACTS : tracks
 OPPORTUNITY_CONTACTS ||--o{ OPPORTUNITY_EVENTS : history
 OPPORTUNITY_CONTACTS ||--o{ IN_APP_NOTIFICATIONS : notifies
 OPPORTUNITY_CONTACTS ||--o{ OPPORTUNITY_REPORTS : reported
 CANDIDATES ||--o| CANDIDATE_RESUMES : owns
 USERS ||--o{ ACCOUNT_ACTIVATION_TOKENS : issues
 USERS ||--o{ DAILY_SEARCH_USAGE : consumes
 CANDIDATES ||--o{ MENTORSHIP_REQUESTS : requests
 USERS ||--o| MENTOR_PROFILES : volunteers
 USERS ||--o{ MENTORSHIP_REQUESTS : mentors
 USERS ||--o{ BULK_USER_JOBS : imports
 USERS {
  text id PK
  text full_name
  text mobile UK
  text email UK
  text status
  text password_hash
  text password_salt
 }
 JOBS {
  text id PK
  text poster_id FK
  text title
  text company
  text location
  text category
  text posting_status
  text apply_by
 }
 CANDIDATES {
  text id PK
  text created_by FK
  text full_name
  text skills
  text visibility
  text job_status
  integer consent_confirmed
 }
 APPLICATIONS {
  text id PK
  text job_id FK
  text candidate_id FK
  text submitted_by FK
  text status
 }
 CANDIDATE_RESUMES {
  text candidate_id PK,FK
  text r2_key UK
  text media_type
  integer byte_size
 }
 OPPORTUNITY_CONTACTS {
  text id PK
  text job_id FK
  text candidate_id FK
  text sender_id FK
  text recipient_user_id FK
  text source
  text status
  text outcome_source
 }
 OPPORTUNITY_EVENTS {
  text id PK
  text opportunity_id FK
  text actor_id FK
  text from_status
  text to_status
 }
 IN_APP_NOTIFICATIONS {
  text id PK
  text user_id FK
  text opportunity_id FK
  text kind
  text read_at
 }
```

## Tables
| Table | Purpose | Main relationship / controls |
|---|---|---|
| users | Member identities and approval state | Unique mobile/email; approved status required for login |
| app_roles | Member, approver, administrator | Seeded by migration 0001 |
| app_features | Feature permission catalogue | Seeded by migration 0001 |
| role_permissions | CRUD grants per role and feature | Composite primary key |
| user_app_roles | Active role assignment | Composite primary key |
| web_user_sessions | Hashed session tokens and expiry | Session token is not stored in plaintext |
| approval_requests | Membership review queue | Requested user and reviewer |
| admin_audit_log | Administrative actions | Actor, action, target, details, timestamp |
| bulk_user_jobs | Bulk import job metadata | Actor and summary |
| jobs | Member-posted openings | Poster, category, location, status, apply-by |
| candidates | Candidate profiles | Creator, consent, visibility and job-seeking state |
| applications | Candidate referrals and lifecycle | Unique job/candidate pair; status check |
| account_activation_tokens | One-time activation | Token hash, expiry and used timestamp |
| candidate_resumes | Resume metadata | Private R2 object key, type and size |
| login_throttle | Failed-login throttle | Identifier, failures and lock expiry |
| mentorship_requests | Career guidance requests | Candidate, requester, mentor and status |
| mentor_profiles | Member mentor opt-in | User, areas, bio and active flag |
| daily_search_usage | Keyword search quota | User/day composite key; count 0–50 |
| opportunity_contacts | Recruiter invitations and candidate interest records | Candidate, sender, recipient, optional job; distinct opportunities retained separately |
| opportunity_events | Append-only opportunity status history | Actor, from/to status, note; update/delete blocked by SQLite triggers |
| in_app_notifications | In-app delivery records | User and optional opportunity; read timestamp |
| opportunity_blocks | Candidate blocks for recruiters | Candidate/sender composite key; prevents new invitations |
| opportunity_reports | Candidate unwanted-contact reports | Reporter, reported sender, reason, admin review status |

## Migration inventory
| File | Changes |
|---|---|
| 0001_identity.sql | Users, roles, features, permissions, sessions, approvals, audit and bulk-job tables |
| 0002_jobs.sql | Jobs, candidate profiles and applications |
| 0003_activation.sql | One-time activation tokens |
| 0004_resumes.sql | Resume metadata |
| 0005_login_throttle.sql | Login attempt throttle |
| 0006_employment_support.sql | Candidate visibility/status, desired roles, job category, mentoring |
| 0007_daily_search_quota.sql | Per-member UTC-day search counter |
| 0008_rate_limits_and_consent.sql | Rate-limit buckets and consent/withdrawal fields |
| 0009_resume_access_terms.sql | Versioned resume access terms and acceptance records |
| 0010_resume_quarantine.sql | Resume quarantine and scan status |
| 0011_resume_disclosure_consent.sql | Separate resume-disclosure consent fields |
| 0012_resume_deletion_queue.sql | Durable R2 deletion retry queue |
| 0013_login_throttle_privacy.sql | Privacy-preserving login throttle fields |
| 0014_opportunity_contact_reporting.sql | Direct opportunity contacts, status events, notifications, blocks, reports, job contact fields and candidate-authorized contact fields |

## Migration policy
- Apply migrations in numeric order using Wrangler's D1 migration system. Do not run edited historical migrations against an existing database.
- Back up D1 before remote migration. Apply first to local/isolated staging D1, then remote staging.
- Schema changes must be additive where possible. For destructive changes, use expand → migrate data → verify → contract in a later release.
- Do not manually delete `d1_migrations` records to force reapplication.
- Foreign-key checks are enabled in the schema validation script. Keep them enabled in test fixtures.
- R2 objects are not included in D1 exports. Back up/retain R2 objects separately and reconcile metadata with object keys.


## Phase 1 contact privacy

`opportunity_contacts.contact_email` stores the recruiter's explicitly supplied/public job contact email. `candidate_contact_email` and `candidate_contact_mobile` are populated only when the candidate representative explicitly opts in to share them. Candidate discovery queries do not select these fields. Consent withdrawal closes active opportunities and clears these stored candidate contact fields. Resume downloads are disabled in Phase 1.
