import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publishTextPost,validateTextPost} from '../src/lib/page-post-publisher';
const now=Date.parse('2026-11-21T00:00:00Z');
const plan={pageId:'123',message:'Hello',timing:{kind:'now' as const}};
test('validates page, message and explicit zoned schedule within bounded window',()=>{
 assert.equal(validateTextPost(plan,now),null);
 assert(validateTextPost({...plan,pageId:'../me'},now));
 assert(validateTextPost({...plan,message:'   '},now));
 assert(validateTextPost({...plan,timing:{kind:'scheduled',at:'2026-11-21T00:11'}},now));
 assert(validateTextPost({...plan,timing:{kind:'scheduled',at:'2026-11-21T00:09:59Z'}},now));
 assert.equal(validateTextPost({...plan,timing:{kind:'scheduled',at:'2026-11-21T07:15:00+07:00'}},now),null);
 assert(validateTextPost({...plan,timing:{kind:'scheduled',at:'2027-01-01T00:00:00Z'}},now));
});
test('posts only to fixed Graph host with bearer token and encodes schedule',async()=>{
 let calls=0;const fake:typeof fetch=async(input,init)=>{calls++;assert.equal(String(input),'https://graph.facebook.com/v24.0/123/feed');assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer secret');assert.equal(init?.redirect,'error');const params=init?.body as URLSearchParams;assert.equal(params.get('message'),'Hello');assert.equal(params.get('published'),'false');assert.equal(params.get('scheduled_publish_time'),String(now/1000+900));return Response.json({id:'123_456'});};
 const result=await publishTextPost({...plan,timing:{kind:'scheduled',at:'2026-11-21T00:15:00Z'}},'secret','v24.0',fake,now);assert.deepEqual(result,{status:'accepted',id:'123_456'});assert.equal(calls,1);
});
test('does not retry uncertain results or expose Meta error messages',async()=>{
 let calls=0;const timeout:typeof fetch=async()=>{calls++;throw new Error('secret');};assert.deepEqual(await publishTextPost(plan,'secret','v24.0',timeout,now),{status:'unknown'});assert.equal(calls,1);
 const reject:typeof fetch=async()=>Response.json({error:{code:200,error_subcode:3,message:'secret'}},{status:403});assert.deepEqual(await publishTextPost(plan,'secret','v24.0',reject,now),{status:'rejected',code:200,subcode:3});
 const error:typeof fetch=async()=>Response.json({error:{code:2}},{status:500});assert.deepEqual(await publishTextPost(plan,'secret','v24.0',error,now),{status:'unknown'});
});

test('classifies transient Meta errors as unknown without retry',async()=>{const fake:typeof fetch=async()=>Response.json({error:{code:2}},{status:400});assert.deepEqual(await publishTextPost(plan,'secret','v24.0',fake,now),{status:'unknown'});});
