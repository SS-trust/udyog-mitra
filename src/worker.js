import {engagementApi} from './engagement.js';
import {opportunitiesApi} from './opportunities.js';
import {resumeApi} from './resumes.js';
import {publicAccountApi,privateAccountApi} from './accounts.js';
import {jobsApi} from './jobs.js';
import {adminApi} from './admin.js';
import {sha256,passwordHash,currentUser,allowed,response,secureResponse,rateLimit} from './security.js';
const fail=(msg,status=400)=>response({error:msg},status);
async function body(req){try{return await req.json()}catch{return null}}
async function audit(db,actor,action,target,detail=''){await db.prepare('INSERT INTO admin_audit_log(id,actor_id,action,target_id,details) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),actor,action,target,detail).run()}
const clean=x=>String(x??'').trim();
async function processResumeDeletionQueue(env){
 const db=env.DB;if(!db||!env.RESUMES)return {processed:0,failed:0};
 await db.prepare("DELETE FROM resume_deletion_queue WHERE completed_at IS NOT NULL AND completed_at<datetime('now','-30 days')").run();
 const due=await db.prepare("SELECT id,r2_key,attempts FROM resume_deletion_queue WHERE completed_at IS NULL AND next_attempt_at<=CURRENT_TIMESTAMP ORDER BY created_at LIMIT 50").all();
 let processed=0,failed=0;
 for(const item of due.results||[]){
  try{await env.RESUMES.delete(item.r2_key);await db.prepare("UPDATE resume_deletion_queue SET completed_at=CURRENT_TIMESTAMP,last_error='' WHERE id=? AND completed_at IS NULL").bind(item.id).run();processed++}
  catch(error){const attempts=Number(item.attempts||0)+1,delay=Math.min(86400,Math.pow(2,Math.min(attempts,16))*60),message=String(error?.message||error).slice(0,300);await db.prepare("UPDATE resume_deletion_queue SET attempts=?,next_attempt_at=datetime('now',?),last_error=? WHERE id=? AND completed_at IS NULL").bind(attempts,'+'+delay+' seconds',message,item.id).run();failed++;if(attempts>=10)console.error('Resume object deletion repeatedly failing; administrator action required',{queueId:item.id,attempts})}
 }
 return {processed,failed};
}
export default {async scheduled(controller,env,ctx){ctx.waitUntil(processResumeDeletionQueue(env))},async fetch(req,env){const url=new URL(req.url),db=env.DB;if(!url.pathname.startsWith('/api/'))return secureResponse(await env.ASSETS.fetch(req));
if(req.method==='GET'&&url.pathname==='/api/health'){
 if(!db)return response({status:'unavailable'},503);
 try{await db.prepare('SELECT 1 AS ok').first();return response({status:'ok'})}
 catch(error){console.error('UdyogMitra health check failed',{name:error?.name||'Error'});return response({status:'unavailable'},503)}
}
if(!['GET','HEAD','OPTIONS'].includes(req.method)){
 const cookieSession=/(?:^|;\s*)um_session=/.test(req.headers.get('cookie')||'');
 const origin=req.headers.get('Origin');
 if(cookieSession&&origin!==url.origin)return fail('Request origin could not be verified. Refresh the page and try again.',403);
 if(origin&&origin!==url.origin)return fail('Cross-origin mutation blocked',403);
 if(req.headers.get('Sec-Fetch-Site')==='cross-site')return fail('Cross-site request blocked',403);
}
if(['POST','PATCH'].includes(req.method)){
 const length=Number(req.headers.get('Content-Length')||0);
 if(/^\/api\/candidates\/[^/]+\/resume$/.test(url.pathname)&&length>3*1024*1024)return fail('Resume upload request exceeds the 3MB request limit',413);
 if(req.headers.get('Content-Type')?.includes('application/json')&&length>1024*1024)return fail('Request body exceeds the 1MB limit',413);
}
const ip=req.headers.get('CF-Connecting-IP')||'unknown';
const rateRules=[
 ['/api/register','POST','registration',5,3600],
 ['/api/login','POST','login-ip',30,900],
 ['/api/activate','POST','activation',10,3600],
 ['/api/setup/first-admin','POST','first-admin-setup',5,3600],
 ['/api/setup/recover-admin','POST','admin-account-recovery',3,3600],
 ['/api/jobs','POST','job-create',20,3600],
 ['/api/candidates','POST','candidate-create',20,3600],
 ['/api/applications','POST','application-submit',30,3600],
 ['/api/mentorship-requests','POST','mentorship-create',10,3600],
 ['/api/candidate-discovery/search','POST','candidate-discovery-search',30,3600],
 ['/api/opportunities/invite','POST','opportunity-invite',20,3600],
 ['/api/opportunities','POST','candidate-job-interest',30,3600],
 ['/api/resume-access/accept','POST','resume-terms-accept',30,3600]
];
let rule=rateRules.find(x=>x[0]===url.pathname&&x[1]===req.method);
if(!rule&&req.method==='POST'&&/^\/api\/opportunities\/[^/]+\/respond$/.test(url.pathname))rule=['opportunity-response','POST','opportunity-response',30,3600];
if(!rule&&req.method==='POST'&&/^\/api\/opportunities\/[^/]+\/report$/.test(url.pathname))rule=['opportunity-report','POST','opportunity-report',5,3600];
if(!rule&&req.method==='POST'&&/^\/api\/opportunities\/[^/]+\/block$/.test(url.pathname))rule=['opportunity-block','POST','opportunity-block',20,3600];
if(!rule&&req.method==='PATCH'&&/^\/api\/opportunities\/[^/]+\/status$/.test(url.pathname))rule=['opportunity-status','PATCH','opportunity-status',60,3600];
if(!rule&&req.method==='GET'&&url.pathname.startsWith('/api/candidates/')&&url.pathname.endsWith('/resume'))rule=['resume-download','GET','resume-download',20,3600];
if(!rule&&req.method==='GET'&&url.pathname.startsWith('/api/admin/resumes/')&&url.pathname.endsWith('/review-download'))rule=['resume-review-download','GET','resume-review-download',20,3600];
if(!rule&&req.method==='POST'&&/^\/api\/candidates\/[^/]+\/resume$/.test(url.pathname))rule=['resume-upload','POST','resume-upload',8,3600];
if(!rule&&!['GET','HEAD','OPTIONS'].includes(req.method)&&url.pathname.startsWith('/api/admin/'))rule=['admin-mutations',req.method,'admin-mutations',60,60];
if(rule){const limit=await rateLimit(db,rule[2],ip,rule[3],rule[4]);if(!limit.allowed)return response({error:'Too many requests. Please wait before trying again.',retry_after_seconds:Math.max(1,limit.resetAt-Math.floor(Date.now()/1000))},429)}

try{
const setup=await publicAccountApi(req,env,url);if(setup)return setup;
if(req.method==='POST'&&url.pathname==='/api/register'){const d=await body(req);if(!d)return fail('Invalid request');const name=clean(d.full_name),mobile=clean(d.mobile).replace(/^(\+91|91)/,''),email=clean(d.email).toLowerCase()||null,password=String(d.password||'');if(password.length>1024)return fail('Password is too long');if(name.length<2||!/^\d{10}$/.test(mobile)||password.length<12||name.length>160)return fail('Enter a name, valid 10-digit phone, and password of at least 12 characters');if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail('Invalid email');const id=crypto.randomUUID(),salt=crypto.randomUUID(),hash=await passwordHash(password,salt);try{await db.batch([db.prepare('INSERT INTO users(id,full_name,mobile,email,password_hash,password_salt) VALUES(?,?,?,?,?,?)').bind(id,name,mobile,email,hash,salt),db.prepare("INSERT INTO approval_requests(id,user_id,status) VALUES(?,?,'pending')").bind(crypto.randomUUID(),id)]);return response({status:'pending',message:'Registration submitted for approval'},201)}catch(e){const message=String(e?.message||'');console.error('UdyogMitra registration database error',{name:e?.name||'Error',message:message.slice(0,300)});if(/UNIQUE constraint failed|PRIMARY KEY constraint failed/i.test(message))return fail('Mobile or email already registered',409);throw e}}
if(req.method==='POST'&&url.pathname==='/api/login'){const d=await body(req);const identifier=clean(d?.identifier),password=String(d?.password||'');if(password.length>1024)return fail('Invalid credentials',401);if(identifier.length>254||!identifier)return fail('Invalid credentials',401);const identifierHash=await sha256(identifier.toLowerCase()),ipHash=await sha256(ip);const throttle=await db.prepare('SELECT failures,locked_until FROM login_throttle_v2 WHERE identifier_hash=? AND ip_hash=?').bind(identifierHash,ipHash).first();if(throttle?.locked_until&&Date.parse(throttle.locked_until)>Date.now())return fail('Too many attempts. Try later.',429);const u=await db.prepare('SELECT * FROM users WHERE mobile=? OR email=?').bind(identifier,identifier.toLowerCase()).first();if(!u||await passwordHash(password,u.password_salt)!==u.password_hash){const failures=(throttle?.failures||0)+1,until=failures>=5?new Date(Date.now()+15*60000).toISOString():null;await db.prepare('INSERT INTO login_throttle_v2(identifier_hash,ip_hash,failures,locked_until) VALUES(?,?,?,?) ON CONFLICT(identifier_hash,ip_hash) DO UPDATE SET failures=excluded.failures,locked_until=excluded.locked_until,updated_at=CURRENT_TIMESTAMP').bind(identifierHash,ipHash,failures>=5?0:failures,until).run();return fail('Invalid credentials',401)}await db.prepare('DELETE FROM login_throttle_v2 WHERE identifier_hash=? AND ip_hash=?').bind(identifierHash,ipHash).run();if(u.status!=='approved')return fail('Your membership is not approved',403);const token=crypto.randomUUID()+crypto.randomUUID(),expires=new Date(Date.now()+8*3600000).toISOString();await db.prepare('INSERT INTO web_user_sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,?)').bind(crypto.randomUUID(),u.id,await sha256(token),expires).run();return secureResponse(new Response(JSON.stringify({user:{id:u.id,name:u.full_name}}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store','Set-Cookie':`um_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`}}))}
if(req.method==='POST'&&url.pathname==='/api/logout'){const m=(req.headers.get('cookie')||'').match(/um_session=([^;]+)/);if(m)await db.prepare('DELETE FROM web_user_sessions WHERE token_hash=?').bind(await sha256(m[1])).run();return secureResponse(new Response('{}',{headers:{'Set-Cookie':'um_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0','Content-Type':'application/json','Cache-Control':'no-store'}}))}
const user=await currentUser(req,db);if(!user)return fail('Authentication required',401);
if(req.method==='GET'&&url.pathname==='/api/me')return response({user,permissions:{admin:await allowed(db,user.id,'users'),approvals:await allowed(db,user.id,'approvals')}});
const specialized=await opportunitiesApi(req,db,user,url)||await engagementApi(req,db,user,url,env)||await resumeApi(req,env,user,url)||await jobsApi(req,db,user,url)||await adminApi(req,db,user,url)||await privateAccountApi(req,db,user,url);if(specialized)return specialized;
if(req.method==='GET'&&url.pathname==='/api/admin/pending'){if(!await allowed(db,user.id,'approvals'))return fail('Forbidden',403);const rows=await db.prepare("SELECT id,full_name,mobile,email,created_at FROM users WHERE status='pending' ORDER BY created_at LIMIT 200").all();return response({users:rows.results})}
if(req.method==='POST'&&url.pathname==='/api/admin/review'){if(!await allowed(db,user.id,'approvals','modify'))return fail('Forbidden',403);const d=await body(req),status=clean(d?.status),id=clean(d?.user_id);if(!['approved','rejected'].includes(status))return fail('Invalid decision');if(id===user.id)return fail('Cannot review your own account');const changed=await db.prepare("UPDATE users SET status=?,approved_by=?,approved_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind(status,user.id,id).run();if(!changed.meta.changes)return fail('Request already handled',409);await db.prepare("UPDATE approval_requests SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,review_note=? WHERE user_id=? AND status='pending'").bind(status,user.id,clean(d?.note),id).run();if(status==='approved')await db.prepare("INSERT OR IGNORE INTO user_app_roles(user_id,role_id) VALUES(?,'member')").bind(id).run();await audit(db,user.id,'membership.'+status,id);return response({ok:true})}
if(req.method==='GET'&&url.pathname==='/api/admin/users'){if(!await allowed(db,user.id,'users'))return fail('Forbidden',403);const pageRaw=Number.parseInt(url.searchParams.get('page')||'1',10),limitRaw=Number.parseInt(url.searchParams.get('limit')||'50',10),page=Number.isFinite(pageRaw)?Math.max(1,Math.min(10000,pageRaw)):1,limit=Number.isFinite(limitRaw)?Math.max(10,Math.min(100,limitRaw)):50,q=clean(url.searchParams.get('q'),100),like='%'+q+'%',where="(?='' OR full_name LIKE ? OR mobile LIKE ? OR email LIKE ?)",args=[q,like,like,like],total=Number((await db.prepare('SELECT count(*) total FROM users WHERE '+where).bind(...args).first())?.total||0),offset=(page-1)*limit;const rows=await db.prepare('SELECT id,full_name,mobile,email,status,created_at FROM users WHERE '+where+' ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?').bind(...args,limit,offset).all();return response({users:rows.results,page,page_size:limit,total,total_pages:Math.max(1,Math.ceil(total/limit))})}
if(req.method==='POST'&&url.pathname==='/api/admin/bulk-users/preview'){if(!await allowed(db,user.id,'bulk_users','create'))return fail('Forbidden',403);const d=await body(req),rows=d?.rows;if(!Array.isArray(rows)||!rows.length||rows.length>100)return fail('Supply 1–100 rows');const seen=new Set(),seenEmails=new Set(),results=[];for(const [i,row] of rows.entries()){const mobile=clean(row.mobile).replace(/^(\+91|91)/,''),email=clean(row.email).toLowerCase();const errors=[];if(!/^\d{10}$/.test(mobile))errors.push('Invalid mobile');if(!clean(row.full_name))errors.push('Missing full_name');if(seen.has(mobile))errors.push('Duplicate mobile in file');if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))errors.push('Invalid email');if(email&&seenEmails.has(email))errors.push('Duplicate email in file');seen.add(mobile);if(email)seenEmails.add(email);const existing=await db.prepare('SELECT id,status FROM users WHERE mobile=? OR (?<>\'\' AND email=?)').bind(mobile,email,email).first();results.push({row:i+1,mobile,action:existing?'existing: review/update':'create',errors})}return response({preview:results,valid:results.every(r=>r.errors.length===0&&r.action==='create'),note:'Preview only. Confirm import to create accounts. Maximum 100 per batch.'})}
return fail('Not found',404)
}catch(e){const requestId=crypto.randomUUID();console.error('UdyogMitra API error',{requestId,path:url.pathname,name:e?.name||'Error',message:String(e?.message||e).slice(0,500)});return response({error:'Server error',message:'Something went wrong. Please try again. Reference: '+requestId,request_id:requestId},500)}
}};