import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolvePageToken} from '../src/lib/page-publish-token';
test('resolves page token with bearer auth and verifies page identity',async()=>{
 const fake:typeof fetch=async(input,init)=>{assert.equal(new URL(String(input)).hostname,'graph.facebook.com');assert(!String(input).includes('secret'));assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer user-secret');return Response.json({id:'123',name:'Test',access_token:'page-secret'});};
 assert.deepEqual(await resolvePageToken('123','user-secret','v24.0',undefined,fake),{token:'page-secret',name:'Test'});
 await assert.rejects(resolvePageToken('456','user-secret','v24.0',undefined,fake));
 await assert.rejects(resolvePageToken('456','secret','v24.0','123',fake));
});
test('dedicated Page token is only accepted for matching me result',async()=>{
 const fake:typeof fetch=async(input)=>{assert(new URL(String(input)).pathname.endsWith('/me'));return Response.json({id:'123',name:'Page'});};
 assert.deepEqual(await resolvePageToken('123','page-secret','v24.0','123',fake),{token:'page-secret',name:'Page'});
});
