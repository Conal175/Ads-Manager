import {test} from 'node:test';import assert from 'node:assert/strict';import {publishPhotoSet,validatePhotoSet} from '../src/lib/page-multi-photo';
const png=(name:string)=>({name,mimeType:'image/png' as const,bytes:new Uint8Array([137,80,78,71,13,10,26,10])});
const photos=[png('one.png'),png('two.png')],now=Date.parse('2026-01-01T00:00:00Z');
test('uploads unpublished photos in order and submits one reviewed feed post',async()=>{
 let count=0;const fake:typeof fetch=async(url,options)=>{count++;assert.equal(options?.method,'POST');if(count<3){assert.equal(url,'https://graph.facebook.com/v24.0/123/photos');const form=options?.body as FormData;assert.equal(form.get('published'),'false');assert.equal(form.get('temporary'),'true');assert.equal((form.get('source') as File).name,photos[count-1].name);return Response.json({id:String(100+count)});}assert.equal(url,'https://graph.facebook.com/v24.0/123/feed');const form=options?.body as URLSearchParams;assert.equal(form.get('attached_media[0]'),'{"media_fbid":"101"}');assert.equal(form.get('attached_media[1]'),'{"media_fbid":"102"}');assert.equal(form.get('unpublished_content_type'),'SCHEDULED');assert.equal(form.get('message'),'hello');return Response.json({id:'123_456'});};
 assert.deepEqual(await publishPhotoSet({pageId:'123',message:'hello',timing:{kind:'scheduled',at:'2026-01-01T01:00:00Z'}},photos,'token','v24.0',fake,now),{status:'accepted',id:'123_456'});assert.equal(count,3);
});
test('stops on uncertain upload and never creates feed post or retries',async()=>{
 let count=0;const fake:typeof fetch=async()=>{count++;if(count===1)return Response.json({id:'101'});throw Error('timeout');};
 assert.deepEqual(await publishPhotoSet({pageId:'123',message:'hello',timing:{kind:'now'}},photos,'token','v24.0',fake,now),{status:'unknown'});assert.equal(count,2);
});
test('rejects invalid media and schedule before making requests',async()=>{
 assert.ok(validatePhotoSet([png('one')]));assert.ok(validatePhotoSet([{...png('one'),mimeType:'video/mp4'},png('two')]));
 let count=0;const fake:typeof fetch=async()=>{count++;throw Error('not called');};
 await assert.rejects(publishPhotoSet({pageId:'123',message:'hello',timing:{kind:'scheduled',at:'2026-01-01T00:01:00Z'}},photos,'token','v24.0',fake,now));assert.equal(count,0);
});
