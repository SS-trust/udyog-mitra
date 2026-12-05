# Staging deployment health verification

Updated: 6 December 2026

## Endpoint

`GET /api/health` is an unauthenticated, read-only operational check. It executes a minimal `SELECT 1` against the configured D1 binding.

- `200 {"status":"ok"}`: the Worker route is running and D1 answered the query.
- `503 {"status":"unavailable"}`: D1 is missing or did not respond.
- Responses use the platform security headers and `Cache-Control: no-store`.
- The response intentionally excludes database identifiers, bindings, secrets, exception messages and infrastructure metadata.

This endpoint is not a full application acceptance test and does not prove R2, scanner, authentication, email delivery or user-facing journeys are healthy.

## Deployment workflow

The manual staging workflow now runs tests and schema validation, applies remote D1 migrations, deploys the staging Worker, then polls the staging health endpoint for up to 60 seconds. A non-200 response, invalid JSON or any status other than `ok` fails the deployment workflow.

Staging health URL: `https://udyog-mitra-staging.samskruthisamvardhanatrust.workers.dev/api/health`

## Operational limits

- This endpoint only verifies Worker reachability and D1 query availability.
- Do not use this endpoint as a security certification or production readiness signal.
- Continue to run browser UAT, role/IDOR checks, scanner tests, D1/R2 backup and restore drills, and independent penetration testing separately.


## Current execution state

The workflow is manual (`workflow_dispatch`). The latest main CI and post-deploy smoke-check code are merged, but the staging workflow has not yet been triggered for the current main commit. Do not mark staging as deployed until the GitHub Actions deployment run succeeds and records the deployed SHA and health-check result.
