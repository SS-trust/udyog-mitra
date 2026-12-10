import test from 'node:test';
import assert from 'node:assert/strict';
import {publicAccountApi} from '../src/accounts.js';

function mockDb(admin={id:'admin-1'}) {
  const batches=[];
  const db={
    batches,
    prepare(sql){return {sql,bind(...args){return {sql,args,async first(){return admin},async run(){return {meta:{changes:1}}}}}}},
    async batch(statements){batches.push(statements);return []}
  };
  return db;
}
const key='owner-authorized-recovery-key-with-more-than-forty-characters';

test('admin recovery is disabled when the Worker secret is absent',async()=>{
  const db=mockDb();
  const req=new Request('https://staging.udyog-mitra.in/api/setup/recover-admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({recovery_key:key,mobile:'9876543210',password:'A-strong-new-password-2026'})});
  const res=await publicAccountApi(req,{DB:db},new URL(req.url));
  assert.equal(res.status,404);
  assert.equal(db.batches.length,0);
});

test('admin recovery rejects an incorrect recovery key before querying the account',async()=>{
  const db=mockDb();
  const req=new Request('https://staging.udyog-mitra.in/api/setup/recover-admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({recovery_key:'incorrect-key',mobile:'9876543210',password:'A-strong-new-password-2026'})});
  const res=await publicAccountApi(req,{DB:db,ADMIN_RECOVERY_KEY:key},new URL(req.url));
  assert.equal(res.status,401);
  assert.equal(db.batches.length,0);
});

test('admin recovery validates mobile and password length',async()=>{
  const db=mockDb();
  const req=new Request('https://staging.udyog-mitra.in/api/setup/recover-admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({recovery_key:key,mobile:'not-a-mobile',password:'short'})});
  const res=await publicAccountApi(req,{DB:db,ADMIN_RECOVERY_KEY:key},new URL(req.url));
  assert.equal(res.status,400);
  assert.equal(db.batches.length,0);
});

test('admin recovery resets only an existing active admin and revokes all sessions',async()=>{
  const db=mockDb({id:'admin-1'});
  const req=new Request('https://staging.udyog-mitra.in/api/setup/recover-admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({recovery_key:key,mobile:'9876543210',password:'A-strong-new-password-2026'})});
  const res=await publicAccountApi(req,{DB:db,ADMIN_RECOVERY_KEY:key},new URL(req.url));
  const result=await res.json();
  assert.equal(res.status,200);
  assert.equal(result.ok,true);
  assert.equal(db.batches.length,1);
  assert.equal(db.batches[0].length,3);
  assert.match(db.batches[0][0].sql,/UPDATE users SET password_hash/);
  assert.match(db.batches[0][1].sql,/DELETE FROM web_user_sessions/);
  assert.match(db.batches[0][2].sql,/admin_audit_log/);
});
