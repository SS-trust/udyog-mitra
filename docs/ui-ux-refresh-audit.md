# UdyogMitra UI/UX and release verification register

Review baseline: 10 December 2026
Repository: SS-trust/udyog-mitra
Scope: source inspection of the single-page web application, its navigation panels, forms, status messaging and security-sensitive journeys.

## Visual refresh in this change

- Establish a consistent premium visual system using deep evergreen, restrained warm-gold accents, soft neutral surfaces, clearer hierarchy and more deliberate spacing.
- Improve the landing hero, authentication cards, workspace header, tab navigation, job cards, administration cards, reporting tiles and footer.
- Strengthen keyboard focus visibility and respect reduced-motion preferences.
- Keep existing application behaviour and form identifiers intact; this is a presentation-only refresh.

## Page and journey inventory

| Area | Source review | Browser verification |
|---|---|---|
| Public landing and sign-in | Hero, member sign-in and trust messaging present | Pending |
| Membership request | Registration form, pending-approval messaging and validation present | Pending |
| Activation | Private token and password form present | Pending |
| Member workspace | Find jobs, candidates/referrals and career support panels present | Pending |
| Job discovery and posting | Search filters, quota hint, post/edit/close actions present | Pending |
| Candidate profiles | Consent confirmation, profile edit and candidate list present | Pending |
| Application tracking | Candidate/job selection and status refresh present | Pending |
| Career support | Candidate matching, discovery consent, JD search, mentoring and guidance present | Pending |
| Administration | Membership approvals, bulk onboarding, activation, suspension, roles, directory, resume quarantine, impact reports and safety reports present | Pending |
| Responsive and accessibility | Responsive CSS and focus styling present; reduced-motion handling added | Pending |

## Findings and verification requirements

1. **Admin credential recovery:** the existing first-admin bootstrap endpoint is intentionally one-time and returns a conflict if an administrator already exists. It is not a password-reset endpoint. Do not delete administrator rows or rerun first-admin bootstrap to work around a lost password. A controlled owner-authorized recovery procedure is required.
2. **Password recovery delivery:** no approved SMS/email delivery provider is configured. The UI accepts private activation/reset tokens, but token delivery must be handled through a trusted private channel until a provider is approved.
3. **Resume safety:** resume downloads remain disabled during Phase 1. Uploads must remain quarantined and must not be released unless the isolated malware scanner returns a clean verdict. The current UI and backend must be checked together for consistent size/status messaging.
4. **Admin MFA:** not implemented; remains a production blocker.
5. **Authorization:** test every administrative action with member, approver and administrator roles, including direct API calls and object-ID substitution.
6. **Status messaging:** verify success, validation, conflict, forbidden, rate-limit, network failure, timeout and empty states. Messages must not imply a write succeeded before the server confirms it.
7. **Session security:** verify HttpOnly/Secure/SameSite cookies, logout invalidation, session expiry/revocation, same-origin mutation checks and no-store API responses in a real browser.
8. **Privacy and consent:** verify consent withdrawal, anonymized discovery, private contact fields, audit logging and deletion behaviour from UI and API.
9. **Responsive/accessibility:** test keyboard-only navigation, visible focus, labels, screen-reader announcements, 320px mobile width, tablet and desktop, contrast and reduced motion.
10. **Operational readiness:** staging deployment, D1/R2 backup and restore, scheduled deletion retry, monitoring/alerting, scanner provisioning, privacy approval, load testing and independent penetration testing remain separate verification tasks.

## Evidence boundary

This register records source-level review and the CSS refresh only. It does not claim that real-browser UAT, visual regression testing, penetration testing, staging deployment or production readiness has been completed. Record screenshots, test results, browser/device details and defects here as each verification is performed.
