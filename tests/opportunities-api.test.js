import test from 'node:test';
import assert from 'node:assert/strict';
import {opportunitiesApi} from '../src/opportunities.js';

function fakeDb({candidate,job,opportunity,blocked=null}={}){
 const calls=[];
 return {calls,prepare(sql){return{sql,bind(...args){
  assert.equal((sql.match(/\?/g)||[]).length,args.length,'SQL bind count mismatch: '+sql);
  return {async first(){
   if(sql.includes('role_permissions'))return {allowed:1};
   if(sql.includes('SELECT c.id,c.created_by FROM candidates')||sql.includes('SELECT id,created_by,mobile,email,visibility,job_status'))return candidate||null;
   if(sql.includes('SELECT 1 FROM opportunity_blocks'))return blocked;
   if(sql.includes('SELECT id,sender_id,candidate_id,recipient_user_id,status FROM opportunity_contacts')||sql.includes('SELECT id,job_id,candidate_id,sender_id,recipient_user_id,source,status FROM opportunity_contacts')||sql.includes('SELECT id,candidate_id,sender_id,source,status FROM opportunity_contacts'))return opportunity||null;
   if(sql.includes('SELECT id FROM candidates c'))return candidate?{id:candidate.id}:null;
   if(sql.includes('SELECT id,poster_id,company,title,category,location,contact_email,application_url FROM jobs'))return job||null;
   if(sql.includes('SELECT status FROM users'))return {status:'approved'};
   return null;
  },async run(){calls.push({sql,args});return {meta:{changes:1}}},async all(){return {results:[]}}};
 }}}};
}
const request=(path,body,method='POST')=>new Request('https://example.test'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const read=async response=>({status:response.status,body:await response.json()});

test('recruiter invitation creates durable opportunity, event and candidate notification',async()=>{
 const db=fakeDb({candidate:{id:'candidate-1',created_by:'candidate-owner'}});
 const response=await opportunitiesApi(request('/api/opportunities/invite',{candidate_id:'candidate-1',company:'Example Ltd',role_title:'Accounts Executive',message:'We have a suitable opening for you.',contact_email:'hr@example.com',application_url:'https://example.com/apply'}),db,{id:'recruiter-1'},new URL('https://example.test/api/opportunities/invite'));
 const result=await read(response);
 assert.equal(result.status,201);
 assert.ok(db.calls.some(x=>x.sql.includes('INSERT INTO opportunity_contacts')));
 assert.ok(db.calls.some(x=>x.sql.includes('INSERT INTO opportunity_events')));
 assert.ok(db.calls.some(x=>x.sql.includes('INSERT INTO in_app_notifications')));
});

test('recruiter invitation rejects candidates without active discovery consent',async()=>{
 const db=fakeDb({candidate:null});
 const response=await opportunitiesApi(request('/api/opportunities/invite',{candidate_id:'candidate-1',company:'Example Ltd',role_title:'Role',message:'A detailed invitation message',contact_email:'hr@example.com'}),db,{id:'recruiter-1'},new URL('https://example.test/api/opportunities/invite'));
 const result=await read(response);
 assert.equal(result.status,404);
 assert.equal(db.calls.length,0);
});

test('candidate interest creates a durable record and notifies the job poster',async()=>{
 const db=fakeDb({candidate:{id:'candidate-1',created_by:'candidate-owner',job_status:'seeking',consent_confirmed:1,consent_withdrawn_at:null},job:{id:'job-1',poster_id:'poster-1',company:'Example Ltd',title:'Technician',category:'manufacturing',location:'Bengaluru',contact_email:'',application_url:null}});
 const response=await opportunitiesApi(request('/api/opportunities',{candidate_id:'candidate-1',job_id:'job-1',message:'Interested in this opening.'}),db,{id:'candidate-owner'},new URL('https://example.test/api/opportunities'));
 const result=await read(response);
 assert.equal(result.status,201);
 assert.ok(db.calls.some(x=>x.sql.includes('INSERT INTO opportunity_contacts')));
 assert.ok(db.calls.some(x=>x.sql.includes('candidate_interest')));
 assert.ok(db.calls.some(x=>x.sql.includes('INSERT INTO in_app_notifications')));
});

test('candidate response requires the candidate representative and records status history',async()=>{
 const db=fakeDb({candidate:{id:'candidate-1'},opportunity:{id:'opp-1',sender_id:'recruiter-1',candidate_id:'candidate-1',recipient_user_id:'candidate-owner',status:'sent'}});
 const response=await opportunitiesApi(request('/api/opportunities/opp-1/respond',{status:'interested'}),db,{id:'candidate-owner'},new URL('https://example.test/api/opportunities/opp-1/respond'));
 const result=await read(response);
 assert.equal(result.status,200);
 assert.ok(db.calls.some(x=>x.sql.includes("UPDATE opportunity_contacts SET status=?")));
 assert.ok(db.calls.some(x=>x.sql.includes('INSERT INTO opportunity_events')));
 assert.ok(db.calls.some(x=>x.sql.includes('INSERT INTO in_app_notifications')));
});

test('candidate can explicitly share contact details when expressing job interest',async()=>{
 const db=fakeDb({candidate:{id:'candidate-1',created_by:'candidate-owner',job_status:'seeking',consent_confirmed:1,consent_withdrawn_at:null,email:'candidate@example.com',mobile:'9876543210'},job:{id:'job-1',poster_id:'poster-1',company:'Example Ltd',title:'Technician',category:'manufacturing',location:'Bengaluru',contact_email:'',application_url:null}});
 const response=await opportunitiesApi(request('/api/opportunities',{candidate_id:'candidate-1',job_id:'job-1',share_contact:true}),db,{id:'candidate-owner'},new URL('https://example.test/api/opportunities'));
 const result=await read(response);
 assert.equal(result.status,201);
 const insert=db.calls.find(x=>x.sql.includes('INSERT INTO opportunity_contacts'));
 assert.equal(insert.args.at(-2),'candidate@example.com');
 assert.equal(insert.args.at(-1),'9876543210');
});

test('candidate representative can report a hire from a recruiter invitation',async()=>{
 const db=fakeDb({opportunity:{id:'opp-1',job_id:null,candidate_id:'candidate-1',sender_id:'recruiter-1',recipient_user_id:'candidate-owner',source:'recruiter_invited',status:'offered'}});
 const req=new Request('https://example.test/api/opportunities/opp-1/status',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:'hired',outcome_source:'candidate_reported',note:'Candidate confirmed the offer was accepted.'})});
 const response=await opportunitiesApi(req,db,{id:'candidate-owner'},new URL(req.url));
 const result=await read(response);
 assert.equal(result.status,200);
 assert.ok(db.calls.some(x=>x.sql.includes('INSERT INTO opportunity_events')));
});

test('poster cannot use candidate recruiter-block control on a candidate-interest record',async()=>{
 const db=fakeDb({opportunity:{id:'opp-1',candidate_id:'candidate-1',sender_id:'candidate-owner',recipient_user_id:'poster-1',source:'candidate_interest',status:'interested'}});
 const response=await opportunitiesApi(request('/api/opportunities/opp-1/block',{}),db,{id:'poster-1'},new URL('https://example.test/api/opportunities/opp-1/block'));
 const result=await read(response);
 assert.equal(result.status,403);
 assert.equal(db.calls.length,0);
});

test('impact report executes every opportunity and legacy application query with matching bindings',async()=>{
 const calls=[];
 const db={calls,prepare(sql){const stmt={async first(){calls.push(sql);return{}},async all(){calls.push(sql);return{results:[]}},async run(){calls.push(sql);return{meta:{changes:1}}}};return{...stmt,bind(...args){assert.equal((sql.split('?').length-1),args.length,'SQL bind count mismatch: '+sql);return stmt}}}}
 const url=new URL('https://example.test/api/impact/report?from=2026-01-01&to=2026-12-31');
 const response=await opportunitiesApi(new Request(url),db,{id:'admin-1'},url);
 const result=await read(response);
 assert.equal(result.status,200);
 assert.ok(result.body.legacy);
 assert.ok(result.body.funnel);
 assert.ok(calls.some(sql=>sql.includes('FROM applications a JOIN jobs j')));
 assert.ok(calls.some(sql=>sql.includes('opportunity_events')));
 const filteredUrl=new URL('https://example.test/api/impact/report?from=2026-01-01&to=2026-12-31&source=legacy_application&status=submitted&industry=manufacturing&location=Bengaluru&job_id=job-1');
 const filtered=await opportunitiesApi(new Request(filteredUrl),db,{id:'admin-1'},filteredUrl);
 assert.equal(filtered.status,200);
 const csvUrl=new URL('https://example.test/api/impact/report?from=2026-01-01&to=2026-12-31&format=csv');
 const csv=await opportunitiesApi(new Request(csvUrl),db,{id:'admin-1'},csvUrl);
 assert.equal(csv.headers.get('Content-Type'),'text/csv; charset=utf-8');
 assert.match(await csv.text(),/Legacy status/);
});

test('inbox view marks only the displayed unviewed opportunity messages',async()=>{
 const calls=[];
 const db={prepare(sql){const stmt={async first(){return {allowed:1}},async all(){if(sql.includes('o.recipient_user_id'))return{results:[{id:'inbox-1',viewed_at:null},{id:'inbox-2',viewed_at:'2026-12-01'}]};return{results:[]}},async run(){calls.push(sql);return{meta:{changes:1}}}};return{...stmt,bind(...args){assert.equal(sql.split('?').length-1,args.length,'SQL bind count mismatch: '+sql);return stmt}}}};
 const url=new URL('https://example.test/api/opportunities');
 const response=await opportunitiesApi(new Request(url),db,{id:'candidate-owner'},url);
 const result=await read(response);
 assert.equal(result.status,200);
 assert.equal(result.body.inbox.length,2);
 assert.equal(calls.filter(sql=>sql.includes('UPDATE opportunity_contacts SET viewed_at')).length,1);
});
