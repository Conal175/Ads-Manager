import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {createPostReview,claimPostReview,finishPostRequest} from '../src/lib/page-post-requests';

test('review is scoped, expires, and may only be claimed once',async()=>{
 const pg=new PGlite();await pg.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated;');
 await pg.exec(readFileSync('supabase/migrations/20261122140000_fanpage_publish_requests.sql','utf8'));await pg.exec(readFileSync('supabase/migrations/20261122150000_fanpage_drive_video_review.sql','utf8'));await pg.exec(readFileSync('supabase/migrations/20261122180000_fanpage_feed_options.sql','utf8'));
 const owner='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',id='cccccccc-cccc-4ccc-8ccc-cccccccccccc',expired='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
 await pg.query('insert into auth.users(id) values($1),($2)',[owner,other]);
 const db={query:async(sql:string,params:unknown[])=>{const r=await pg.query(sql,params);return {rows:r.rows as Record<string,unknown>[]};}};
 const media={name:'test.png',mimeType:'image/png' as const,bytes:new Uint8Array([137,80,78,71,13,10,26,10])};
 await createPostReview(db,owner,id,'123','Hello',null,media);
 assert.equal(await claimPostReview(db,other,id),null);
 const [one,two]=await Promise.all([claimPostReview(db,owner,id),claimPostReview(db,owner,id)]);assert.equal([one,two].filter(Boolean).length,1);assert.equal(([one,two].find(Boolean)?.media_bytes as Uint8Array).length,8);
 assert.equal((await finishPostRequest(db,owner,id,{status:'unknown'}))?.status,'unknown');const cleared=await pg.query('select media_bytes from public.fanpage_publish_requests where id=$1',[id]);assert.equal((cleared.rows[0] as any).media_bytes,null);assert.equal(await claimPostReview(db,owner,id),null);
 await createPostReview(db,owner,expired,'123','Other',null);await pg.query("update public.fanpage_publish_requests set expires_at=now()-interval '1 second' where id=$1",[expired]);assert.equal(await claimPostReview(db,owner,expired),null);
 await pg.close();
});

test('confirmed media sends exactly the reviewed bytes and records only accepted response',async()=>{
 const {publishSingleMedia}=await import('../src/lib/page-post-media');
 const pg=new PGlite();await pg.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated;');await pg.exec(readFileSync('supabase/migrations/20261122140000_fanpage_publish_requests.sql','utf8'));await pg.exec(readFileSync('supabase/migrations/20261122150000_fanpage_drive_video_review.sql','utf8'));await pg.exec(readFileSync('supabase/migrations/20261122180000_fanpage_feed_options.sql','utf8'));
 const owner='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';await pg.query('insert into auth.users(id) values($1)',[owner]);
 const db={query:async(sql:string,params:unknown[])=>{const result=await pg.query(sql,params);return {rows:result.rows as Record<string,unknown>[]};}};
 await createPostReview(db,owner,id,'123','Reviewed text',null,{name:'photo.png',mimeType:'image/png',bytes:new Uint8Array([137,80,78,71,13,10,26,10])});
 const claimed=await claimPostReview(db,owner,id);assert(claimed);
 let requests=0;const fake:typeof fetch=async(input,init)=>{requests++;assert.equal(input,'https://graph.facebook.com/v24.0/123/photos');const form=init?.body as FormData;assert.equal(form.get('caption'),'Reviewed text');assert.deepEqual([...new Uint8Array(await (form.get('source') as Blob).arrayBuffer())],[137,80,78,71,13,10,26,10]);return Response.json({id:'12345',post_id:'123_456'});};
 const outcome=await publishSingleMedia({pageId:String(claimed.page_id),message:String(claimed.message),timing:{kind:'now'},media:{name:String(claimed.media_name),mimeType:'image/png',bytes:new Uint8Array(claimed.media_bytes as Uint8Array)}},'page-token','v24.0',fake);
 assert.deepEqual(outcome,{status:'accepted',id:'123_456'});await finishPostRequest(db,owner,id,outcome);assert.equal(await claimPostReview(db,owner,id),null);assert.equal(requests,1);await pg.close();
});

test('feed options are stored with the reviewed request and only sent from the claimed snapshot',async()=>{
 const {publishTextPost}=await import('../src/lib/page-post-publisher');const pg=new PGlite();await pg.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated;');for(const path of ['20261122140000_fanpage_publish_requests.sql','20261122150000_fanpage_drive_video_review.sql','20261122180000_fanpage_feed_options.sql'])await pg.exec(readFileSync(`supabase/migrations/${path}`,'utf8'));
 const actor='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',id='ffffffff-ffff-4fff-8fff-ffffffffffff';await pg.query('insert into auth.users(id) values($1),($2)',[actor,other]);const db={query:async(sql:string,params:unknown[])=>{const r=await pg.query(sql,params);return {rows:r.rows as Record<string,unknown>[]};}};
 const options={link:'https://example.com/',cta:'SIGN_UP' as const,placeId:'123',feeling:{actionId:'456',objectId:'789'}};const review=await createPostReview(db,actor,id,'123','Reviewed',null,undefined,options);assert.deepEqual(review.feed_options,options);assert.equal(await claimPostReview(db,other,id),null);const claimed=await claimPostReview(db,actor,id);assert(claimed);assert.deepEqual(claimed.feed_options,options);let calls=0;const fake:typeof fetch=async(_url,init)=>{calls++;const body=init!.body as URLSearchParams;assert.equal(body.get('place'),'123');assert.equal(body.get('og_object_id'),'789');assert.equal(body.get('call_to_action'),'{"type":"SIGN_UP","value":{"link":"https://example.com/"}}');return Response.json({id:'123_456'});};
 const result=await publishTextPost({pageId:String(claimed.page_id),message:String(claimed.message),timing:{kind:'now'},options:claimed.feed_options as typeof options},'token','v24.0',fake);assert.equal(result.status,'accepted');await finishPostRequest(db,actor,id,result);assert.equal(await claimPostReview(db,actor,id),null);assert.equal(calls,1);await pg.close();
});
