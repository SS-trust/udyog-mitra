import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';

function request(path='/api/health',method='GET'){
 return new Request('https://staging.example.test'+path,{method});
}

test('health endpoint reports ready only when D1 responds',async()=>{
 let queried='';
 const env={DB:{prepare(sql){queried=sql;return{async first(){return{ok:1}}}}}};
 const result=await worker.fetch(request(),env);
 assert.equal(result.status,200);
 assert.deepEqual(await result.json(),{status:'ok'});
 assert.equal(queried,'SELECT 1 AS ok');
 assert.equal(result.headers.get('cache-control'),'no-store');
 assert.equal(result.headers.get('x-content-type-options'),'nosniff');
});

test('health endpoint fails closed when D1 is unavailable',async()=>{
 const env={DB:{prepare(){return{async first(){throw new Error('private database detail')}}}}};
 const result=await worker.fetch(request(),env);
 assert.equal(result.status,503);
 const body=await result.text();
 assert.deepEqual(JSON.parse(body),{status:'unavailable'});
 assert.doesNotMatch(body,/private database detail/);
});

test('health endpoint does not claim ready when database binding is missing',async()=>{
 const result=await worker.fetch(request(),{});
 assert.equal(result.status,503);
 assert.deepEqual(await result.json(),{status:'unavailable'});
});

test('health endpoint is read-only and does not require an authenticated session',async()=>{
 let called=0;
 const env={DB:{prepare(){called++;return{async first(){return{ok:1}}}}}};
 const result=await worker.fetch(request('/api/health','GET'),env);
 assert.equal(result.status,200);
 assert.equal(called,1);
});
