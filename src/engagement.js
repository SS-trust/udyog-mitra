import {response,allowed} from './security.js';
import {rankedJobs,scoreMatch} from './matching.js';
const out=(m,s=400)=>response({error:m},s);
const str=(v,max=200)=>String(v??'').trim().slice(0,max);
const rows=async q=>(await q.all()).results||[];
const audit=async(db,user,action,target,details='')=>db.prepare('INSERT INTO admin_audit_log(id,actor_id,action,target_id,details) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user,action,target,details).run();
const RESUME_TERMS_VERSION='resume-access-v1-2026-12-05';
const RESUME_TERMS=`UdyogMitra Responsible Candidate Information and Resume Access Terms

1. Authorized purpose: I will use this candidate information only to assess the candidate for a genuine employment, internship, apprenticeship or disclosed work opportunity, or to make a specific consented referral for that opportunity.
2. Candidate consent: I will not contact, shortlist, interview, refer or otherwise process the candidate unless the candidate has authorized the relevant disclosure and contact for this opportunity. Network discovery consent alone does not authorize every employer to contact the candidate.
3. Confidentiality: I will keep the resume confidential, share it only with personnel directly involved in this opportunity where necessary, and protect it with reasonable security.
4. No onward distribution: I will not publish, sell, upload to public databases, forward to unrelated employers, add to marketing lists or disclose to third parties without the candidate's specific prior permission and a lawful basis.
5. No misuse or discrimination: I will not use the information for advertising, unrelated profiling, harassment, unrelated identity checks, credit/insurance decisions or unlawful discrimination.
6. Trust contribution: If I use a candidate referral, introduction or information obtained through UdyogMitra for a commercial placement, recruitment assignment or other profit-making engagement, I will disclose this to the Trust and share the contribution formally approved by the Trust. The exact percentage/formula, due date and payment method must be published by the Trust before this clause is financially enforced; no percentage is implied by this version.
7. No guarantee: UdyogMitra and the Trust do not guarantee candidate accuracy, availability, suitability, employment, payment or commercial outcome. I remain responsible for verifying job details and complying with applicable laws.
8. Data minimization: I will download only when necessary, store securely, delete local copies when the opportunity closes or the candidate withdraws/requests deletion, subject only to a legal retention obligation, and confirm deletion if requested.
9. Incident reporting: I will promptly notify the Trust of loss, unauthorized access, accidental disclosure or suspected misuse and cooperate with containment and deletion.
10. No employment relationship: The Trust is not the employer, recruitment agent or guarantor of placement unless separately agreed in writing.
11. Audit and enforcement: Acceptance and downloads are logged for security and accountability. Access may be suspended for breach; the Trust may investigate complaints and pursue lawful remedies.
12. Authority: I am authorized to access the platform and, when acting for a company, to bind myself and ensure relevant personnel comply.`;
const stopWords=new Set(['the','and','for','with','from','that','this','will','are','you','your','our','have','has','into','who','what','when','where','how','all','any','not','but','can','per','job','role','work','years','year','required','requirement','candidate']);
const wordTokens=value=>[...new Set((String(value||'').toLowerCase().match(/[\p{L}\p{M}\p{N}+#.]+/gu)||[]).filter(x=>x.length>1&&!stopWords.has(x)))];
function jdCandidateScore(candidate,terms,location,experienceMin,experienceMax){
 const fields=wordTokens([candidate.skills,candidate.desired_roles,candidate.qualification].join(' '));
 const matched=terms.filter(t=>fields.includes(t));
 const score=terms.length?Math.round(85*matched.length/terms.length):0;
 const loc=String(candidate.preferred_location||'').toLowerCase();
 const locationMatch=!!(location&&loc&&(loc.includes(location.toLowerCase())||location.toLowerCase().includes(loc)));
 const exp=Number(candidate.experience_years||0);
 const expRequested=experienceMin!==null||experienceMax!==null;
 const expMatch=(experienceMin==null||exp>=experienceMin)&&(experienceMax==null||exp<=experienceMax);
 return {score:Math.min(100,score+(locationMatch?10:0)+(expRequested&&expMatch?10:0)),matched_terms:matched,location_match:locationMatch,experience_match:expMatch};
}

export async function engagementApi(req,db,user,url,env){const p=url.pathname,m=req.method;
if(p==='/api/admin/resume-storage-status'&&m==='GET'){
 if(!await allowed(db,user.id,'users','view'))return out('Forbidden',403);
 const usage=await db.prepare('SELECT COUNT(*) objects,COALESCE(SUM(byte_size),0) bytes FROM candidate_resumes').first();
 const pending=await db.prepare("SELECT COUNT(*) count FROM candidate_resumes WHERE scan_status='pending'").first();
 const rejected=await db.prepare("SELECT COUNT(*) count FROM candidate_resumes WHERE scan_status='rejected'").first();
 const queue=await db.prepare("SELECT COUNT(*) pending,SUM(CASE WHEN attempts>=10 THEN 1 ELSE 0 END) repeated_failures FROM resume_deletion_queue WHERE completed_at IS NULL").first();
 return response({objects:Number(usage?.objects||0),bytes:Number(usage?.bytes||0),pending_scans:Number(pending?.count||0),rejected:Number(rejected?.count||0),pending_deletions:Number(queue?.pending||0),repeated_deletion_failures:Number(queue?.repeated_failures||0),member_quota_bytes:8388608,platform_quota_bytes:8589934592,scanner_configured:!!env?.RESUME_SCANNER});
}
if(p==='/api/admin/resume-review'&&m==='GET'){
 if(!await allowed(db,user.id,'users','view'))return out('Forbidden',403);
 return response({resumes:await rows(db.prepare("SELECT r.candidate_id,r.media_type,r.byte_size,r.uploaded_at,r.scan_status,c.full_name candidate_name,u.full_name uploaded_by FROM candidate_resumes r JOIN candidates c ON c.id=r.candidate_id JOIN users u ON u.id=r.uploaded_by WHERE r.scan_status='pending' ORDER BY r.uploaded_at ASC LIMIT 100"))});
}
const resumeReviewId=p.startsWith('/api/admin/resumes/')&&p.endsWith('/review')?p.slice('/api/admin/resumes/'.length,-'/review'.length):null;
if(resumeReviewId&&m==='POST'){
 if(!await allowed(db,user.id,'users','modify'))return out('Forbidden',403);
 const d=await req.json().catch(()=>null),status=str(d?.status,20);let note=str(d?.note,500);
 if(!['approved','rejected'].includes(status)||note.length<8)return out('Choose approved/rejected and provide a review note of at least 8 characters');
 if(status==='approved'){
  if(!env?.RESUME_SCANNER||typeof env.RESUME_SCANNER.fetch!=='function')return out('Automated malware scanning is not configured. Resume remains quarantined.',503);
  if(!env.RESUMES)return out('Private resume storage is not configured.',503);
  const stored=await db.prepare("SELECT r2_key,media_type,byte_size FROM candidate_resumes WHERE candidate_id=? AND scan_status='pending'").bind(resumeReviewId).first();
  if(!stored)return out('Pending resume not found or already reviewed',404);
  const object=await env.RESUMES.get(stored.r2_key);if(!object)return out('Resume object is unavailable; cannot scan.',503);
  let scanResponse;try{scanResponse=await env.RESUME_SCANNER.fetch('https://resume-scanner.internal/scan',{method:'POST',headers:{'Content-Type':stored.media_type,'X-File-Size':String(stored.byte_size),'X-Object-Key':stored.r2_key},body:object.body})}catch{return out('Malware scanner unavailable. Resume remains quarantined.',503)}
  if(!scanResponse.ok)return out('Malware scanner did not complete successfully. Resume remains quarantined.',503);
  const scan=await scanResponse.json().catch(()=>null);
  if(scan?.status!=='clean'||typeof scan.engine!=='string'||!scan.engine.trim()||typeof scan.signature_version!=='string'||!scan.signature_version.trim())return out('Scanner did not return a verifiable clean result. Resume remains quarantined.',422);
  note='Automated scan clean · '+scan.engine.slice(0,80)+' · signatures '+scan.signature_version.slice(0,80)+' · '+note;
 }
 const changed=await db.prepare("UPDATE candidate_resumes SET scan_status=?,scan_reviewed_by=?,scan_reviewed_at=CURRENT_TIMESTAMP,scan_review_note=? WHERE candidate_id=? AND scan_status='pending'").bind(status,user.id,note,resumeReviewId).run();
 if(!changed.meta.changes)return out('Pending resume not found or already reviewed',404);
 await audit(db,user.id,'resume.scan.'+status,resumeReviewId,note);
 return response({ok:true,message:status==='approved'?'Resume approved for third-party download.':'Resume rejected and blocked from third-party download.'});
}
if(p==='/api/resume-access/terms'&&m==='GET')return response({version:RESUME_TERMS_VERSION,text:RESUME_TERMS});
if(p==='/api/resume-access/accept'&&m==='POST'){
 if(!await allowed(db,user.id,'applications','view'))return out('Forbidden',403);
 const d=await req.json().catch(()=>null),candidateId=str(d?.candidate_id,80),purpose=str(d?.purpose,250);
 if(d?.accepted!==true||!candidateId||purpose.length<10)return out('Explicit acceptance and a specific opportunity purpose are required');
 const candidate=await db.prepare("SELECT c.id FROM candidates c JOIN candidate_resumes r ON r.candidate_id=c.id AND r.scan_status='approved' WHERE c.id=? AND c.consent_confirmed=1 AND c.resume_disclosure_consent=1 AND c.consent_withdrawn_at IS NULL AND c.visibility='network' AND c.job_status='seeking'").bind(candidateId).first();
 if(!candidate)return out('Candidate is not available for resume disclosure',404);
 const resume=await db.prepare('SELECT candidate_id FROM candidate_resumes WHERE candidate_id=?').bind(candidateId).first();
 if(!resume)return out('Resume not uploaded',404);
 await db.prepare('INSERT OR IGNORE INTO resume_access_acceptances(id,requester_id,candidate_id,purpose,terms_version,terms_snapshot) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),user.id,candidateId,purpose,RESUME_TERMS_VERSION,RESUME_TERMS).run();
 await audit(db,user.id,'resume.terms.accepted',candidateId,'Terms '+RESUME_TERMS_VERSION+'; purpose '+purpose.slice(0,160));
 return response({ok:true,version:RESUME_TERMS_VERSION});
}
if(p==='/api/candidate-discovery/search'&&m==='POST'){
 if(!await allowed(db,user.id,'applications','view'))return out('Forbidden',403);
 const d=await req.json().catch(()=>null);if(!d)return out('Invalid search request');
 const jd=str(d.jd_text,6000),role=str(d.role,120),skills=str(d.skills,500),qualification=str(d.qualification,200),location=str(d.location,120);
 const terms=wordTokens([jd,role,skills,qualification].join(' '));
 if(!terms.length)return out('Enter a job description or at least one role, skill or qualification');
 const min=d.experience_min==null||d.experience_min===''?null:Number(d.experience_min),max=d.experience_max==null||d.experience_max===''?null:Number(d.experience_max);
 if((min!==null&&(!Number.isFinite(min)||min<0||min>60))||(max!==null&&(!Number.isFinite(max)||max<0||max>60))||(min!==null&&max!==null&&min>max))return out('Enter a valid experience range');
 const candidates=await rows(db.prepare("SELECT c.id,c.qualification,c.skills,c.experience_years,c.preferred_location,c.desired_roles FROM candidates c WHERE c.consent_confirmed=1 AND c.consent_withdrawn_at IS NULL AND c.visibility='network' AND c.job_status='seeking' ORDER BY c.created_at DESC LIMIT 500"));
 const matches=candidates.map(c=>({...c,match:jdCandidateScore(c,terms,location,min,max)})).filter(c=>c.match.matched_terms.length>0||(location&&c.match.location_match)||((min!==null||max!==null)&&c.match.experience_match)).sort((a,b)=>b.match.score-a.match.score).slice(0,50);
 await audit(db,user.id,'candidate.discovery.searched',null,'JD candidate search; results '+matches.length);
 return response({matches,scanned:candidates.length,method:'Indicative keyword and structured-profile matching. Resume contents are not parsed; this is not an eligibility decision.',note:'Only opted-in, active candidates are included. Candidate names, contact details and resume links are withheld.'});
}

const matches=p.match(/^\/api\/candidates\/([^/]+)\/matches$/);if(matches&&m==='GET'){if(!await allowed(db,user.id,'applications','view'))return out('Forbidden',403);const c=await db.prepare('SELECT * FROM candidates WHERE id=? AND created_by=?').bind(matches[1],user.id).first();if(!c)return out('Candidate not found',404);const jobs=await rows(db.prepare("SELECT id,title,company,location,skills,description,min_experience,max_experience,apply_by,created_at,category FROM jobs WHERE posting_status='open' AND (apply_by IS NULL OR apply_by>=date('now')) ORDER BY created_at DESC LIMIT 500"));return response({matches:rankedJobs(jobs,c),method:'Transparent keyword/location/experience matching, not a guarantee of eligibility'})}
const privacy=p.match(/^\/api\/candidates\/([^/]+)\/privacy$/);if(privacy&&m==='POST'){if(!await allowed(db,user.id,'applications','modify'))return out('Forbidden',403);const d=await req.json().catch(()=>null),id=privacy[1];if(!['private','network'].includes(d?.visibility)||!['seeking','paused','employed'].includes(d?.job_status))return out('Invalid candidate settings');const changed=await db.prepare('UPDATE candidates SET visibility=?,job_status=?,desired_roles=? WHERE id=? AND created_by=?').bind(d.visibility,d.job_status,str(d.desired_roles,300),id,user.id).run();if(changed.meta.changes)await audit(db,user.id,'candidate.privacy.updated',id,'Visibility '+d.visibility+'; status '+d.job_status);return changed.meta.changes?response({ok:true}):out('Candidate not found',404)}
if(p==='/api/requirements'&&m==='GET'){if(!await allowed(db,user.id,'applications','view'))return out('Forbidden',403);const all=await rows(db.prepare("SELECT c.id,c.qualification,c.skills,c.experience_years,c.preferred_location,c.desired_roles,c.created_at FROM candidates c WHERE c.consent_confirmed=1 AND c.consent_withdrawn_at IS NULL AND c.visibility='network' AND c.job_status='seeking' ORDER BY c.created_at DESC LIMIT 100"));return response({requirements:all,note:'Only opt-in anonymized profiles are visible. Ask their representing member to apply; do not identify candidates.'})}
if(p==='/api/requirements'&&m==='POST'){if(!await allowed(db,user.id,'applications','modify'))return out('Forbidden',403);const d=await req.json().catch(()=>null),id=str(d?.candidate_id,80),visibility=d?.visibility==='network'?'network':d?.visibility==='private'?'private':null,status=['seeking','employed','paused'].includes(d?.job_status)?d.job_status:null;if(!visibility||!status)return out('Invalid discovery preference');const updated=await db.prepare('UPDATE candidates SET visibility=?,job_status=?,desired_roles=? WHERE id=? AND created_by=?').bind(visibility,status,str(d?.desired_roles,300),id,user.id).run();if(!updated.meta.changes)return out('Candidate not found',404);await audit(db,user.id,'candidate.discovery.updated',id,'Visibility '+visibility+'; status '+status);return response({ok:true})}
const recommendations=p.match(/^\/api\/jobs\/([^/]+)\/matches$/);if(recommendations&&m==='GET'){if(!await allowed(db,user.id,'jobs','view'))return out('Forbidden',403);const job=await db.prepare('SELECT * FROM jobs WHERE id=? AND poster_id=?').bind(recommendations[1],user.id).first();if(!job)return out('Your job not found',404);const available=await rows(db.prepare("SELECT id,qualification,skills,experience_years,preferred_location,desired_roles,created_at FROM candidates WHERE consent_confirmed=1 AND consent_withdrawn_at IS NULL AND visibility='network' AND job_status='seeking' ORDER BY created_at DESC LIMIT 300"));return response({matches:available.map(c=>({...c,match:scoreMatch(job,c)})).sort((a,b)=>b.match.score-a.match.score).slice(0,20),note:'Candidate names and contact information remain private. Applicants or their representatives must opt to apply.'})}
if(p==='/api/mentors'&&m==='GET'){if(!await allowed(db,user.id,'applications','view'))return out('Forbidden',403);return response({mentors:await rows(db.prepare("SELECT mp.user_id,u.full_name,mp.areas,mp.bio FROM mentor_profiles mp JOIN users u ON u.id=mp.user_id WHERE mp.active=1 AND u.status='approved' LIMIT 100"))})}
if(p==='/api/mentors'&&m==='POST'){if(!await allowed(db,user.id,'applications','modify'))return out('Forbidden',403);const d=await req.json().catch(()=>null),areas=str(d?.areas,120);if(!areas)return out('Specify mentoring areas');await db.prepare('INSERT INTO mentor_profiles(user_id,areas,bio,active) VALUES(?,?,?,1) ON CONFLICT(user_id) DO UPDATE SET areas=excluded.areas,bio=excluded.bio,active=1').bind(user.id,areas,str(d?.bio,1000)).run();await audit(db,user.id,'mentor.profile.updated',user.id,areas);return response({ok:true})}
if(p==='/api/mentorship-requests'&&m==='POST'){if(!await allowed(db,user.id,'applications','create'))return out('Forbidden',403);const d=await req.json().catch(()=>null);if(!['resume_review','career_guidance','interview_practice'].includes(d?.area))return out('Invalid guidance area');const c=await db.prepare('SELECT id FROM candidates WHERE id=? AND created_by=?').bind(str(d?.candidate_id,80),user.id).first();if(!c)return out('Candidate not found',404);await db.prepare('INSERT INTO mentorship_requests(id,candidate_id,requested_by,area,note) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),c.id,d.area,str(d?.note,1000)).run();await audit(db,user.id,'mentorship.request.created',c.id,d.area);return response({ok:true},201)}
if(p==='/api/mentorship-requests'&&m==='GET'){if(!await allowed(db,user.id,'applications','view'))return out('Forbidden',403);return response({mine:await rows(db.prepare('SELECT id,area,status,created_at FROM mentorship_requests WHERE requested_by=? ORDER BY created_at DESC LIMIT 100').bind(user.id)),open:await rows(db.prepare("SELECT id,area,created_at FROM mentorship_requests WHERE status='open' ORDER BY created_at DESC LIMIT 100")),assigned:await rows(db.prepare("SELECT id,area,status,created_at FROM mentorship_requests WHERE mentor_id=? AND status='accepted' LIMIT 100").bind(user.id))})}
const accept=p.match(/^\/api\/mentorship-requests\/([^/]+)\/accept$/);if(accept&&m==='POST'){if(!await allowed(db,user.id,'applications','modify'))return out('Forbidden',403);const mentor=await db.prepare('SELECT user_id FROM mentor_profiles WHERE user_id=? AND active=1').bind(user.id).first();if(!mentor)return out('Activate mentor profile first',403);const changed=await db.prepare("UPDATE mentorship_requests SET status='accepted',mentor_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='open' AND requested_by<>?").bind(user.id,accept[1],user.id).run();if(changed.meta.changes)await audit(db,user.id,'mentorship.request.accepted',accept[1]);return changed.meta.changes?response({ok:true}):out('Request unavailable',409)}
const completed=p.match(/^\/api\/mentorship-requests\/([^/]+)\/complete$/);if(completed&&m==='POST'){if(!await allowed(db,user.id,'applications','modify'))return out('Forbidden',403);const done=await db.prepare("UPDATE mentorship_requests SET status='completed',updated_at=CURRENT_TIMESTAMP WHERE id=? AND mentor_id=? AND status='accepted'").bind(completed[1],user.id).run();if(done.meta.changes)await audit(db,user.id,'mentorship.request.completed',completed[1]);return done.meta.changes?response({ok:true}):out('Assigned request not found',404)}
const cancel=p.match(/^\/api\/mentorship-requests\/([^/]+)\/cancel$/);if(cancel&&m==='POST'){if(!await allowed(db,user.id,'applications','modify'))return out('Forbidden',403);const done=await db.prepare("UPDATE mentorship_requests SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE id=? AND requested_by=? AND status IN ('open','accepted')").bind(cancel[1],user.id).run();if(done.meta.changes)await audit(db,user.id,'mentorship.request.cancelled',cancel[1]);return done.meta.changes?response({ok:true}):out('Active request not found',404)}
if(p==='/api/impact'&&m==='GET'){if(!await allowed(db,user.id,'applications','view'))return out('Forbidden',403);const c=await db.prepare("SELECT (SELECT count(*) FROM candidates WHERE job_status='seeking') seekers,(SELECT count(*) FROM applications) applications,(SELECT count(*) FROM applications WHERE status IN ('interview','offered','hired')) interviews_or_beyond,(SELECT count(*) FROM applications WHERE status='hired') confirmed_hires,(SELECT count(*) FROM jobs WHERE posting_status='open') open_jobs").first();return response({counts:c,note:'Aggregate service indicators; outcomes are member-reported, not employer-verified'})}
return null}
