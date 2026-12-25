import {test} from 'node:test';import assert from 'node:assert/strict';import {sendPostMutation,validatePostMutation} from '../src/lib/page-post-mutations';
test('only accepts post ids scoped to the chosen Page and valid content',()=>{
 assert.ok(validatePostMutation({kind:'edit',pageId:'123',postId:'124_987',message:'hello'}));assert.ok(validatePostMutation({kind:'edit',pageId:'123',postId:'123_987',message:' '}));assert.equal(validatePostMutation({kind:'delete',pageId:'123',postId:'123_987'}),null);
});
test('edits or deletes exactly once on fixed Graph host',async()=>{
 let count=0;const fake:typeof fetch=async(url,init)=>{count++;assert.equal(url,'https://graph.facebook.com/v24.0/123_456');assert.equal(init?.method,count===1?'POST':'DELETE');if(count===1)assert.equal((init?.body as URLSearchParams).get('message'),'New');return Response.json({success:true});};
 assert.deepEqual(await sendPostMutation({kind:'edit',pageId:'123',postId:'123_456',message:'New'},'token','v24.0',fake),{status:'accepted'});assert.deepEqual(await sendPostMutation({kind:'delete',pageId:'123',postId:'123_456'},'token','v24.0',fake),{status:'accepted'});assert.equal(count,2);
});
test('uncertain responses are not retried or reported as successful',async()=>{let count=0;const fake:typeof fetch=async()=>{count++;throw Error('offline');};assert.deepEqual(await sendPostMutation({kind:'delete',pageId:'123',postId:'123_456'},'token','v24.0',fake),{status:'unknown'});assert.equal(count,1);});
