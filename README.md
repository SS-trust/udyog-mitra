# UdyogMitra

Closed-community employment and referral portal. Source lives directly in this repository.

## Independence from SST Seva

This application reuses SST Seva's patterns for user roles, permissions, sessions, approvals and bulk administration, but has its **own** users, D1 database, R2 storage and sessions. It does not access SST Seva production users or database.

## Features implemented in source

- Self-registration with pending approval, approved-only login and first-admin bootstrap.
- Role-based feature permissions, administrator/approver assignment and admin suspension.
- Admin bulk member preview and atomic creation (up to 100 per commit).
- Member activation using private one-day tokens for imported accounts.
- Community-only job listing, relevance-ranked search, location/category/type/fresher filters, posting and closing.
- Candidate profiles, consent-based discovery, invitations, candidate responses, optional contact sharing and in-app notifications.
- Private R2 resume quarantine, access terms, quotas and deletion retry queue.
- Service-impact reporting and CSV export.
- Responsive web dashboard and registration/administration screens.

These are source-level capabilities. They are not a claim that every workflow has passed staging UAT.

## Search scope

Current search and candidate matching use only UdyogMitra community-posted vacancies. External job boards and APIs are deferred to a separately approved future phase.

## Documentation

- [Architecture](docs/architecture.md)
- [Deployment runbook and diagram](docs/deployment-runbook.md)
- [Database schema and ER diagram](docs/database-schema.md)
- [UAT and negative test catalogue](docs/uat-and-negative-tests.md)
- [Maintenance and KT guide](docs/maintenance-and-kt.md)
- [Release readiness and blockers](docs/release-readiness.md)
- [Security implementation status](docs/SECURITY-IMPLEMENTATION-STATUS.md)
- [Module completion matrix](docs/module-completion-matrix.md)
- [ClamAV deployment decision](docs/clamav-scanner-deployment.md)
- [Staging administrator account recovery](docs/admin-account-recovery.md)

## Cloudflare resources

The Wrangler configuration is set up for the separate `udyog-mitra-db` D1 database and private `udyog-mitra-resumes` R2 bucket. Confirm the resource IDs and bindings in the Cloudflare account before deployment. Never point this application at SST Seva resources.

For local development:

1. `npm install`
2. `npm run db:local`
3. `npm run dev`

The staging workflow is manually triggered from GitHub Actions. It installs dependencies, blocks on high/critical npm audit findings, runs tests and migration validation, applies staging D1 migrations, deploys the Worker and checks the D1-backed health endpoint. A successful source CI run alone does not prove that staging was deployed.

For first-admin bootstrap, use a one-time `FIRST_ADMIN_SETUP_KEY` secret, follow the setup endpoint instructions in the deployment runbook, and remove the secret immediately after bootstrap. Never commit secrets or personal resumes.

## Release and security gates

- Admin MFA is not yet implemented.
- Password recovery delivery requires an approved, verified email/SMS provider; do not configure a paid provider without approval.
- ClamAV is deferred to Phase 2 by agreement. Resume approval/download remains fail-closed and all resume download endpoints remain disabled until the scanner service is provisioned and tested.
- Staging deployment, browser/device UAT, D1/R2 backup-and-restore drill, operational alerting, privacy/legal approval, load testing and independent penetration testing still require evidence.
- Do not invite real candidates or declare production readiness until the release gates in [release readiness](docs/release-readiness.md) are closed.

The CSV uploader supports quoted fields and is limited to 100 users per batch. Do not store production secrets or personal resumes in this Git repository.

See `docs/identity-reuse.md` for the data-isolation rationale.
