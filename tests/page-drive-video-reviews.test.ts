import {test} from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFile} from 'node:fs/promises';
import {createDriveVideoReview,validateReviewedDriveVideo} from '../src/lib/page-drive-video-reviews';
const selection={rootId:'root',productId:'product',folderId:'folder',video:{id:'video_1',name:'Video.mp4',mimeType:'video/mp4' as const,size:99_999_999,version:'42'}};
test('validates reviewed video version, authorized ids and strict size limit',()=>{
 assert(validateReviewedDriveVideo(selection));assert(!validateReviewedDriveVideo({...selection,rootId:'../other'}));assert(!validateReviewedDriveVideo({...selection,video:{...selection.video,version:''}}));assert(!validateReviewedDriveVideo({...selection,video:{...selection.video,size:100_000_000}}));
});
test('stores only validated metadata in a durable review and leaves bytes empty',async()=>{
 const db=new PGlite();try{
 await db.exec(`create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated; insert into auth.users values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');`);
 await db.exec(await readFile('supabase/migrations/20261122140000_fanpage_publish_requests.sql','utf8'));
 await db.exec(await readFile('supabase/migrations/20261122150000_fanpage_drive_video_review.sql','utf8'));
 const id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';const actor='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const row=await createDriveVideoReview(db,actor,id,'123','Test',null,selection);assert.equal(row.status,'review');
 const saved=await db.query<{drive_video:unknown;media_bytes:unknown}>('select drive_video,media_bytes from public.fanpage_publish_requests where id=$1',[id]);assert.deepEqual(saved.rows[0].drive_video,selection);assert.equal(saved.rows[0].media_bytes,null);
 await assert.rejects(db.query('update public.fanpage_publish_requests set media_bytes=$1 where id=$2',[new Uint8Array([1]),id]));
 await assert.rejects(db.query('update public.fanpage_publish_requests set media_type=null where id=$1',[id]));
 }finally{await db.close();}
});

test('review may be claimed only once and retains the exact reviewed version',async()=>{
 const {claimPostReview,finishPostRequest}=await import('../src/lib/page-post-requests');
 const db=new PGlite();try{
  await db.exec(`create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated; insert into auth.users values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');`);
  await db.exec(await readFile('supabase/migrations/20261122140000_fanpage_publish_requests.sql','utf8'));await db.exec(await readFile('supabase/migrations/20261122150000_fanpage_drive_video_review.sql','utf8'));
  await db.exec(await readFile('supabase/migrations/20261122180000_fanpage_feed_options.sql','utf8'));
  const actor='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  await createDriveVideoReview(db,actor,id,'123','Test',null,selection);
  assert.equal(await claimPostReview(db,'dddddddd-dddd-4ddd-8ddd-dddddddddddd',id),null);
  const first=await claimPostReview(db,actor,id);assert.deepEqual(first?.drive_video,selection);assert.equal(await claimPostReview(db,actor,id),null);
  await finishPostRequest(db,actor,id,{status:'unknown'});assert.equal(await claimPostReview(db,actor,id),null);
 }finally{await db.close();}
});
