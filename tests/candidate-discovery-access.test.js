import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const engagement=read('src/engagement.js');
const resumes=read('src/resumes.js');
const worker=read('src/worker.js');
const html=read('public/index.html');
const app=read('public/app.js');
const migration=read('db/migrations/0009_resume_access_terms.sql');
const quarantineMigration=read('db/migrations/0010_resume_quarantine.sql');
const disclosureMigration=read('db/migrations/0011_resume_disclosure_consent.sql');
const deletionMigration=read('db/migrations/0012_resume_deletion_queue.sql');

test('JD search is authenticated, bounded and limited to active opted-in candidates',()=>{
 assert.match(engagement,/\/api\/candidate-discovery\/search/);
 assert.match(engagement,/str\(d\.jd_text,6000\)/);
 assert.match(engagement,/c\.consent_confirmed=1 AND c\.resume_disclosure_consent=1 AND c\.consent_withdrawn_at IS NULL AND c\.visibility='network' AND c\.job_status='seeking'/);
 assert.match(engagement,/Candidate names, contact details and resume links are withheld/);
});

test('resume terms acceptance is versioned, purpose scoped and stored server-side',()=>{
 assert.match(engagement,/RESUME_TERMS_VERSION/);
 assert.match(engagement,/d\?\.accepted!==true/);
 assert.match(engagement,/INSERT OR IGNORE INTO resume_access_acceptances/);
 assert.match(migration,/UNIQUE\(requester_id,candidate_id,purpose,terms_version\)/);
 assert.match(migration,/terms_snapshot TEXT NOT NULL/);
});

test('third-party resume downloads fail closed without current terms and active consent',()=>{
 assert.match(resumes,/resume_access_acceptances WHERE requester_id=\? AND candidate_id=\? AND purpose=\? AND terms_version=\?/);
 assert.match(resumes,/consent_confirmed=1 AND resume_disclosure_consent=1 AND consent_withdrawn_at IS NULL AND visibility='network' AND job_status='seeking'/);
 assert.match(resumes,/Accept the current resume access terms before downloading/);
 assert.match(resumes,/resume\.download\.denied/);
});

test('JD search, terms acceptance and resume downloads have rate limits',()=>{
 assert.match(worker,/candidate-discovery-search/);
 assert.match(worker,/resume-terms-accept/);
 assert.match(worker,/resume-download/);
});

test('UI exposes JD search and requires explicit terms acceptance before requesting download',()=>{
 assert.match(html,/id="candidateDiscoveryForm"/);
 assert.match(html,/id="jdUpload" type="file"/);
 assert.match(html,/id="resumeTermsDialog"/);
 assert.match(html,/id="resumeTermsAccepted" type="checkbox" required/);
 assert.match(app,/api\/candidate-discovery\/search/);
 assert.match(app,/api\/resume-access\/accept/);
 assert.match(html,/I have read and agree to the terms/);
});

test('new resumes are quarantined until administrator review',()=>{
 assert.match(quarantineMigration,/scan_status TEXT NOT NULL DEFAULT 'pending'/);
 assert.ok(engagement.includes("'/api/admin/resume-review'"));
 assert.match(engagement,/scan_status='pending'/);
 assert.match(engagement,/resume\.scan\.'\+status/);
 assert.match(resumes,/Resume is quarantined pending security review/);
 assert.match(resumes,/resume\.quarantine\.review\.download/);
 assert.match(html,/id="resumeReviewBtn"/);
 assert.match(app,/api\/admin\/resume-review/);
});

test('resume disclosure requires separate candidate opt-in',()=>{
 assert.match(disclosureMigration,/resume_disclosure_consent INTEGER NOT NULL DEFAULT 0/);
 assert.match(engagement,/c\.resume_disclosure_consent=1/);
 assert.match(resumes,/resume_disclosure_consent=1/);
 assert.match(html,/name="resume_disclosure_confirmed"/);
 assert.match(app,/resume_disclosure_confirmed/);
});

test('resume replacement and withdrawal use durable deletion queue and scheduled retries',()=>{
 assert.match(deletionMigration,/CREATE TABLE resume_deletion_queue/);
 assert.match(deletionMigration,/next_attempt_at/);
 assert.match(resumes,/INSERT OR IGNORE INTO resume_deletion_queue/);
 assert.match(worker,/processResumeDeletionQueue/);
 assert.match(worker,/env\.RESUMES\.delete\(item\.r2_key\)/);
 assert.match(worker,/next_attempt_at=datetime\('now',\?\)/);
});
test('replacement resumes always return to pending quarantine and storage quotas are enforced',()=>{
 assert.match(resumes,/scan_status='pending',scan_reviewed_by=NULL,scan_reviewed_at=NULL/);
 assert.match(resumes,/RESUME_MEMBER_QUOTA_BYTES/);
 assert.match(resumes,/RESUME_PLATFORM_QUOTA_BYTES/);
 assert.match(worker,/resume-review-download/);
});

test('administrator cannot approve a resume unless a trusted scanner returns a clean signed-contract result',()=>{
 assert.match(engagement,/env\?\.RESUME_SCANNER/);
 assert.match(engagement,/Automated malware scanning is not configured/);
 assert.match(engagement,/scan\?\.status!=='clean'/);
 assert.match(engagement,/signature_version/);
 assert.match(engagement,/Resume remains quarantined/);
});

test('administrator can inspect resume storage and deletion queue health',()=>{
 assert.match(engagement,/api\/admin\/resume-storage-status/);
 assert.match(engagement,/repeated_deletion_failures/);
 assert.match(html,/id="resumeStorageStatusBtn"/);
 assert.match(app,/api\/admin\/resume-storage-status/);
});
