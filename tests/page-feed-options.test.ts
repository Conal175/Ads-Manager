import {test} from 'node:test';import assert from 'node:assert/strict';import {validatePageFeedOptions} from '../src/lib/page-feed-options';import {publishTextPost} from '../src/lib/page-post-publisher';
test('validates location, feeling IDs and CTA link without converting address to a location',()=>{
 assert.ok(validatePageFeedOptions({placeId:'123 Main St'}));assert.ok(validatePageFeedOptions({feeling:{actionId:'123',objectId:''}}));assert.ok(validatePageFeedOptions({cta:'SIGN_UP'}));assert.ok(validatePageFeedOptions({link:'https://user:pass@example.com'}));assert.ok(validatePageFeedOptions({link:'javascript:alert(1)'}));assert.equal(validatePageFeedOptions({link:'https://example.com/',cta:'SIGN_UP',placeId:'123',feeling:{actionId:'456',objectId:'789'}}),null);
});
test('feed request contains exact reviewed link, CTA, location and feeling',async()=>{
 let called=0;const fake:typeof fetch=async(_url,init)=>{called++;const body=init?.body as URLSearchParams;assert.equal(body.get('link'),'https://example.com/path');assert.equal(body.get('call_to_action'),'{"type":"SIGN_UP","value":{"link":"https://example.com/path"}}');assert.equal(body.get('place'),'123');assert.equal(body.get('og_action_type_id'),'456');assert.equal(body.get('og_object_id'),'789');return Response.json({id:'123_456'});};
 assert.deepEqual(await publishTextPost({pageId:'123',message:'Hello',timing:{kind:'now'},options:{link:'https://example.com/path',cta:'SIGN_UP',placeId:'123',feeling:{actionId:'456',objectId:'789'}}},'token','v24.0',fake),{status:'accepted',id:'123_456'});assert.equal(called,1);
});
test('invalid options make no request and ambiguous failures are not retried',async()=>{
 let calls=0;const fake:typeof fetch=async()=>{calls++;throw Error('offline');};await assert.rejects(()=>publishTextPost({pageId:'123',message:'Hello',timing:{kind:'now'},options:{placeId:'fake'}},'token','v24.0',fake));assert.equal(calls,0);assert.deepEqual(await publishTextPost({pageId:'123',message:'Hello',timing:{kind:'now'},options:{placeId:'123'}},'token','v24.0',fake),{status:'unknown'});assert.equal(calls,1);
});
