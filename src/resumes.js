import {response,allowed,secureResponse} from './security.js';
const fail=(message,status=400)=>response({error:message},status);
async function queueDelete(db,key,reason,actor){if(!key)return;await db.prepare('INSERT OR IGNORE INTO resume_deletion_queue(id,r2_key,reason,requested_by) VALUES(?,?,?,?)').bind(crypto.randomUUID(),key,reason,actor||null).run();}
export async function resumeApi(req,env,user,url){const db=env.DB;
const withdrawal=url.pathname.match(/^\/api\/candidates\/([^/]+)\/withdraw-consent$/);
if(withdrawal&&req.method==='POST'){
 const candidateId=withdrawal[1];
 if(!await allowed(db,user.id,'applications','modify'))return fail('Forbidden',403);
 const candidate=await db.prepare('SELECT id,created_by FROM candidates WHERE id=?').bind(candidateId).first();
 if(!candidate)return fail('Candidate not found',404);
 if(candidate.created_by!==user.id)return fail('Forbidden',403);
 const resume=await db.prepare('SELECT r2_key FROM candidate_resumes WHERE candidate_id=?').bind(candidateId).first();
 const activeOpportunities=(await db.prepare("SELECT id,sender_id,status FROM opportunity_contacts WHERE candidate_id=? AND status IN ('sent','interested','applied','interview','offered')").bind(candidateId).all()).results||[];
 await db.batch([
  db.prepare('DELETE FROM candidate_resumes WHERE candidate_id=?').bind(candidateId),
  ...(resume?.r2_key?[db.prepare('INSERT OR IGNORE INTO resume_deletion_queue(id,r2_key,reason,requested_by) VALUES(?,?,?,?)').bind(crypto.randomUUID(),resume.r2_key,'candidate_consent_withdrawal',user.id)]:[]),
  db.prepare("UPDATE applications SET note='' WHERE candidate_id=?").bind(candidateId),
  db.prepare("UPDATE mentorship_requests SET note='',status=CASE WHEN status IN ('open','accepted') THEN 'cancelled' ELSE status END,updated_at=CURRENT_TIMESTAMP WHERE candidate_id=?").bind(candidateId),
  db.prepare("UPDATE candidates SET full_name='Withdrawn candidate',mobile=NULL,email=NULL,qualification='',skills='',experience_years=0,preferred_location='',desired_roles='',visibility='private',job_status='paused',resume_disclosure_consent=0,resume_disclosure_consented_at=NULL,consent_withdrawn_at=CURRENT_TIMESTAMP WHERE id=? AND created_by=?").bind(candidateId,user.id),
  db.prepare("INSERT INTO admin_audit_log(id,actor_id,action,target_id,details) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),user.id,'candidate.consent.withdrawn',candidateId,'Profile anonymized; resume access revoked; notes cleared; application status retained'),
  db.prepare('UPDATE opportunity_contacts SET candidate_contact_email=NULL,candidate_contact_mobile=NULL WHERE candidate_id=?').bind(candidateId),
  ...activeOpportunities.flatMap(o=>[
   db.prepare("UPDATE opportunity_contacts SET status='withdrawn',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?").bind(o.id,o.status),
   db.prepare('INSERT INTO opportunity_events(id,opportunity_id,actor_id,from_status,to_status,note) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),o.id,user.id,o.status,'withdrawn','Candidate withdrew consent'),
   db.prepare('INSERT INTO in_app_notifications(id,user_id,opportunity_id,kind,title,body) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),o.sender_id,o.id,'candidate_withdrawal','Candidate withdrew consent','This candidate is no longer available for this opportunity.')
  ])
 ]);
 if(resume?.r2_key&&env.RESUMES){try{await env.RESUMES.delete(resume.r2_key);await db.prepare('DELETE FROM resume_deletion_queue WHERE r2_key=?').bind(resume.r2_key).run()}catch(error){console.error('Candidate resume cleanup queued for retry',{candidateId,message:String(error?.message||error).slice(0,200)})}}
 return response({ok:true,message:'Candidate profile anonymized, resume access revoked, referral and mentoring notes cleared, and open guidance requests cancelled. Application status history is retained for audit.'});
}
const adminReviewId=url.pathname.startsWith('/api/admin/resumes/')&&url.pathname.endsWith('/review-download')?url.pathname.slice('/api/admin/resumes/'.length,-'/review-download'.length):null;
if(adminReviewId&&req.method==='GET')return fail('Resume downloads are disabled in Phase 1. Candidates may share resumes directly with recruiters outside UdyogMitra.',403);
if(adminReviewId&&req.method==='GET'){
 if(!env.RESUMES)return fail('Private resume storage not configured',503);
 if(!await allowed(db,user.id,'users','view'))return fail('Forbidden',403);
 const row=await db.prepare('SELECT r2_key,media_type,scan_status FROM candidate_resumes WHERE candidate_id=?').bind(adminReviewId).first();
 if(!row)return fail('Resume not found',404);
 const obj=await env.RESUMES.get(row.r2_key);if(!obj)return fail('Resume unavailable',404);
 await db.prepare('INSERT INTO admin_audit_log(id,actor_id,action,target_id,details) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,'resume.quarantine.review.download',adminReviewId,'Administrator review copy; not an employer download').run();
 return secureResponse(new Response(obj.body,{headers:{'Content-Type':row.media_type,'Content-Disposition':'attachment; filename="quarantine-review.'+(row.media_type==='application/pdf'?'pdf':'docx')+'"','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Pragma':'no-cache'}}));
}
const m=url.pathname.match(/^\/api\/candidates\/([^/]+)\/resume$/);if(!m)return null;const candidateId=m[1];if(!env.RESUMES)return fail('Private resume storage not configured',503);
const candidate=await db.prepare('SELECT id,created_by,consent_confirmed,consent_withdrawn_at FROM candidates WHERE id=?').bind(candidateId).first();if(!candidate)return fail('Candidate not found',404);
if(req.method==='POST'){if(!await allowed(db,user.id,'applications','create'))return fail('Forbidden',403);if(candidate.created_by!==user.id)return fail('Forbidden',403);if(!candidate.consent_confirmed||candidate.consent_withdrawn_at)return fail('Active candidate consent is required before uploading a resume',403);const form=await req.formData().catch(()=>null),file=form?.get('resume');if(!file||typeof file.arrayBuffer!=='function')return fail('Resume file required');if(file.size>2*1024*1024||file.size<10)return fail('Resume must be between 10 bytes and 2MB');const memberUsage=await db.prepare('SELECT COALESCE(SUM(r.byte_size),0) bytes FROM candidate_resumes r JOIN candidates c ON c.id=r.candidate_id WHERE c.created_by=?').bind(user.id).first();const platformUsage=await db.prepare('SELECT COALESCE(SUM(byte_size),0) bytes FROM candidate_resumes').first();const memberLimit=Number(env.RESUME_MEMBER_QUOTA_BYTES||8*1024*1024),platformLimit=Number(env.RESUME_PLATFORM_QUOTA_BYTES||8*1024*1024*1024);const previousSize=Number((await db.prepare('SELECT byte_size FROM candidate_resumes WHERE candidate_id=?').bind(candidateId).first())?.byte_size||0);if(Number(memberUsage?.bytes||0)-previousSize+file.size>memberLimit)return fail('Your resume storage quota is full. Remove an old resume or contact the Trust.',413);if(Number(platformUsage?.bytes||0)-previousSize+file.size>platformLimit)return fail('Platform resume storage is temporarily full. Contact the Trust administrator.',507);const isPdf=file.type==='application/pdf',isDocx=file.type==='application/vnd.openxmlformats-officedocument.wordprocessingml.document';if(!isPdf&&!isDocx)return fail('Only PDF and DOCX are allowed');const bytes=await file.arrayBuffer(),sig=new Uint8Array(bytes.slice(0,4));if(isPdf&&!(sig[0]===37&&sig[1]===80&&sig[2]===68&&sig[3]===70)||isDocx&&!(sig[0]===80&&sig[1]===75))return fail('File content does not match declared format');const key='candidates/'+candidateId+'/'+crypto.randomUUID()+(isPdf?'.pdf':'.docx');await env.RESUMES.put(key,bytes,{httpMetadata:{contentType:file.type}});const old=await db.prepare('SELECT r2_key FROM candidate_resumes WHERE candidate_id=?').bind(candidateId).first();try{await db.prepare(`INSERT INTO candidate_resumes(candidate_id,r2_key,media_type,byte_size,uploaded_by) VALUES(?,?,?,?,?) ON CONFLICT(candidate_id) DO UPDATE SET r2_key=excluded.r2_key,media_type=excluded.media_type,byte_size=excluded.byte_size,uploaded_by=excluded.uploaded_by,uploaded_at=CURRENT_TIMESTAMP,scan_status='pending',scan_reviewed_by=NULL,scan_reviewed_at=NULL,scan_review_note=''`).bind(candidateId,key,file.type,file.size,user.id).run()}catch(e){try{await env.RESUMES.delete(key)}catch{await queueDelete(db,key,'failed_resume_metadata_write',user.id)}throw e}if(old?.r2_key){try{await env.RESUMES.delete(old.r2_key)}catch{await queueDelete(db,old.r2_key,'resume_replaced',user.id)}}await db.prepare('INSERT INTO admin_audit_log(id,actor_id,action,target_id,details) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,'resume.upload',candidateId,'Resume uploaded to private R2 storage').run();return response({ok:true},201)}
if(req.method==='GET')return fail('Resume downloads are disabled in Phase 1. Candidates may share resumes directly with recruiters outside UdyogMitra.',403);
if(req.method==='GET'){
 const deny=async reason=>{await db.prepare('INSERT INTO admin_audit_log(id,actor_id,action,target_id,details) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,'resume.download.denied',candidateId,reason).run();return fail(reason,403)};
 if(!await allowed(db,user.id,'applications','view'))return deny('Forbidden');
 const row=await db.prepare('SELECT r2_key,media_type,scan_status FROM candidate_resumes WHERE candidate_id=?').bind(candidateId).first();
 if(!row)return fail('Resume not uploaded',404);
 if(candidate.created_by!==user.id){
  if(row.scan_status!=='approved')return deny('Resume is quarantined pending security review');
  const active=await db.prepare("SELECT id FROM candidates WHERE id=? AND consent_confirmed=1 AND resume_disclosure_consent=1 AND consent_withdrawn_at IS NULL AND visibility='network' AND job_status='seeking'").bind(candidateId).first();
  if(!active)return deny('Candidate consent or discovery access is no longer active');
  const purpose=String(url.searchParams.get('purpose')||'').trim().slice(0,250);
  if(purpose.length<10)return deny('A specific opportunity purpose and accepted terms are required');
  const acceptance=await db.prepare('SELECT id FROM resume_access_acceptances WHERE requester_id=? AND candidate_id=? AND purpose=? AND terms_version=?').bind(user.id,candidateId,purpose,'resume-access-v1-2026-12-05').first();
  if(!acceptance)return deny('Accept the current resume access terms before downloading');
 }
 const obj=await env.RESUMES.get(row.r2_key);if(!obj)return fail('Resume unavailable',404);
 await db.prepare('INSERT INTO admin_audit_log(id,actor_id,action,target_id,details) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,'resume.download',candidateId,'Authorized resume access; terms enforced for third-party access').run();
 return secureResponse(new Response(obj.body,{headers:{'Content-Type':row.media_type,'Content-Disposition':'attachment; filename="candidate-resume.'+(row.media_type==='application/pdf'?'pdf':'docx')+'"','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Pragma':'no-cache'}}))
}
return fail('Method not allowed',405)}
