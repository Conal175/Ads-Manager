import {test} from 'node:test';import assert from 'node:assert/strict';
import {uploadReviewedDriveVideo,type VideoSnapshot} from '../src/lib/page-video-upload';
const video:VideoSnapshot={id:'abc_123',name:'a.mp4',size:6,version:'7',mimeType:'video/mp4'};
const plan={pageId:'123',message:'Hello',timing:{kind:'scheduled' as const,at:'2026-11-21T01:00:00Z'},video};
const now=()=>Date.parse('2026-11-21T00:00:00Z');
function reader(){return {metadata:async()=>({...video}),readRange:async(a:number,b:number)=>new Uint8Array([0,1,2,3,4,5].slice(a,b))};}
test('uploads reviewed file in exact ranges and finishes once with scheduled time',async()=>{
 const phases:string[]=[];const fetcher:typeof fetch=async(input,init)=>{assert.equal(input,'https://graph-video.facebook.com/v24.0/123/videos');assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer secret');const form=init?.body as FormData;const phase=String(form.get('upload_phase'));phases.push(phase);if(phase==='start')return Response.json({video_id:'42',upload_session_id:'17',start_offset:'0',end_offset:'3'});if(phase==='transfer'){const start=Number(form.get('start_offset'));assert.deepEqual([...new Uint8Array(await (form.get('video_file_chunk') as Blob).arrayBuffer())],start===0?[0,1,2]:[3,4,5]);return Response.json({start_offset:String(start+3),end_offset:'6'});}assert.equal(form.get('published'),'false');assert.equal(form.get('description'),'Hello');return Response.json({success:true});};
 assert.deepEqual(await uploadReviewedDriveVideo(plan,'secret','v24.0',reader(),fetcher,now),{status:'accepted',videoId:'42'});assert.deepEqual(phases,['start','transfer','transfer','finish']);
});
test('never finishes if source changes or Meta offsets are invalid',async()=>{
 let reads=0,finishes=0;const r=reader();r.metadata=async()=>({...video,version:++reads>2?'8':'7'});const f:typeof fetch=async(_input,init)=>{const phase=(init?.body as FormData).get('upload_phase');if(phase==='finish')finishes++;return Response.json({video_id:'42',upload_session_id:'17',start_offset:'0',end_offset:'3'});};const result=await uploadReviewedDriveVideo(plan,'secret','v24.0',r,f,now);assert.equal(result.status,'rejected');assert.equal(finishes,0);
 const invalid:typeof fetch=async()=>Response.json({video_id:'42',upload_session_id:'17',start_offset:'0',end_offset:'999999'});assert.deepEqual(await uploadReviewedDriveVideo(plan,'secret','v24.0',reader(),invalid,now),{status:'unknown',phase:'start'});
});
test('a lost finish response is unknown and is not retried',async()=>{
 let finish=0;const fake:typeof fetch=async(_input,init)=>{const phase=(init?.body as FormData).get('upload_phase');if(phase==='start')return Response.json({video_id:'42',upload_session_id:'17',start_offset:'0',end_offset:'6'});if(phase==='transfer')return Response.json({start_offset:'6',end_offset:'6'});finish++;throw Error('timeout');};
 assert.deepEqual(await uploadReviewedDriveVideo(plan,'secret','v24.0',reader(),fake,now),{status:'unknown',phase:'finish',videoId:'42'});assert.equal(finish,1);
});
test('does not contact Meta at 100 MB and treats start errors conservatively',async()=>{
 let calls=0;const f:typeof fetch=async()=>{calls++;return Response.json({error:{message:'failure'}},{status:400});};
 const tooLarge={...plan,video:{...video,size:100_000_000}};
 assert.equal((await uploadReviewedDriveVideo(tooLarge,'secret','v24.0',reader(),f,now)).status,'rejected');assert.equal(calls,0);
 assert.deepEqual(await uploadReviewedDriveVideo(plan,'secret','v24.0',reader(),f,now),{status:'unknown',phase:'start'});assert.equal(calls,1);
});
