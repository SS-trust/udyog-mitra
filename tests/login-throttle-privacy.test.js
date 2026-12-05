import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('login throttling hashes identifiers and scopes lockout by IP',()=>{
 const worker=read('src/worker.js');
 const migration=read('db/migrations/0013_login_throttle_privacy.sql');
 assert.match(worker,/identifierHash=await sha256\(identifier\.toLowerCase\(\)\),ipHash=await sha256\(ip\)/);
 assert.match(worker,/login_throttle_v2 WHERE identifier_hash=\? AND ip_hash=\?/);
 assert.match(migration,/PRIMARY KEY\(identifier_hash,ip_hash\)/);
 assert.doesNotMatch(worker,/login_throttle WHERE identifier=/);
});
