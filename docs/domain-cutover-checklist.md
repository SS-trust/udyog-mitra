# UdyogMitra custom-domain cutover checklist

Target hostname: `udyog-mitra.in` (registered at Namecheap; Cloudflare zone was previously configured).  
Current safe endpoint: `udyog-mitra-staging.samskruthisamvardhanatrust.workers.dev`.

## Non-negotiable release boundary
Do not point the apex domain or `www` to the application until staging UAT, scanner provisioning, backup/restore, security review and owner sign-off are complete. Keep the current staging Worker hostname available for rollback and testing.

## Pre-cutover
- [ ] Confirm the registrant can access Namecheap and Cloudflare.
- [ ] Confirm the `udyog-mitra.in` zone is active in the correct Cloudflare account and nameservers are delegated to Cloudflare.
- [ ] Confirm the production Worker name, production D1 database and private R2 bucket are distinct from staging.
- [ ] Confirm production secrets and the isolated `RESUME_SCANNER` service binding are configured without copying staging credentials.
- [ ] Apply and verify all D1 migrations in production before opening traffic.
- [ ] Export D1 and back up private R2 objects; complete a restore rehearsal.
- [ ] Complete staging UAT and record the accepted commit SHA.

## Cloudflare Worker custom domain
1. In Cloudflare, open **Workers & Pages** and select the production Worker (not `udyog-mitra-staging`).
2. Open **Settings → Domains & Routes → Add → Custom Domain**.
3. Add `udyog-mitra.in`. Allow Cloudflare to create/validate the required DNS record and certificate.
4. Add `www.udyog-mitra.in` only if the Trust wants it. Choose one canonical hostname and configure a redirect from the other.
5. Verify TLS certificate status before announcing the domain.
6. If using an explicit DNS route instead of a Custom Domain, use the exact Worker route and zone; do not create an arbitrary A/AAAA address for a Worker.
7. Keep unrelated Namecheap email/MX/TXT records intact. Do not replace the entire DNS zone.

## Post-cutover verification
- [ ] HTTPS works on the canonical hostname and redirects correctly.
- [ ] Login, logout, session cookie, registration and approval work on the production hostname.
- [ ] Same-origin/CSRF checks accept the canonical origin and reject untrusted origins.
- [ ] Static assets, API routes, resume uploads/downloads and scheduled deletion trigger work.
- [ ] Production D1 and R2 bindings point only to production resources.
- [ ] Scanner service binding is healthy; approvals fail closed when scanner is unavailable.
- [ ] Security headers, CSP, HSTS and no-store behavior are verified.
- [ ] Monitor Worker errors, D1 query health, R2 usage and deletion queue after launch.

## Rollback
- Remove or disable the custom domain/route from the production Worker if critical failures occur.
- Restore the prior DNS/Worker mapping using the recorded pre-cutover state; do not delete the Cloudflare zone.
- Keep production data intact for investigation. Do not point the production hostname at the staging database or bucket.
- Record incident time, deployment SHA, affected requests and remediation.

## Current status
This is a runbook only. No custom domain has been attached by this change, no production Worker or production resources have been provisioned/verified here, and no DNS records have been changed.
