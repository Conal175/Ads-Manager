import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readCreative,sameCreative,freshImage} from '../src/lib/creative-cache';
import {enrich} from '../src/lib/ops-enrich';
import type {Raw} from '../src/lib/ops-analysis';

test('cache retains only media fields and rejects changed bindings and expired thumbnails',()=>{
 const saved=readCreative({id:'54',video_id:'5',effective_object_story_id:'1_2',body:'private',spend:123});
 assert.deepEqual(Object.keys(saved).sort(),['creativeId','mediaType','postId','thumbnail','videoId']);
 assert.ok(sameCreative(saved,readCreative({id:'54'})));
 assert.ok(!sameCreative(saved,readCreative({id:'55'})));
 assert.ok(!sameCreative(saved,readCreative({id:'54',video_id:'6'})));
 assert.ok(!sameCreative(saved,readCreative({id:'54',effective_object_story_id:'1_3'})));
 assert.equal(freshImage('https://s.fbcdn.net/test?oe=00000001'),'');
});
test('shared creative fetched once, invalidated on change, never reuses status or spend',async()=>{
 process.env.DATABASE_URL='postgresql://localhost/test';process.env.META_READ_ACCESS_TOKEN='mock';
 const {pool}=await import('../src/db');
 const original=pool.query,fetcher=global.fetch;
 const data=new Map<string,any>();let details=0,creativeId='10',status='ACTIVE';
 try{
 pool.query=(async(sql:string,args:any[])=>{
 if(sql.startsWith('select'))return {rows:args[1].filter((id:string)=>data.has(id)).map((ref:string)=>({ref,data:data.get(ref)}))};
 for(const m of JSON.parse(args[1]))data.set(m.creativeId,m);
 return {rows:[]};
 }) as any;
 global.fetch=async input=>{
 const url=new URL(String(input)),heavy=url.searchParams.get('fields')!.includes('object_story_spec');
 const ids=JSON.parse(url.searchParams.get('filtering')!)[0].value;
 if(heavy)details+=ids.length;
 return Response.json({data:ids.map((id:string)=>({id,account_id:'1',campaign_id:'2',adset_id:'3',status,creative:{id:creativeId,...heavy?{image_hash:'x'}:{}}}))});
 };
 const make=():Raw[]=>['4','5'].map(ad_id=>({ad_id,account_id:'1',campaign_id:'2',adset_id:'3',spend:'31'}));
 const first=await enrich(make(),'1');
 assert.equal(first[1].mediaType,'Ảnh');assert.equal(details,1);
 status='PAUSED';
 const next=await enrich(make(),'1');
 assert.equal(next[0].mediaType,'Ảnh');assert.equal(next[0].adStatus,status);assert.equal(details,1);assert.equal(next[0].spend,'31');
 creativeId='11';await enrich(make(),'1');assert.equal(details,2);
 }finally{global.fetch=fetcher;pool.query=original}
});
