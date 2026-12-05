# UdyogMitra — deployment and operations runbook

## Topology
```mermaid
flowchart TB
  DEV[Developer / reviewer] --> GH[GitHub: SS-trust/udyog-mitra]
  GH --> CI[GitHub Actions<br/>syntax + unit + negative + schema tests]
  GH --> REL[Reviewed main branch release]
  REL --> CF[Cloudflare account]
  CF --> WR[Worker: udyog-mitra]
  WR --> AS[Static assets: public/]
  WR --> DB[(NEW D1: udyog-mitra-db)]
  WR --> R2[(Private R2: udyog-mitra-resumes)]
  MEM[Approved member browser] -->|HTTPS| WR
  SST[SST Seva Worker / D1 / R2] -. no shared bindings .-> CF
```

## Preconditions
- UdyogMitra staging resources are already provisioned separately from SST Seva: Worker `udyog-mitra-staging`, D1 `udyog-mitra-db`, and private R2 bucket `udyog-mitra-resumes`.
- Do not reuse SST Seva's database, bucket, authentication cookie or Worker.
- Keep R2 public access disabled.
- Configure a separate hostname (for example, a chosen UdyogMitra subdomain) only after DNS and domain ownership are confirmed.
- Do not commit API tokens, D1 credentials, passwords, activation tokens or real resumes.

## One-time resource provisioning
Run from a trusted workstation with Node.js 22+ and Wrangler 4 installed and authenticated:
```powershell
npm install
npx wrangler d1 create udyog-mitra-db
npx wrangler r2 bucket create udyog-mitra-resumes
```
The staging D1 binding is configured in `wrangler.jsonc` with the UdyogMitra database ID `d83a50cf-1048-4608-9567-97cba13bbd71`. Do not paste Cloudflare API tokens into GitHub or chat. Verify the R2 bucket remains private with public access disabled.

## Local validation
```powershell
npm test
python tests/schema_integrity.py
npx wrangler d1 migrations apply udyog-mitra-db --local
npx wrangler dev
```
Use synthetic members, jobs and candidate profiles only. Do not import real candidate data into development.

## Staging deployment sequence
1. Confirm latest GitHub Actions checks are green.
2. Back up staging D1 and record current migration list.
3. Run GitHub Actions → **Deploy UdyogMitra staging** from the `main` branch. The workflow runs tests, applies all pending D1 migrations (including `0014_opportunity_contact_reporting.sql`), deploys Worker `udyog-mitra-staging`, then polls `/api/health` for up to 60 seconds.
4. Confirm the workflow's post-deploy health step passes. The endpoint verifies Worker reachability and D1 query availability only.
5. Open `https://udyog-mitra-staging.samskruthisamvardhanatrust.workers.dev/` and run the full UAT checklist in [uat-and-negative-tests.md](uat-and-negative-tests.md).
6. Test recruiter invitation, candidate interest, optional contact sharing, candidate report/block, progress updates, impact filters/CSV, role boundaries and session revocation using synthetic data.
7. Confirm resume downloads return the Phase 1 disabled response for all roles. Do not attempt to bypass the block or manually approve quarantined files.
8. Review logs, errors, resource consumption and Cloudflare limits for at least one complete UAT cycle.

## First administrator
Follow the controlled first-admin procedure in README. Set `FIRST_ADMIN_SETUP_KEY` as a Worker secret, call the setup endpoint only over HTTPS from a trusted environment, then immediately delete the secret. Verify the first admin can sign in and create an approver. Never store the setup key in source control or build logs.

## Safe migration script
Use `scripts/migrate-d1.ps1`. It defaults to local. Remote mode requires an explicit confirmation phrase. Always take a backup first.

## Rollback
- Worker rollback: use Cloudflare Workers deployment history to roll back to the last known-good Worker version.
- D1 rollback: do not assume Worker rollback reverses schema changes. Restore a verified pre-migration export to a new/isolated database, validate it, then switch the Worker binding deliberately.
- R2 rollback: restore objects from the separately managed backup. D1 export does not include R2 files.
- Record incident time, release SHA, migration number, impact and recovery steps.

## Production go/no-go
Production requires signed-off UAT, security review, resume malware scanning or a documented safe alternative, retention/consent policy, backup/restore drill, rate-limit review, PBKDF2 CPU benchmark, monitoring and explicit business approval. The staging Worker and first superadmin were previously provisioned. The latest main commit still requires a fresh manual staging deployment and full UAT. The new health smoke step must pass before browser testing. Production deployment has not been approved. Production deployment has not been approved.
