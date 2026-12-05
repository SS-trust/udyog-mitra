# Candidate discovery, JD matching and responsible resume access

Status: profile discovery and candidate contact are implemented; resume download is deliberately disabled in Phase 1. Terms below remain a Phase 2 specification requiring product-owner and legal review before any resume disclosure.
Updated: 6 December 2026

## User journey

1. An authenticated karyakarta opens **Find candidates**.
2. They can paste/type a job description or enter structured requirements: role, must-have skills, experience range, qualification and location.
3. Search only candidates who explicitly opted into network discovery and whose consent is active. Private, paused, withdrawn or anonymized profiles must never appear.
4. Rank results with an explainable deterministic score. Show only minimum profile information; do not expose name, phone, email or resume in results.
5. Phase 1 does not offer resume download. Recruiter invitations include the recruiter's email and optional direct application URL; candidate interest notifies the job poster. Candidate email/mobile are shared only if the candidate explicitly chooses to share them.
6. Candidate may decline, ignore, report or block a recruiter invitation. Consent withdrawal closes active opportunities and clears candidate contact fields held by the platform.
7. Resume disclosure terms and authenticated download are Phase 2 only, after ClamAV scanner provisioning, testing and separate product/legal approval.

## Matching inputs and behavior

- Support both JD text and structured requirements.
- Initial release uses transparent keyword/synonym and structured-field matching. Do not claim AI, semantic understanding or resume parsing unless separately implemented and tested.
- JD text is untrusted, length-limited and normalized; never execute it as SQL or markup.
- Search only the internal opted-in candidate network; no external scraping/API.
- Explain matched terms and limitations. Scores are indicative, not a hiring recommendation.
- Never rank using sensitive attributes or protected characteristics.

## Candidate privacy and resume gate

- Profile registration, anonymized discovery, and disclosure of resume/contact details to a specific requester are separate consent purposes.
- Exclude private, paused, withdrawn or anonymized candidates.
- No resume means no download action.
- Phase 1: all resume download endpoints return a disabled response for every role. No R2 object is served. Future Phase 2 downloads must re-check candidate consent, resume existence, requester identity, permission, terms acceptance and clean scanner result server-side.
- Keep resume objects private in R2; never expose public object URLs. Direct downloads are disabled in Phase 1.
- Use attachment disposition, nosniff, safe fixed MIME types and no-store caching.
- File size/type/signature checks are not malware scanning. The scanner service is not provisioned; all downloads remain blocked and approval fails closed.
- Withdrawal revokes access immediately. A durable deletion queue/tombstone is needed to retry failed R2 deletions.
- Define retention. Platform cannot revoke copies already downloaded; terms must prohibit retention/onward sharing and provide complaint/removal process.

## Terms to show and record before download

Suggested draft for product/legal review; not a substitute for legal advice.

**UdyogMitra Responsible Candidate Information and Resume Access Terms**

By accepting, I confirm and agree that:

1. **Authorized purpose:** I will use this information only to assess a candidate for a genuine employment, internship, apprenticeship or disclosed work opportunity, or make a specific consented referral for that opportunity.
2. **Candidate consent:** I will not contact, shortlist, interview, refer or otherwise process the candidate unless the candidate authorized the relevant disclosure and contact for this opportunity. Network discovery consent alone does not authorize every employer to contact the candidate.
3. **Confidentiality:** I will keep the resume confidential, share only with named personnel directly involved in this opportunity where necessary, and protect it with reasonable security.
4. **No onward distribution:** I will not publish, sell, upload to public databases, forward to unrelated employers, add to marketing lists or disclose to third parties without the candidate's specific prior permission and a lawful basis.
5. **No misuse or discrimination:** I will not use the information for advertising, unrelated profiling, harassment, unrelated identity checks, credit/insurance decisions or unlawful discrimination.
6. **Non-profit purpose and contribution:** UdyogMitra is operated for community benefit. If I use a candidate referral, introduction or information obtained through UdyogMitra for a commercial placement, recruitment assignment or other profit-making engagement, I will disclose this to the Trust and share the agreed portion of the net fee/profit with the Trust for charitable/community work. The contribution percentage, calculation basis, due date, evidence and payment method must be separately approved and published by the Trust before this clause is enforced. No percentage is implied until approved.
7. **No guarantee:** UdyogMitra and the Trust do not guarantee candidate accuracy, availability, suitability, employment, payment or commercial outcome. I remain responsible for verifying job details and complying with applicable laws.
8. **Data minimization and deletion:** I will download only when necessary, store securely, delete local copies when the opportunity closes or the candidate withdraws/requests deletion, subject only to a legal retention obligation, and confirm deletion if requested.
9. **Incident reporting:** I will promptly notify the Trust of loss, unauthorized access, accidental disclosure or suspected misuse and cooperate with containment and deletion.
10. **No employment relationship:** The Trust is not the employer, recruitment agent or guarantor of placement unless separately agreed in writing.
11. **Audit and enforcement:** Acceptance and downloads are logged for security and accountability. Access may be suspended for breach; the Trust may investigate complaints and pursue lawful remedies.
12. **Accuracy and authority:** I am authorized to access the platform and, when acting for a company, to bind myself and ensure relevant personnel comply.

**Important product decision:** Before enabling profit-sharing, Trust management must define whether contribution is a fixed amount, percentage of gross placement fee, or percentage of net profit; treatment of taxes/refunds; evidence/audit; due date; recipient account; and dispute process. Display the approved figure at acceptance time. Do not present vague “share profit” wording as an enforceable financial obligation.

## Additional controls recommended

- Separate consent for private profile management, anonymized discovery, and disclosure to a named employer/requester for a named role.
- Version terms and preserve acceptance records; require re-acceptance after material changes.
- Per-user/IP rate limits for JD searches/downloads; detect enumeration and unusual download patterns.
- Consider safe PDF watermarking with requester ID, timestamp and candidate reference. DOCX watermarking may not be reliable.
- Audit requester, candidate, resume version/hash, purpose, terms version, timestamp, hashed IP and outcome; never log resume contents or direct identifiers unnecessarily.
- Admin complaint/report and access-revocation workflow.
- Define controller/processor roles, privacy notice, grievance contact, retention, hosting disclosure and breach response with qualified Indian privacy counsel.
- Review applicable Indian data-protection, employment, contract, tax and charitable-trust requirements before production.

## Acceptance criteria

- JD and structured search work; malicious/oversized input is safely rejected.
- Only active, opted-in, non-paused candidates can match.
- Results contain no direct identifiers or resume links.
- Phase 1: all download attempts are blocked. Phase 2 acceptance criteria require server-side terms acceptance and scanner clean result.
- Acceptance is scoped to requester + candidate + terms version and opportunity/purpose; material terms changes require new acceptance.
- Unauthorized, withdrawn-consent, missing-resume, quarantined-resume and suspended-account downloads fail closed.
- Successful and denied attempts are auditable without logging resume content.
- Withdrawal revokes future access immediately; deletion retries are observable.
- Tests cover IDOR, cross-account access, replay, stale acceptance, races, rate limits and direct API calls.


## Implemented contact endpoints and privacy

- `POST /api/opportunities/invite` creates a durable recruiter invitation for an opted-in candidate; recruiter email is included in the invitation and an optional application URL can be provided.
- `POST /api/opportunities` records candidate interest in an open job. Candidate email/mobile are stored for the poster only if the candidate representative explicitly chooses `share_contact`.
- `GET /api/opportunities` provides in-app inbox and sent history. Responses and progress updates create status events; candidate block/report actions are available.
- Candidate search does not require a resume or scan approval and never returns name, mobile, email or resume URL.
- Notifications are in-app only; no email notification delivery provider is configured.
