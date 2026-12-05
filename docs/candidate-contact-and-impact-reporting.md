# Candidate contact, interest and employment impact reporting

Status: Phase 1 source implementation is committed on main. Main CI run 47562822752 passed 117 tests and fresh-migration validation. Staging/browser UAT, reporting reconciliation and Trust policy approval remain pending.
Updated: 6 December 2026

## Product principle

UdyogMitra is a trusted, closed community employment network. It should enable direct candidate–recruiter communication without requiring Trust-office mediation for routine opportunities. The platform records the referral and progress for service reporting, but does not act as an employment intermediary or guarantee placement.

## Phase 1 user journeys

### Recruiter / job poster initiates contact

1. An authenticated member searches opted-in candidate profiles or views matches for their own job.
2. Results show an explainable match percentage and relevant profile attributes. Do not expose private phone/email or resume download links in discovery results.
3. The recruiter selects a candidate and sends an opportunity message. Required fields: job/opportunity, company, role, location (if applicable), short message, recruiter contact email, and optional direct application URL.
4. The platform creates a durable contact/referral record and sends an in-app notification to the candidate. Notifications are in-app only; no email notification provider is configured.
5. The candidate can express interest, decline, or take no action. If interested, the candidate can use the recruiter email or application URL included in the message to communicate/apply directly.
6. Candidate interest is recorded and the recruiter/job poster receives an in-app notification. No Trust-office approval or forwarding step is required.

### Candidate initiates interest in a job

1. Candidate searches open jobs and sees match percentages.
2. Candidate chooses **Show interest / Apply** on a job.
3. The platform records the interest/application and notifies the job poster.
4. The candidate and poster can communicate using the contact details intentionally included in the job listing or the direct application process. The candidate may explicitly choose to share the candidate profile email/mobile with the poster; otherwise those details remain private.
5. The job poster or referring member updates progress when they learn an outcome.

## Consent, privacy and abuse controls

- Candidate contact invitations must only target candidates who opted into community discovery and have active consent.
- A candidate may withdraw discovery consent, decline an invitation, report unwanted contact or block a sender. Withdrawal closes active opportunities and clears candidate contact details held by the platform.
- Do not expose candidate private phone/email in search results or notification payloads.
- Recruiter contact email and application URL are intentionally supplied by the recruiter and displayed to the invited candidate; validate email/URL and escape message content.
- Rate-limit invitations, prevent duplicate spam for the same candidate/job, and audit sender, recipient, job, timestamps and state changes.
- All resume download endpoints are disabled in Phase 1; resume approvals remain fail-closed until the isolated ClamAV service is deployed in Phase 2. This does not block candidate and recruiter from exchanging resumes directly outside UdyogMitra at their own discretion.
- Notifications should contain a minimal summary and link to the authenticated platform; avoid including sensitive candidate data in email subject/body.
- Provide block/report and administrator moderation tools; trust-circle membership does not remove the need for accountability.

## Tracking data model

Use a durable opportunity-contact / referral record with at least:
- unique ID;
- job ID (nullable for a general opportunity);
- candidate ID;
- initiating member ID and recipient/representing member ID as applicable;
- source: recruiter-invited or candidate-interest (the two implemented Phase 1 opportunity types);
- message, recruiter contact email and optional application URL;
- status: sent, viewed, interested, declined, applied, interview, offered, hired, not_selected, withdrawn, closed;
- created, viewed, responded and last-updated timestamps;
- outcome source: candidate-reported, recruiter-reported, or independently verified;
- industry/category snapshot from the job at the time of the referral;
- optional outcome note and verification evidence reference (never store a resume copy in reporting records).

A candidate can be associated with multiple opportunities. Use separate records per candidate/job/opportunity; do not overwrite the history. Record status transitions as immutable events so reports can count distinct people, opportunities and transitions without losing history.

## Reports and dashboards

The admin report supports current month, quarter, year or custom dates; filters for industry, location, job, source and status; and CSV export. It reports total approved members and members appearing in opportunity/application records (not every platform login). It combines new opportunity records with existing application rows.

### Activity and funnel
- unique candidates referred/contacted;
- unique recruiters/posters active;
- invitations sent, delivered/viewed where available, interested, declined, applications;
- interviews, offers, hires and not-selected outcomes;
- conversion rates between funnel stages;
- open opportunities and time-to-first-response / time-to-hire where timestamps exist.

### Community contribution
- members who referred candidates (ranked by distinct candidates and successful hires);
- members who requested candidate referrals (ranked by distinct requests);
- members who posted jobs and recruiters who contacted candidates;
- top industries by opportunity volume, candidate interest, applications and reported hires;
- location/region breakdowns;
- repeat participation and month-on-month / quarter-on-quarter / year-on-year trends.

### Outcome integrity
- Show candidate-reported, recruiter-reported and independently verified hires separately.
- Never label an outcome as a confirmed placement unless the evidence/verification method is recorded.
- Report counts and percentages with explicit denominators. The implemented recruiter invitation funnel calculates contacted→interested→applied→interview→offer→hire conversion rates only when the prior stage has a non-zero denominator. Industry share is a percentage of filtered opportunities.
- Deduplicate people for unique-candidate counts; count opportunity records separately.
- Do not rank members only by raw volume without showing successful outcomes and activity period; make rankings configurable and avoid public shaming.

## Suggested dashboard layout

1. KPI tiles: unique candidates helped, opportunities posted, referrals/contact invitations, candidate interests, applications, interviews, offers, reported hires.
2. Funnel chart: contacted → interested → applied → interviewed → offered → hired.
3. Industry distribution and location distribution.
4. Monthly/quarterly/yearly trend.
5. Top contributors: most candidates referred, most referral requests, most reported hires.
6. Outcome quality panel: candidate-reported vs recruiter-reported vs verified hires, missing outcome follow-ups.
7. Detailed report table with filters and CSV export.

## Acceptance tests

- Only opted-in candidates can receive recruiter invitations; private/paused/withdrawn profiles are excluded.
- A recruiter invitation creates a durable record and candidate notification; candidate can view message, contact email and application URL.
- Candidate interest/decline updates the record and notifies the recruiter/job poster.
- Candidate job interest creates a durable application/interest record and notifies the poster.
- No private contact details or resume download links leak through search, invitation lists or notifications.
- Duplicate/spam invitations are rate-limited and auditable.
- Every status change in the new opportunity flow creates an immutable event with actor and timestamp. Legacy application rows are included by current status but do not yet have equivalent immutable event history.
- Report totals reconcile to event/record data; filters and CSV export respect permissions.
- Unique people, opportunity counts, conversion denominators and outcome verification levels are tested.
- Candidate withdrawal prevents new invitations, closes active opportunities, clears stored candidate contact details and retains status history subject to the approved retention policy.


## Implemented Phase 1 API surface

- `POST /api/opportunities/invite`: recruiter invitation to an opted-in candidate, with recruiter email, optional application URL and optional own job ID.
- `POST /api/opportunities`: candidate interest in an open job; candidate email/mobile are stored for the poster only when the explicit `share_contact` choice is true.
- `GET /api/opportunities`: authenticated inbox and sent history; views timestamp opportunities and mark in-app notifications read.
- `POST /api/opportunities/:id/respond`: candidate representative responds interested or declined.
- `POST /api/opportunities/:id/report` and `/block`: candidate safety controls; administrators can review reports.
- `PATCH /api/opportunities/:id/status`: progress updates with outcome source; independently verified hires require administrator permission and an evidence note.
- `GET /api/impact/report`: administrator-only filtered reports and CSV export.

Opportunity events are protected against update/delete by database triggers. Members can update opportunity progress from the inbox; the API checks allowed state transitions and records the actor and status event. The report aggregates new opportunity records and existing `applications` rows. Legacy application rows use their current status and do not yet have immutable status history or a stored outcome verification source. Email notifications are not configured.


## Legacy application reporting boundary

The report combines `opportunity_contacts`/`opportunity_events` with the existing `applications` table. Legacy applications are grouped by their current status, industry, location, contributor and creation month; they do not have immutable status-transition history or an outcome verification source. CSV export includes the legacy status, industry, location and monthly breakdowns. Legacy `hired` rows are explicitly labelled unverified. Conversion rates and response/hire timing are calculated from the new recruiter-invitation event flow. Member activity counts reflect participation in opportunity/application records, not all platform logins. Notifications are in-app only; no email delivery provider is configured.
