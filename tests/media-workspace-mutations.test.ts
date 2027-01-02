import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {mediaLabels,writeMediaLabels,writeMediaReview} from '../src/lib/media-workspace-mutations';
import {resolveMediaLinks,type ReportAd,type MediaConfirmation} from '../src/lib/media-workspace';
import {libraryHandoff,matchLibraryHandoff} from '../src/lib/launcher-library-handoff';
import {mediaAiReadiness} from '../src/lib/media-ai-readiness';
import type {CreativeDTO} from '../src/types/domain';

test('actual SQL on isolated database: batch labels and explicit review, revocation, conflict and rollback',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec("create role anon; create role authenticated; create table creatives(id int primary key,creative_code text,lifecycle_status text,hook_angle text); insert into creatives values(1,'M1','cho_test','abc'),(2,'M2','cho_test','xyz');");
  await pg.exec(readFileSync('supabase/migrations/20261230000200_ads_operations.sql','utf8'));
  const query=async(sql:string,args?:unknown[])=>{const r=await pg.query<Record<string,unknown>>(sql,args);return {rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};
  const labels=mediaLabels({ids:[1,2],lifecycleStatus:'winning',tags:['a',' a','b']});
  assert(labels);assert.equal((await writeMediaLabels(query,labels)).status,200);
  assert.deepEqual((await pg.query('select lifecycle_status,hook_angle from creatives order by id')).rows,[{lifecycle_status:'winning',hook_angle:'abc'},{lifecycle_status:'winning',hook_angle:'xyz'}]);
  assert.deepEqual((await pg.query("select data from ops_records order by ref")).rows,[{data:{tags:['a','b']}},{data:{tags:['a','b']}}]);
  assert.equal(mediaLabels({ids:[1,1],hookAngle:'x'}),null);
  assert.equal(mediaLabels({ids:[1],tags:['']}),null);
  assert.equal((await writeMediaLabels(query,mediaLabels({ids:[1,999],hookAngle:'bad'})!)).status,409);
  assert.equal((await pg.query<{hook_angle:string}>('select hook_angle from creatives where id=1')).rows[0].hook_angle,'abc');
  await assert.rejects(writeMediaLabels(async(sql,args)=>{if(sql.includes("insert into ops_records"))throw Error('forced failure');return query(sql,args)},mediaLabels({ids:[1],hookAngle:'should rollback',tags:['c']})!));
  assert.equal((await pg.query<{hook_angle:string}>('select hook_angle from creatives where id=1')).rows[0].hook_angle,'abc');

  const ad:ReportAd={id:'12',account:'123',name:'GI_M1_VID',videoId:'88',creativeId:'44',product:'GI',mediaType:'Video'};
  const cat=[{id:1,creativeCode:'M1',productCode:'GI',mediaType:'video'}];
  const user='reviewer';
  const load=async(actor=user,a=ad)=>{const r=await pg.query<{data:MediaConfirmation}>("select data from ops_records where kind='media_link_review' and scope=$1",[actor]);return resolveMediaLinks([a],cat,[],r.rows.map(x=>x.data))};
  const candidate=(await load())[0];assert(candidate.reviewKey);
  const body={action:'confirm',media:1,account:'123',ad:'12',reviewKey:candidate.reviewKey,confirm:true};
  assert.equal((await writeMediaReview(query,user,{...body,confirm:false},()=>load())).status,400);
  assert.equal((await writeMediaReview(query,user,body,()=>load(user,{...ad,videoId:'99'}))).status,409);
  assert.equal((await writeMediaReview(query,user,body,()=>load())).status,200);
  assert.equal((await load())[0].source,'manual');
  assert.equal((await load('other'))[0].source,'candidate');
  assert.equal((await writeMediaReview(query,user,body,()=>load())).status,409);
  assert.equal((await load(user,{...ad,creativeId:'new'}))[0].source,'conflict');
  assert.equal((await writeMediaReview(query,'other',{...body,action:'revoke'},()=>load('other'))).status,409);
  assert.equal((await writeMediaReview(query,user,{...body,action:'revoke'},()=>load())).status,200);
  assert.equal((await load())[0].source,'candidate');
 }finally{await pg.close()}
});
test('launcher handoff accepts single and batch, rejects missing, mixed or wrong-product media',()=>{
 const a={id:1,product:{code:'GI'},mediaType:'video'} as CreativeDTO,b={...a,id:2},photo={...a,id:3,mediaType:'image'};
 assert.deepEqual(libraryHandoff(new URLSearchParams('library=1,2')).ids,[1,2]);
 assert.deepEqual(libraryHandoff(new URLSearchParams('flow=flow1_drive&creativeId=1')).ids,[1]);
 for(const q of ['library=1,1','library=-1','library=1x','library=','library='+Array.from({length:51},(_,i)=>i+1).join(',')])assert(libraryHandoff(new URLSearchParams(q)).error);
 assert.deepEqual(matchLibraryHandoff([2,1],[a,b],'GI').media.map(m=>m.id),[2,1]);
 assert(matchLibraryHandoff([1,3],[a,photo] as CreativeDTO[],'GI').error);
 assert(matchLibraryHandoff([1,2],[a],'GI').error);
 assert(matchLibraryHandoff([1],[a],'OTHER').error);
});
test('AI readiness exposes no secret, makes no provider call and distinguishes configuration from validation',()=>{
 assert.equal(mediaAiReadiness('gemini-2.5-flash','').ready,false);
 assert.equal(mediaAiReadiness('openai','test-key').ready,false);
 const configured=mediaAiReadiness('gemini-2.5-flash','test-key');assert(configured.ready);assert(!JSON.stringify(configured).includes('test-key'));assert(configured.reason.includes('Chưa xác minh'));
});
