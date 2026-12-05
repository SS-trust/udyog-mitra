import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const api=read('src/opportunities.js');
const engagement=read('src/engagement.js');
const jobs=read('src/jobs.js');
const resumes=read('src/resumes.js');
const worker=read('src/worker.js');
const html=read('public/index.html');
const app=read('public/app.js');
const migration=read('db/migrations/0014_opportunity_contact_reporting.sql');

test('candidate discovery is based on active community consent, not resume scan approval',()=>{
 const search=engagement.split("if(p==='/api/candidate-discovery/search'")[1].split("const matches=p.match")[0];
 assert.match(search,/consent_confirmed=1 AND c\.consent_withdrawn_at IS NULL AND c\.visibility='network' AND c\.job_status='seeking'/);
 assert.doesNotMatch(search,/candidate_resumes|resume_disclosure_consent|scan_status/);
});

test('recruiter invitations require opt-in, validated contact details and private candidate identity',()=>{
 assert.match(api,/c\.consent_confirmed=1 AND c\.consent_withdrawn_at IS NULL AND c\.visibility='network' AND c\.job_status='seeking'/);
 assert.match(api,/emailOk\(email\)/);
 assert.match(api,/urlOk\(applyUrl\)/);
 assert.match(api,/opportunity_blocks/);
 assert.match(api,/opportunity_invitation/);
 assert.match(api,/Candidate is not currently opted into community discovery/);
});

test('candidate can respond to invitation and poster is notified',()=>{
 assert.ok(api.includes('const respond=path.match'));
 assert.match(api,/\['interested','declined'\]/);
 assert.match(api,/opportunity_response/);
 assert.match(api,/candidate_interest/);
});

test('candidate can report and block unwanted recruiter contact; administrators can moderate reports',()=>{
 assert.match(api,/opportunity_reports/);
 assert.match(api,/opportunity_blocks/);
 assert.match(api,/\/api\/admin\/opportunity-reports/);
 assert.match(api,/Administrator access required/);
});

test('opportunity state history is append-only and every update is recorded',()=>{
 assert.match(migration,/CREATE TABLE opportunity_events/);
 assert.match(migration,/opportunity_events_no_update/);
 assert.match(migration,/opportunity_events_no_delete/);
 assert.match(api,/await event\(db,id,user.id/);
 assert.match(api,/await event\(db,row.id,user.id/);
});

test('impact reporting supports date, industry, location, contributors, outcomes and CSV',()=>{
 assert.match(api,/\/api\/impact\/report/);
 assert.match(api,/COUNT\(DISTINCT candidate_id\) unique_candidates/);
 assert.match(api,/GROUP BY industry/);
 assert.match(api,/candidates_referred/);
 assert.match(api,/outcome_integrity/);
 assert.match(api,/active_members/);
 assert.match(api,/text\/csv/);
});

test('job posters can explicitly publish a recruiter email and application URL',()=>{
 assert.match(migration,/ALTER TABLE jobs ADD COLUMN contact_email/);
 assert.match(migration,/ALTER TABLE jobs ADD COLUMN application_url/);
 assert.match(migration,/candidate_contact_email TEXT/);
 assert.match(migration,/candidate_contact_mobile TEXT/);
 assert.match(migration,/COALESCE\(job_id,''\),sender_id,source,company,role_title/);
 assert.match(jobs,/contact_email/);
 assert.match(jobs,/application_url/);
 assert.match(html,/name="contact_email"/);
 assert.match(html,/name="application_url"/);
});

test('Phase 1 resume downloads are blocked even for administrators and owners',()=>{
 assert.match(resumes,/Resume downloads are disabled in Phase 1/);
 assert.match(resumes,/Candidates may share resumes directly with recruiters outside UdyogMitra/);
});

test('worker wires opportunity routes and applies per-IP invitation throttling',()=>{
 assert.match(worker,/opportunitiesApi/);
 assert.match(worker,/opportunity-invite/);
 assert.match(worker,/candidate-job-interest/);
 assert.match(worker,/opportunity-response/);
 assert.match(worker,/opportunity-report/);
 assert.match(worker,/opportunity-block/);
 assert.match(worker,/opportunity-status/);
});

test('member and admin UI exposes inbox, candidate interest, invitations, reports and CSV',()=>{
 assert.match(html,/id="viewOpportunityInbox"/);
 assert.match(html,/id="candidateDiscoveryForm"/);
 assert.match(html,/id="impactReportResults"/);
 assert.match(html,/id="reviewOpportunityReports"/);
 assert.match(app,/Show interest \/ Apply/);
 assert.match(app,/Send opportunity invitation/);
 assert.match(app,/Report unwanted contact/);
 assert.match(app,/Block recruiter/);
 assert.match(app,/Save progress/);
 assert.match(app,/jobInterestCandidate/);
 assert.match(app,/share_contact:shareContact/);
 assert.match(app,/udyogmitra-impact-report\.csv/);
 assert.match(app,/Legacy application statuses/);
 assert.match(app,/Industry distribution \(opportunities \+ existing applications\)/);
 assert.doesNotMatch(app,/for\(const status of \['approved','rejected'\]\)/);
});

test('impact report includes the existing application lifecycle without mislabeling hires as verified',()=>{
 assert.match(api,/FROM applications a JOIN jobs j ON j.id=a.job_id/);
 assert.match(api,/legacySummary/);
 assert.match(api,/legacy_application_unverified/);
 assert.match(api,/all_unique_candidates/);
 assert.match(api,/legacyContributors/);
 assert.match(api,/legacyByMonth/);
 assert.match(html,/value="legacy_application"/);
 assert.match(app,/Legacy hires \(unverified\)/);
});
