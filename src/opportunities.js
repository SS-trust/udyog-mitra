import {allowed,response} from './security.js';

const fail=(message,status=400)=>response({error:message},status);
const clean=(value,max=500)=>String(value??'').trim().slice(0,max);
const list=async statement=>(await statement.all()).results||[];
const emailOk=value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const urlOk=value=>{if(!value)return true;try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}};
const event=async(db,id,actor,from,to,note='',source=null)=>db.prepare('INSERT INTO opportunity_events(id,opportunity_id,actor_id,from_status,to_status,note,outcome_source) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),id,actor,from,to,note,source).run();
const notify=async(db,userId,opportunityId,kind,title,body)=>db.prepare('INSERT INTO in_app_notifications(id,user_id,opportunity_id,kind,title,body) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),userId,opportunityId,kind,title,body.slice(0,300)).run();
const allowedCandidate="c.consent_confirmed=1 AND c.consent_withdrawn_at IS NULL AND c.visibility='network' AND c.job_status='seeking'";
const stages=['sent','interested','declined','applied','interview','offered','hired','not_selected','withdrawn','closed'];

export async function opportunitiesApi(req,db,user,url){
 const path=url.pathname,method=req.method;
 if(path==='/api/opportunities/invite'&&method==='POST'){
  if(!await allowed(db,user.id,'applications','create'))return fail('Forbidden',403);
  const d=await req.json().catch(()=>null);if(!d)return fail('Invalid invitation request');
  const candidateId=clean(d.candidate_id,80),jobId=clean(d.job_id,80),company=clean(d.company,150),role=clean(d.role_title,150),message=clean(d.message,1200),email=clean(d.contact_email,254).toLowerCase(),applyUrl=clean(d.application_url,1000);
  if(!candidateId||!company||!role||message.length<10||!emailOk(email)||!urlOk(applyUrl))return fail('Enter candidate, company, role, a message of at least 10 characters, a valid recruiter email and a valid optional application URL');
  const candidate=await db.prepare(`SELECT c.id,c.created_by FROM candidates c JOIN users u ON u.id=c.created_by AND u.status='approved' WHERE c.id=? AND ${allowedCandidate}`).bind(candidateId).first();
  if(!candidate)return fail('Candidate is not currently opted into community discovery',404);
  if(candidate.created_by===user.id)return fail('You cannot send an opportunity invitation to your own candidate profile');
  let industry=clean(d.industry,80)||'general',location=clean(d.location,150),actualCompany=company,actualRole=role;
  if(jobId){
   const job=await db.prepare("SELECT id,poster_id,company,title,category,location,posting_status FROM jobs WHERE id=?").bind(jobId).first();
   if(!job||job.posting_status!=='open')return fail('The selected job is not open',404);
   if(job.poster_id!==user.id&&!await allowed(db,user.id,'jobs','modify'))return fail('Only the job poster can invite candidates for this opening',403);
   actualCompany=job.company;actualRole=job.title;industry=job.category||industry;location=job.location||location;
  }
  const blocked=await db.prepare('SELECT 1 FROM opportunity_blocks WHERE candidate_id=? AND blocker_user_id=?').bind(candidateId,user.id).first();
  if(blocked)return fail('This recruiter is blocked by the candidate',403);
  const id=crypto.randomUUID();
  try{
   await db.prepare("INSERT INTO opportunity_contacts(id,job_id,candidate_id,sender_id,recipient_user_id,source,company,role_title,message,contact_email,application_url,industry,location,status) VALUES(?,?,?,?,?,'recruiter_invited',?,?,?,?,?,?,?,'sent')").bind(id,jobId||null,candidateId,user.id,candidate.created_by,actualCompany,actualRole,message,email,applyUrl||null,industry,location).run();
  }catch(error){if(/UNIQUE constraint/i.test(String(error?.message||error)))return fail('You already have an active invitation for this candidate and opportunity',409);throw error}
  await event(db,id,user.id,null,'sent','Opportunity invitation sent');
  await notify(db,candidate.created_by,id,'opportunity_invitation','New job opportunity',actualRole+' at '+actualCompany+' · from '+email);
  return response({ok:true,id,message:'Opportunity sent. The candidate will see it in their UdyogMitra inbox.'},201);
 }
 const report=path.match(/^\/api\/opportunities\/([^/]+)\/report$/);
 if(report&&method==='POST'){
  if(!await allowed(db,user.id,'applications','modify'))return fail('Forbidden',403);
  const d=await req.json().catch(()=>null),reason=clean(d?.reason,40),details=clean(d?.details,1000);
  if(!['spam','harassment','misleading_job','privacy_concern','other'].includes(reason))return fail('Choose a valid report reason');
  const row=await db.prepare('SELECT id,sender_id,recipient_user_id FROM opportunity_contacts WHERE id=? AND recipient_user_id=?').bind(report[1],user.id).first();
  if(!row)return fail('Opportunity not found',404);
  await db.prepare('INSERT INTO opportunity_reports(id,opportunity_id,reporter_id,reported_user_id,reason,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),row.id,user.id,row.sender_id,reason,details).run();
  await notify(db,row.sender_id,row.id,'opportunity_report_received','Opportunity reported','An opportunity message has been reported for administrator review.');
  return response({ok:true,message:'Report sent to the administrators.'},201);
 }
 const block=path.match(/^\/api\/opportunities\/([^/]+)\/block$/);
 if(block&&method==='POST'){
  if(!await allowed(db,user.id,'applications','modify'))return fail('Forbidden',403);
  const row=await db.prepare('SELECT id,candidate_id,sender_id,source,status FROM opportunity_contacts WHERE id=? AND recipient_user_id=?').bind(block[1],user.id).first();
  if(!row)return fail('Opportunity not found',404);
  if(row.source!=='recruiter_invited')return fail('Only candidates receiving recruiter invitations can block that recruiter here',403);
  await db.prepare('INSERT OR IGNORE INTO opportunity_blocks(candidate_id,blocker_user_id) VALUES(?,?)').bind(row.candidate_id,row.sender_id).run();
  const active=await list(db.prepare("SELECT id,status FROM opportunity_contacts WHERE candidate_id=? AND sender_id=? AND status IN ('sent','interested','applied')").bind(row.candidate_id,row.sender_id));
  for(const item of active){const changed=await db.prepare("UPDATE opportunity_contacts SET status='declined',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?").bind(item.id,item.status).run();if(changed.meta.changes)await event(db,item.id,user.id,item.status,'declined','Candidate blocked this sender');}
  return response({ok:true,message:'Recruiter blocked. Future invitations from this member will be prevented.'});
 }
 if(path==='/api/admin/opportunity-reports'&&method==='GET'){
  if(!await allowed(db,user.id,'users','view'))return fail('Administrator access required',403);
  return response({reports:await list(db.prepare("SELECT r.id,r.reason,r.details,r.status,r.created_at,u.full_name reporter_name,s.full_name sender_name,o.company,o.role_title FROM opportunity_reports r JOIN users u ON u.id=r.reporter_id JOIN users s ON s.id=r.reported_user_id JOIN opportunity_contacts o ON o.id=r.opportunity_id ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END,r.created_at DESC LIMIT 200"))});
 }
 const moderation=path.match(/^\/api\/admin\/opportunity-reports\/([^/]+)$/);
 if(moderation&&method==='PATCH'){
  if(!await allowed(db,user.id,'users','modify'))return fail('Administrator access required',403);
  const d=await req.json().catch(()=>null),status=clean(d?.status,20);
  if(!['reviewed','dismissed'].includes(status))return fail('Invalid moderation status');
  const changed=await db.prepare("UPDATE opportunity_reports SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=? AND status='open'").bind(status,user.id,moderation[1]).run();
  if(!changed.meta.changes)return fail('Open report not found or already reviewed',404);
  await db.prepare('INSERT INTO admin_audit_log(id,actor_id,action,target_id,details) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,'opportunity.report.'+status,moderation[1],'Moderation decision').run();
  return response({ok:true});
 }
 if(path==='/api/opportunities'&&method==='GET'){
  if(!await allowed(db,user.id,'applications','view'))return fail('Forbidden',403);
  const inbox=await list(db.prepare("SELECT o.id,o.job_id,o.source,o.company,o.role_title,o.message,o.contact_email,o.application_url,o.candidate_contact_email,o.candidate_contact_mobile,o.industry,o.location,o.status,o.created_at,o.responded_at,o.viewed_at,u.full_name sender_name FROM opportunity_contacts o JOIN users u ON u.id=o.sender_id WHERE o.recipient_user_id=? ORDER BY o.created_at DESC LIMIT 150").bind(user.id));
  const sent=await list(db.prepare("SELECT o.id,o.job_id,o.source,o.company,o.role_title,o.status,o.created_at,o.responded_at,u.full_name candidate_representative FROM opportunity_contacts o JOIN users u ON u.id=o.recipient_user_id WHERE o.sender_id=? ORDER BY o.created_at DESC LIMIT 150").bind(user.id));
  for(const item of inbox){if(!item.viewed_at)await db.prepare('UPDATE opportunity_contacts SET viewed_at=CURRENT_TIMESTAMP WHERE id=? AND recipient_user_id=? AND viewed_at IS NULL').bind(item.id,user.id).run();}
  await db.prepare("UPDATE in_app_notifications SET read_at=CURRENT_TIMESTAMP WHERE user_id=? AND read_at IS NULL").bind(user.id).run();
  return response({inbox,sent});
 }
 if(path==='/api/notifications'&&method==='GET'){
  if(!await allowed(db,user.id,'applications','view'))return fail('Forbidden',403);
  return response({notifications:await list(db.prepare('SELECT id,opportunity_id,kind,title,body,read_at,created_at FROM in_app_notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id))});
 }
 const respond=path.match(/^\/api\/opportunities\/([^/]+)\/respond$/);
 if(respond&&method==='POST'){
  if(!await allowed(db,user.id,'applications','modify'))return fail('Forbidden',403);
  const d=await req.json().catch(()=>null),status=clean(d?.status,20),note=clean(d?.note,500);
  if(!['interested','declined'].includes(status))return fail('Choose interested or declined');
  const row=await db.prepare('SELECT id,sender_id,candidate_id,recipient_user_id,status FROM opportunity_contacts WHERE id=? AND recipient_user_id=?').bind(respond[1],user.id).first();
  if(!row)return fail('Opportunity not found',404);
  if(row.status!=='sent')return fail('This opportunity has already been answered or closed',409);
  const candidate=await db.prepare(`SELECT id FROM candidates c WHERE c.id=? AND c.created_by=? AND ${allowedCandidate}`).bind(row.candidate_id,user.id).first();
  if(!candidate)return fail('Candidate consent is no longer active; response is blocked',403);
  const changed=await db.prepare("UPDATE opportunity_contacts SET status=?,responded_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP,outcome_note=? WHERE id=? AND status='sent'").bind(status,note,respond[1]).run();
  if(!changed.meta.changes)return fail('Opportunity was updated. Refresh and try again.',409);
  await event(db,row.id,user.id,'sent',status,note);
  await notify(db,row.sender_id,row.id,'opportunity_response','Candidate '+status,status==='interested'?'The candidate is interested. Follow up directly using your contact email.':'The candidate declined this opportunity.');
  return response({ok:true,message:status==='interested'?'Interest recorded. Use the recruiter email or application link to proceed directly.':'Response recorded.'});
 }
 if(path==='/api/opportunities'&&method==='POST'){
  if(!await allowed(db,user.id,'applications','create'))return fail('Forbidden',403);
  const d=await req.json().catch(()=>null),candidateId=clean(d?.candidate_id,80),jobId=clean(d?.job_id,80),note=clean(d?.message,1000);
  if(!candidateId||!jobId)return fail('Choose a candidate profile and job');
  const candidate=await db.prepare("SELECT id,created_by,mobile,email,visibility,job_status,consent_confirmed,consent_withdrawn_at FROM candidates WHERE id=? AND created_by=?").bind(candidateId,user.id).first();
  if(!candidate||candidate.job_status!=='seeking'||candidate.consent_confirmed!==1||candidate.consent_withdrawn_at)return fail('Choose your active candidate profile with current consent',404);
  const shareContact=d?.share_contact===true;
  if(shareContact&&!candidate.email&&!candidate.mobile)return fail('The candidate profile has no contact details to share',400);
  const job=await db.prepare("SELECT id,poster_id,company,title,category,location,contact_email,application_url FROM jobs WHERE id=? AND posting_status='open' AND (apply_by IS NULL OR apply_by>=date('now'))").bind(jobId).first();
  if(!job)return fail('Job is not currently open',404);
  if(job.poster_id===user.id)return fail('You cannot express interest in your own job');
  const poster=await db.prepare("SELECT status FROM users WHERE id=?").bind(job.poster_id).first();if(!poster||poster.status!=='approved')return fail('Job poster is unavailable',404);
  const id=crypto.randomUUID();
  try{
   await db.prepare("INSERT INTO opportunity_contacts(id,job_id,candidate_id,sender_id,recipient_user_id,source,company,role_title,message,contact_email,application_url,industry,location,candidate_contact_email,candidate_contact_mobile,status) VALUES(?,?,?,?,?,'candidate_interest',?,?,?,?,?,?,?,?,?,'interested')").bind(id,job.id,candidateId,user.id,job.poster_id,job.company,job.title,note,job.contact_email||'',job.application_url||null,job.category||'general',job.location||'',shareContact?candidate.email:null,shareContact?candidate.mobile:null).run();
  }catch(error){if(/UNIQUE constraint/i.test(String(error?.message||error)))return fail('You have already shown interest in this job',409);throw error}
  await event(db,id,user.id,null,'interested','Candidate expressed interest');
  await notify(db,job.poster_id,id,'candidate_interest','A candidate is interested in your job',job.title+' · '+job.company);
  return response({ok:true,id,message:'Your interest was sent to the job poster.'},201);
 }
 const statusRoute=path.match(/^\/api\/opportunities\/([^/]+)\/status$/);
 if(statusRoute&&method==='PATCH'){
  if(!await allowed(db,user.id,'applications','modify'))return fail('Forbidden',403);
  const d=await req.json().catch(()=>null),next=clean(d?.status,20),note=clean(d?.note,500),source=d?.outcome_source;
  if(!stages.includes(next)||!['candidate_reported','recruiter_reported','independently_verified',null,undefined].includes(source))return fail('Invalid status or outcome source');
  const row=await db.prepare('SELECT id,job_id,candidate_id,sender_id,recipient_user_id,source,status FROM opportunity_contacts WHERE id=?').bind(statusRoute[1]).first();
  if(!row)return fail('Opportunity not found',404);
  const job=row.job_id?await db.prepare('SELECT poster_id FROM jobs WHERE id=?').bind(row.job_id).first():null;
  const actorIsSender=row.sender_id===user.id,actorIsPoster=job?.poster_id===user.id,actorIsRecipient=row.recipient_user_id===user.id;
  if(!actorIsSender&&!actorIsPoster&&!actorIsRecipient)return fail('Forbidden',403);
  const allowedNext={sent:['applied','interview','offered','hired','not_selected','closed'],interested:['applied','interview','offered','hired','not_selected','withdrawn','closed'],applied:['interview','offered','hired','not_selected','withdrawn','closed'],interview:['offered','hired','not_selected','withdrawn','closed'],offered:['hired','not_selected','withdrawn','closed'],hired:[],declined:[],not_selected:[],withdrawn:[],closed:[]};
  if(!allowedNext[row.status]?.includes(next))return fail('This status transition is not allowed',409);
  if(next==='hired'&&!source)return fail('Record whether this hire is candidate-reported, recruiter-reported or independently verified');
  if(next==='hired'&&source==='candidate_reported'&&!((row.source==='candidate_interest'&&actorIsSender)||(row.source==='recruiter_invited'&&actorIsRecipient)))return fail('Only the candidate representative can report a candidate-reported hire',403);
  if(next==='hired'&&source==='recruiter_reported'&&!actorIsSender&&!actorIsPoster)return fail('Only the recruiter or job poster can report a recruiter-reported hire',403);
  if(next==='hired'&&source==='independently_verified'&&(!await allowed(db,user.id,'users','modify')||note.length<8))return fail('Administrator verification and an evidence note of at least 8 characters are required',403);
  const changed=await db.prepare('UPDATE opportunity_contacts SET status=?,updated_at=CURRENT_TIMESTAMP,outcome_source=CASE WHEN ?=\'hired\' THEN ? ELSE outcome_source END,outcome_note=CASE WHEN ?=\'hired\' THEN ? ELSE outcome_note END WHERE id=? AND status=?').bind(next,next,source||null,next,note,statusRoute[1],row.status).run();
  if(!changed.meta.changes)return fail('Opportunity was updated. Refresh and try again.',409);
  await event(db,row.id,user.id,row.status,next,note,next==='hired'?source:null);
  const other=actorIsRecipient?row.sender_id:row.recipient_user_id;
  await notify(db,other,row.id,'opportunity_status','Opportunity status updated','Status: '+next);
  return response({ok:true,message:'Opportunity status updated.'});
 }
 if(path==='/api/impact/report'&&method==='GET'){
  if(!await allowed(db,user.id,'users','view'))return fail('Administrator access required',403);
  const from=clean(url.searchParams.get('from'),10)||'2000-01-01',to=clean(url.searchParams.get('to'),10)||'2999-12-31',industry=clean(url.searchParams.get('industry'),80),location=clean(url.searchParams.get('location'),150),source=clean(url.searchParams.get('source'),40),status=clean(url.searchParams.get('status'),30),jobId=clean(url.searchParams.get('job_id'),80);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to)return fail('Enter a valid date range');
  if(source&&!['recruiter_invited','candidate_interest','legacy_application'].includes(source))return fail('Invalid source filter');
  const reportStatuses=[...stages,'submitted','acknowledged','referred','rejected'];
  if(status&&!reportStatuses.includes(status))return fail('Invalid status filter');
  const filter="date(o.created_at) BETWEEN date(?) AND date(?) AND (?='' OR o.industry=?) AND (?='' OR o.location LIKE ?) AND (?='' OR o.source=?) AND (?='' OR o.status=?) AND (?='' OR o.job_id=?)";
  const args=[from,to,industry,industry,location,'%'+location+'%',source,source,status,status,jobId,jobId];
  const appFilter="date(a.created_at) BETWEEN date(?) AND date(?) AND (?='' OR j.category=?) AND (?='' OR j.location LIKE ?) AND (?='' OR a.status=?) AND (?='' OR a.job_id=?) AND (?='' OR ?='legacy_application')";
  const appArgs=[from,to,industry,industry,location,'%'+location+'%',status,status,jobId,jobId,source,source];
  const legacySummary=await db.prepare(`SELECT COUNT(*) applications,COUNT(DISTINCT a.candidate_id) unique_candidates,SUM(CASE WHEN a.status='submitted' THEN 1 ELSE 0 END) submitted,SUM(CASE WHEN a.status='acknowledged' THEN 1 ELSE 0 END) acknowledged,SUM(CASE WHEN a.status='referred' THEN 1 ELSE 0 END) referred,SUM(CASE WHEN a.status='interview' THEN 1 ELSE 0 END) interviews,SUM(CASE WHEN a.status='offered' THEN 1 ELSE 0 END) offers,SUM(CASE WHEN a.status='hired' THEN 1 ELSE 0 END) hires,SUM(CASE WHEN a.status='rejected' THEN 1 ELSE 0 END) rejected FROM applications a JOIN jobs j ON j.id=a.job_id WHERE ${appFilter}`).bind(...appArgs).first();
  const legacyIndustries=await list(db.prepare(`SELECT COALESCE(j.category,'general') industry,COUNT(*) applications,COUNT(DISTINCT a.candidate_id) candidates,SUM(CASE WHEN a.status='hired' THEN 1 ELSE 0 END) hires FROM applications a JOIN jobs j ON j.id=a.job_id WHERE ${appFilter} GROUP BY j.category ORDER BY applications DESC LIMIT 30`).bind(...appArgs));
  const legacyLocations=await list(db.prepare(`SELECT j.location,COUNT(*) applications,COUNT(DISTINCT a.candidate_id) candidates FROM applications a JOIN jobs j ON j.id=a.job_id WHERE ${appFilter} GROUP BY j.location ORDER BY applications DESC LIMIT 30`).bind(...appArgs));
  const legacyContributors=await list(db.prepare(`SELECT u.full_name member,COUNT(DISTINCT a.candidate_id) candidates_referred,COUNT(*) applications,SUM(CASE WHEN a.status='hired' THEN 1 ELSE 0 END) hires FROM applications a JOIN jobs j ON j.id=a.job_id JOIN users u ON u.id=a.submitted_by WHERE ${appFilter} GROUP BY a.submitted_by ORDER BY candidates_referred DESC,applications DESC LIMIT 20`).bind(...appArgs));
  const legacyByMonth=await list(db.prepare(`SELECT substr(a.created_at,1,7) period,COUNT(*) applications,COUNT(DISTINCT a.candidate_id) candidates,SUM(CASE WHEN a.status='hired' THEN 1 ELSE 0 END) hires FROM applications a JOIN jobs j ON j.id=a.job_id WHERE ${appFilter} GROUP BY substr(a.created_at,1,7) ORDER BY period`).bind(...appArgs));
  const legacyStatus=await list(db.prepare(`SELECT a.status,COUNT(*) applications FROM applications a JOIN jobs j ON j.id=a.job_id WHERE ${appFilter} GROUP BY a.status ORDER BY applications DESC`).bind(...appArgs));
  const legacyActiveMembers=await db.prepare(`SELECT COUNT(DISTINCT member_id) active_members FROM (SELECT a.submitted_by member_id FROM applications a JOIN jobs j ON j.id=a.job_id WHERE ${appFilter} UNION SELECT j.poster_id member_id FROM applications a JOIN jobs j ON j.id=a.job_id WHERE ${appFilter})`).bind(...appArgs,...appArgs).first();
  const summary=await db.prepare(`SELECT COUNT(*) opportunities,COUNT(DISTINCT candidate_id) unique_candidates,COUNT(DISTINCT sender_id) active_referrers,SUM(CASE WHEN status='sent' THEN 1 ELSE 0 END) contacted,SUM(CASE WHEN status='interested' THEN 1 ELSE 0 END) interested,SUM(CASE WHEN status='applied' THEN 1 ELSE 0 END) applied,SUM(CASE WHEN status='interview' THEN 1 ELSE 0 END) interviews,SUM(CASE WHEN status='offered' THEN 1 ELSE 0 END) offers,SUM(CASE WHEN status='hired' THEN 1 ELSE 0 END) reported_hires,SUM(CASE WHEN status='declined' THEN 1 ELSE 0 END) declined,SUM(CASE WHEN status='not_selected' THEN 1 ELSE 0 END) not_selected,SUM(CASE WHEN source='candidate_interest' THEN 1 ELSE 0 END) referral_requests,SUM(CASE WHEN source='recruiter_invited' THEN 1 ELSE 0 END) recruiter_invitations FROM opportunity_contacts o WHERE ${filter}`).bind(...args).first();
  const activeMembers=await db.prepare(`SELECT COUNT(DISTINCT member_id) active_members FROM (SELECT sender_id member_id FROM opportunity_contacts o WHERE ${filter} UNION SELECT recipient_user_id member_id FROM opportunity_contacts o WHERE ${filter})`).bind(...args,...args).first();
  const registeredMembers=await db.prepare("SELECT COUNT(*) approved_members FROM users WHERE status='approved'").first();
  const viewed=await db.prepare(`SELECT COUNT(*) viewed_opportunities FROM opportunity_contacts o WHERE ${filter} AND viewed_at IS NOT NULL`).bind(...args).first();
  const funnel=await db.prepare(`SELECT COUNT(DISTINCT CASE WHEN e.to_status='sent' THEN e.opportunity_id END) contacted,COUNT(DISTINCT CASE WHEN e.to_status='interested' THEN e.opportunity_id END) interested,COUNT(DISTINCT CASE WHEN e.to_status='applied' THEN e.opportunity_id END) applied,COUNT(DISTINCT CASE WHEN e.to_status='interview' THEN e.opportunity_id END) interviews,COUNT(DISTINCT CASE WHEN e.to_status='offered' THEN e.opportunity_id END) offers,COUNT(DISTINCT CASE WHEN e.to_status='hired' THEN e.opportunity_id END) hires FROM opportunity_events e JOIN opportunity_contacts o ON o.id=e.opportunity_id WHERE ${filter} AND o.source='recruiter_invited'`).bind(...args).first();
  const responseTime=await db.prepare(`SELECT AVG((julianday(o.responded_at)-julianday(o.created_at))*24) avg_response_hours FROM opportunity_contacts o WHERE ${filter} AND responded_at IS NOT NULL`).bind(...args).first();
  const hireTime=await db.prepare(`SELECT AVG(julianday(e.created_at)-julianday(o.created_at)) avg_days_to_hire FROM opportunity_events e JOIN opportunity_contacts o ON o.id=e.opportunity_id WHERE ${filter} AND e.to_status='hired'`).bind(...args).first();
  const allUnique=await db.prepare(`SELECT COUNT(DISTINCT candidate_id) total_unique_candidates FROM (SELECT candidate_id FROM opportunity_contacts o WHERE ${filter} UNION SELECT a.candidate_id FROM applications a JOIN jobs j ON j.id=a.job_id WHERE ${appFilter})`).bind(...args,...appArgs).first();
  const rate=(n,d)=>d?Math.round((Number(n||0)/Number(d))*1000)/10:null;
  const funnelRates={contacted_to_interested:rate(funnel?.interested,funnel?.contacted),interested_to_applied:rate(funnel?.applied,funnel?.interested),applied_to_interview:rate(funnel?.interviews,funnel?.applied),interview_to_offer:rate(funnel?.offers,funnel?.interviews),offer_to_hire:rate(funnel?.hires,funnel?.offers)};
  const industries=await list(db.prepare(`SELECT industry,COUNT(*) opportunities,COUNT(DISTINCT candidate_id) candidates,SUM(CASE WHEN status='hired' THEN 1 ELSE 0 END) reported_hires FROM opportunity_contacts o WHERE ${filter} GROUP BY industry ORDER BY opportunities DESC LIMIT 30`).bind(...args));
  const locations=await list(db.prepare(`SELECT location,COUNT(*) opportunities,COUNT(DISTINCT candidate_id) candidates FROM opportunity_contacts o WHERE ${filter} GROUP BY location ORDER BY opportunities DESC LIMIT 30`).bind(...args));
  const contributors=await list(db.prepare(`SELECT u.full_name member,COUNT(DISTINCT o.candidate_id) candidates_referred,COUNT(*) opportunities,SUM(CASE WHEN o.status='hired' THEN 1 ELSE 0 END) reported_hires FROM opportunity_contacts o JOIN users u ON u.id=o.sender_id WHERE ${filter} AND o.source='recruiter_invited' GROUP BY o.sender_id ORDER BY candidates_referred DESC,opportunities DESC LIMIT 20`).bind(...args));
  const requesters=await list(db.prepare(`SELECT u.full_name member,COUNT(*) referral_requests,COUNT(DISTINCT o.candidate_id) candidates_requested FROM opportunity_contacts o JOIN users u ON u.id=o.sender_id WHERE ${filter} AND o.source='candidate_interest' GROUP BY o.sender_id ORDER BY referral_requests DESC LIMIT 20`).bind(...args));
  const byMonth=await list(db.prepare(`SELECT substr(o.created_at,1,7) period,COUNT(*) opportunities,COUNT(DISTINCT candidate_id) candidates,SUM(CASE WHEN status='hired' THEN 1 ELSE 0 END) reported_hires FROM opportunity_contacts o WHERE ${filter} GROUP BY substr(o.created_at,1,7) ORDER BY period`).bind(...args));
  const sourceBreakdown=await list(db.prepare(`SELECT source,COUNT(*) opportunities,COUNT(DISTINCT candidate_id) candidates FROM opportunity_contacts o WHERE ${filter} GROUP BY source`).bind(...args));
  if(Number(legacySummary?.applications||0)>0)sourceBreakdown.push({source:'legacy_application',opportunities:0,candidates:Number(legacySummary.unique_candidates||0),applications:Number(legacySummary.applications||0)});
  const outcome=await list(db.prepare(`SELECT COALESCE(outcome_source,'not_recorded') source,COUNT(*) hires FROM opportunity_contacts o WHERE ${filter} AND status='hired' GROUP BY outcome_source`).bind(...args));
  if(url.searchParams.get('format')==='csv'){
   const rows=[['Period from',from],['Period to',to],['Legacy applications',legacySummary?.applications||0],['Legacy hires (unverified source)',legacySummary?.hires||0],[],['Source','Opportunities','Applications','Candidates'],...sourceBreakdown.map(x=>[x.source,x.opportunities,x.applications||0,x.candidates]),[],['Industry','Opportunities','Candidates','Reported hires'],...industries.map(x=>[x.industry,x.opportunities,x.candidates,x.reported_hires||0]),[],['Legacy industry','Applications','Candidates','Hires'],...legacyIndustries.map(x=>[x.industry,x.applications,x.candidates,x.hires||0]),[],['Legacy location','Applications','Candidates'],...legacyLocations.map(x=>[x.location,x.applications,x.candidates]),[],['Legacy status','Applications'],...legacyStatus.map(x=>[x.status,x.applications]),[],['Legacy monthly','Applications','Candidates','Hires'],...legacyByMonth.map(x=>[x.period,x.applications,x.candidates,x.hires||0]),[],['Legacy contributor','Candidates referred','Applications','Hires'],...legacyContributors.map(x=>[x.member,x.candidates_referred,x.applications,x.hires||0]),[],['Contributor','Candidates referred','Opportunities','Reported hires'],...contributors.map(x=>[x.member,x.candidates_referred,x.opportunities,x.reported_hires||0])];
   const csv=rows.map(row=>row.map(v=>{const s=String(v??'');return '"'+(/^[=+@-]/.test(s)?"'":"")+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');
   return new Response(csv,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="udyogmitra-impact-report.csv"','Cache-Control':'no-store'}});
  }
  return response({period:{from,to,industry,location,source,status,job_id:jobId},summary:{...summary,active_members:Number(activeMembers?.active_members||0),legacy_active_members:Number(legacyActiveMembers?.active_members||0),approved_members:Number(registeredMembers?.approved_members||0),viewed_opportunities:Number(viewed?.viewed_opportunities||0),legacy_applications:Number(legacySummary?.applications||0),legacy_hires:Number(legacySummary?.hires||0),all_recorded_hires:Number(summary?.reported_hires||0)+Number(legacySummary?.hires||0),all_unique_candidates:Number(allUnique?.total_unique_candidates||0)},legacy:{summary:legacySummary,industries:legacyIndustries,locations:legacyLocations,contributors:legacyContributors,by_month:legacyByMonth,status:legacyStatus},funnel:{...funnel,conversion_rates:funnelRates},timing:{average_response_hours:responseTime?.avg_response_hours??null,average_days_to_hire:hireTime?.avg_days_to_hire??null},source_breakdown:sourceBreakdown,industries,locations,contributors,requesters,by_month:byMonth,outcome_integrity:[...outcome,...(Number(legacySummary?.hires||0)?[{source:'legacy_application_unverified',hires:Number(legacySummary.hires)}]:[])],note:'Opportunity hires are candidate-reported, recruiter-reported or independently verified. Legacy application hires are existing application status records without a stored outcome verification source. These counts are not a guarantee of placement.'});
 }
 return null;
}
