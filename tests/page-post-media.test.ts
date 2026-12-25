import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publishSingleMedia,validatePostMedia} from '../src/lib/page-post-media';
const image={name:'test.png',mimeType:'image/png' as const,bytes:new Uint8Array([137,80,78,71,13,10,26,10])};
test('rejects nonmatching formats and oversized media',()=>{
 assert.equal(validatePostMedia(image),null);
 assert(validatePostMedia({...image,bytes:new Uint8Array([0,1,2])}));
 assert(validatePostMedia({...image,bytes:new Uint8Array(3_000_001)}));
 assert(validatePostMedia({...image,name:'a\r\nb'}));
});
test('uses fixed host and never retries an uncertain image upload',async()=>{
 let calls=0;const fake:typeof fetch=async(input,init)=>{calls++;assert.equal(input,'https://graph.facebook.com/v24.0/123/photos');assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer secret');const body=init?.body as FormData;assert.equal(body.get('caption'),'Hello');assert.equal(body.get('published'),'false');throw Error('timeout');};
 const result=await publishSingleMedia({pageId:'123',message:'Hello',timing:{kind:'scheduled',at:'2026-11-21T01:00:00Z'},media:image},'secret','v24.0',fake,Date.parse('2026-11-21T00:00:00Z'));
 assert.equal(result.status,'unknown');assert.equal(calls,1);
});
test('uses video endpoint for mp4 and preserves explicit Meta errors safely',async()=>{
 const fake:typeof fetch=async(input,init)=>{assert.equal(input,'https://graph-video.facebook.com/v24.0/123/videos');assert.equal((init?.body as FormData).get('description'),'Hello');return Response.json({error:{code:200,message:'secret'}},{status:403});};
 const result=await publishSingleMedia({pageId:'123',message:'Hello',timing:{kind:'now'},media:{name:'a.mp4',mimeType:'video/mp4',bytes:new Uint8Array([0,0,0,20,102,116,121,112,105,115,111,109])}},'secret','v24.0',fake);
 assert.deepEqual(result,{status:'rejected',code:200});
});

test('rejects invalid scheduled times before attempting a media upload',async()=>{let calls=0;const fake:typeof fetch=async()=>{calls++;return Response.json({id:'1'});};await assert.rejects(publishSingleMedia({pageId:'123',message:'Hello',timing:{kind:'scheduled',at:'2026-11-21T00:01:00Z'},media:image},'secret','v24.0',fake,Date.parse('2026-11-21T00:00:00Z')));assert.equal(calls,0);});
