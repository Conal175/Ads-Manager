import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {PGlite} from '@electric-sql/pglite';import {createPhotoReview,claimPhotoReview,readPhotoPreview,finishPhotoReview} from '../src/lib/page-multi-photo-reviews';
test('review snapshots bytes in order and only owner can preview and claim once',async()=>{
 const pg=new PGlite();await pg.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated;');await pg.exec(readFileSync('supabase/migrations/20261122170000_fanpage_multi_photo.sql','utf8'));
 const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';await pg.query('insert into auth.users(id) values($1),($2)',[a,b]);
 const db={query:async(sql:string,params:unknown[])=>{const r=await pg.query(sql,params);return {rows:r.rows as Record<string,unknown>[]};}};
 const png=(name:string)=>({name,mimeType:'image/png' as const,bytes:new Uint8Array([137,80,78,71,13,10,26,10])});
 await pg.exec('begin');await createPhotoReview(db,a,id,{pageId:'123',message:'hello',timing:{kind:'now'}},[png('first.png'),png('second.png')]);await pg.exec('commit');
 assert.equal(await readPhotoPreview(db,b,id,0),null);assert.equal((await readPhotoPreview(db,a,id,0))?.name,'first.png');assert.equal(await claimPhotoReview(db,b,id),null);
 await pg.exec('begin');const claimed=await claimPhotoReview(db,a,id);await pg.exec('commit');assert.deepEqual(claimed?.photos.map(p=>p.name),['first.png','second.png']);assert.equal(await claimPhotoReview(db,a,id),null);assert.equal(await readPhotoPreview(db,a,id,0),null);
 await pg.exec('begin');await finishPhotoReview(db,a,id,{status:'unknown'});await pg.exec('commit');const rows=await pg.query('select bytes from public.fanpage_multi_photo_items where review_id=$1',[id]);assert.ok(rows.rows.every((x:any)=>x.bytes===null));assert.equal(await claimPhotoReview(db,a,id),null);await pg.close();
});
test('invalid media never produces a review',async()=>{
 let calls=0;const db={query:async()=>{calls++;return {rows:[]};}};await assert.rejects(createPhotoReview(db,'actor','id',{pageId:'123',message:'hello',timing:{kind:'now'}},[]));assert.equal(calls,0);
});
test('claimed bytes, text and ordering are exactly those sent to mocked Meta',async()=>{
 const {publishPhotoSet}=await import('../src/lib/page-multi-photo');const pg=new PGlite();await pg.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated;');await pg.exec(readFileSync('supabase/migrations/20261122170000_fanpage_multi_photo.sql','utf8'));
 const actor='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';await pg.query('insert into auth.users(id) values($1)',[actor]);const db={query:async(sql:string,params:unknown[])=>{const r=await pg.query(sql,params);return {rows:r.rows as Record<string,unknown>[]};}};
 const bytes=[137,80,78,71,13,10,26,10];const pictures=['1.png','2.png'].map(name=>({name,mimeType:'image/png' as const,bytes:new Uint8Array(bytes)}));const plan={pageId:'123',message:'Reviewed',timing:{kind:'now' as const}};
 await pg.exec('begin');await createPhotoReview(db,actor,id,plan,pictures);await pg.exec('commit');await pg.exec('begin');const claimed=await claimPhotoReview(db,actor,id);await pg.exec('commit');assert.ok(claimed);let calls=0;
 const fake:typeof fetch=async(_url,init)=>{calls++;if(calls<=2){const file=(init?.body as FormData).get('source') as File;assert.equal(file.name,`${calls}.png`);assert.deepEqual([...new Uint8Array(await file.arrayBuffer())],bytes);return Response.json({id:String(100+calls)});}const form=init?.body as URLSearchParams;assert.equal(form.get('message'),'Reviewed');assert.equal(form.get('attached_media[1]'),'{"media_fbid":"102"}');return Response.json({id:'123_555'});};
 const result=await publishPhotoSet(plan,claimed.photos,'token','v24.0',fake);assert.deepEqual(result,{status:'accepted',id:'123_555'});await pg.exec('begin');await finishPhotoReview(db,actor,id,result);await pg.exec('commit');assert.equal(await claimPhotoReview(db,actor,id),null);assert.equal(calls,3);await pg.close();
});
