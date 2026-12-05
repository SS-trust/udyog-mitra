# UdyogMitra — maintenance guide and knowledge-transfer demo

## Daily operations
- Review Worker errors and HTTP 4xx/5xx rates.
- Review failed login throttle trends and unexpected account suspensions.
- Check D1 size, query latency, daily search quota usage and Cloudflare Worker CPU.
- Review job postings nearing their apply-by date and reported/incorrect openings.
- Review mentor requests that remain open and application statuses that need follow-up.
- Check R2 storage growth and reconcile candidate_resumes rows against object keys.
- Review pending/repeatedly failing rows in resume_deletion_queue; repeated failures (10+) require Cloudflare/R2 investigation.
- Confirm the isolated RESUME_SCANNER service is healthy; no pending resume may be approved if scanning is unavailable.
- Review quarantine queue and scanner verdicts; do not manually bypass a failed or unavailable scanner.

## Weekly operations
- Review administrator audit entries and role assignments.
- Review stale/expired jobs and close them with the poster or moderator.
- Review user-submitted job authenticity reports (moderation workflow is a release enhancement if not present).
- Verify backup completion and restore-test evidence.
- Review dependency and Cloudflare platform advisories.

## Backup and recovery
D1 exports and R2 object backups are separate. Include resume_deletion_queue in D1 backup validation and verify the Cron Trigger is active after every Worker deployment. Export D1 before every migration. Store exports encrypted in an access-controlled location outside GitHub. Back up private R2 objects and retain object-key metadata. Perform a restore rehearsal before production and after significant schema changes.

## Incident response
1. Record time, environment, Worker deployment SHA and affected endpoint.
2. Contain access: suspend affected member or roll back Worker as appropriate.
3. Preserve relevant audit and platform logs; do not copy passwords, tokens or resumes into tickets.
4. Restore from a verified backup if data integrity is affected.
5. Notify the designated project owner and follow the approved privacy/breach response procedure.
6. Document root cause, impact, remediation and follow-up tests.

## Suggested 20-minute KT demonstration
1. Product purpose and closed-community access model (2 min).
2. Register a synthetic member and show pending approval (3 min).
3. Approve member and sign in (2 min).
4. Post two synthetic jobs; demonstrate keyword ranking, city/category/type/fresher filters (4 min).
5. Add synthetic candidate with consent; show explainable matches (3 min).
6. Submit referral and advance through application states (2 min).
7. Demonstrate private resume permissions with synthetic file (2 min).
8. Show mentor request, administration, audit and deployment topology (2 min).

## Operational ownership to assign before UAT
- Product owner: job categories, referral policy, candidate consent and status definitions.
- Community administrator: membership approval, job moderation, role assignment.
- Cloudflare owner: Worker/D1/R2 resources, secrets, scanner service binding, Cron Trigger, backups, DNS and usage limits.
- Release owner: CI checks, migration sequencing, rollback and UAT sign-off.
- Privacy/security owner: retention, candidate consent, resume scanning and incident handling.

## Resume security service contract
The application expects a private Cloudflare Worker service binding named `RESUME_SCANNER`. It sends the quarantined file bytes to `POST /scan` at the internal scanner origin, with media type, byte size and opaque object key headers. The scanner must return a successful JSON response with `status: "clean"`, a non-empty `engine` and `signature_version`. Any timeout, non-2xx response, malformed result, infected/suspicious verdict or missing binding blocks approval. Do not return a clean verdict unless the file was actually scanned. Scanner logs must not retain resume contents. The scanner service is a separate deployment and is not yet provisioned by the main application repository.

## Resume storage controls
Default limits are 2 MiB per uploaded resume, 8 MiB per member and 8 GiB platform-wide. Configure `RESUME_MEMBER_QUOTA_BYTES` and `RESUME_PLATFORM_QUOTA_BYTES` only after confirming account storage limits. The 15-minute Cron Trigger retries queued object deletions with exponential backoff. Validate the trigger and queue in staging before production.
