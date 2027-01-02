import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sendAdVideo,videoState,underDriveRoot} from '../src/lib/drive-ad-video';
const file={id:'a',version:'2',mimeType:'video/mp4' as const,name:'test.mp4',size:3};
test('only allow descendants of the configured folder',async()=>{
 assert(await underDriveRoot('a','root',async id=>id==='a'?'folder':'root'));
 assert.equal(await underDriveRoot('a','root',async id=>id),false);
 assert.equal(await underDriveRoot('a','root',async()=>undefined),false);
});
test('send bytes to one account only, without sharing the Drive URL',async()=>{
 const result=await sendAdVideo('secret','v24.0','123',file,new Uint8Array(3),async(url,opts)=>{
  assert.equal(String(url),'https://graph-video.facebook.com/v24.0/act_123/advideos');
  const body=opts?.body as FormData;
  assert.equal((body.get('source') as Blob).size,3);
  assert(!body.has('file_url'));
  assert.equal(opts?.method,'POST');
  return Response.json({id:'99'});
 });
 assert.deepEqual(result,{state:'processing',id:'99'});
 await assert.rejects(sendAdVideo('secret','v24.0','123',file,new Uint8Array(1)));
});
test('uncertain write never retries',async()=>{
 let calls=0;
 assert.equal((await sendAdVideo('secret','v24.0','123',file,new Uint8Array(3),async()=>{calls++;throw Error()})).state,'unknown');
 assert.equal(calls,1);
});
test('wait for processing and cover',()=>{
 assert.equal(videoState({status:{video_status:'ready'}}).state,'processing');
 assert.equal(videoState({status:{video_status:'error'}}).state,'error');
 assert.equal(videoState({status:{video_status:'processing'},picture:'https://example.com/p'}).state,'processing');
 assert.equal(videoState({status:{video_status:'ready'},picture:'https://example.com/p'}).state,'ready');
});
