import {test} from 'node:test';import assert from 'node:assert/strict';
import {createDriveVideoReader} from '../src/lib/drive-video-reader';
import {uploadReviewedDriveVideo} from '../src/lib/page-video-upload';

test('simulates a video just under 100 MB sent in ten exact Meta chunks',async()=>{
 const size=99_999_999,chunkSize=10_000_000;let reads=0,metadata=0,transfers=0,finish=0;
 const reader=createDriveVideoReader('file_123',async options=>{
  assert(options.url.startsWith('https://www.googleapis.com/drive/v3/files/file_123?'));
  if(options.responseType!=='arraybuffer'){metadata++;return {status:200,data:{id:'file_123',name:'clip.mp4',mimeType:'video/mp4',size:String(size),version:'22',trashed:false}};}
  const match=/^bytes=(\d+)-(\d+)$/.exec(options.headers?.Range||'');assert(match);const start=Number(match[1]),end=Number(match[2]);assert.equal(start,reads*chunkSize);const length=Math.min(chunkSize,size-start);assert.equal(end-start+1,length);assert.equal(options.maxContentLength,length);reads++;
  const chunk=new Uint8Array(length);chunk.fill(reads);return {status:206,headers:{'content-range':`bytes ${start}-${end}/${size}`},data:chunk.buffer};
 });
 const meta:typeof fetch=async(input,init)=>{
  assert.equal(input,'https://graph-video.facebook.com/v24.0/123/videos');const form=init?.body as FormData,phase=form.get('upload_phase');
  if(phase==='start'){assert.equal(form.get('file_size'),String(size));return Response.json({video_id:'90',upload_session_id:'80',start_offset:'0',end_offset:String(chunkSize)});}
  if(phase==='transfer'){const start=Number(form.get('start_offset'));assert.equal(start,transfers*chunkSize);const blob=form.get('video_file_chunk') as Blob;assert.equal(blob.size,Math.min(chunkSize,size-start));const sample=new Uint8Array(await blob.slice(0,1).arrayBuffer());assert.equal(sample[0],transfers+1);transfers++;const next=Math.min(size,start+chunkSize);return Response.json({start_offset:String(next),end_offset:String(Math.min(size,next+chunkSize))});}
  assert.equal(phase,'finish');finish++;return Response.json({success:true});
 };
 const snapshot=await reader.metadata();const result=await uploadReviewedDriveVideo({pageId:'123',message:'Test',timing:{kind:'now'},video:snapshot},'test-token','v24.0',reader,meta);
 assert.deepEqual(result,{status:'accepted',videoId:'90'});assert.equal(reads,10);assert.equal(transfers,10);assert.equal(finish,1);assert(metadata>=22);
});

test('changed range total is rejected and video is never finished',async()=>{
 let finish=0;const reader=createDriveVideoReader('file_123',async options=>options.responseType==='arraybuffer'?{status:206,data:new Uint8Array([0,1,2]).buffer,headers:{'content-range':'bytes 0-2/999'}}:{status:200,data:{id:'file_123',name:'clip.mp4',mimeType:'video/mp4',size:'3',version:'1',trashed:false}});
 const snapshot=await reader.metadata();const meta:typeof fetch=async(_url,init)=>{const phase=(init?.body as FormData).get('upload_phase');if(phase==='finish')finish++;return Response.json({video_id:'90',upload_session_id:'80',start_offset:'0',end_offset:'3'});};
 const result=await uploadReviewedDriveVideo({pageId:'123',message:'Test',timing:{kind:'now'},video:snapshot},'token','v24.0',reader,meta);assert.equal(result.status,'rejected');assert.equal(finish,0);
});
