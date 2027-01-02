import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {PGlite} from '@electric-sql/pglite';
import {createAdReview,claimAdReview,runClaimedAdReview} from '../src/lib/meta-post-ad-requests';import type {PostAdPlan} from '../src/lib/meta-post-ad-plan';
const actor='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',one='cccccccc-cccc-4ccc-8ccc-cccccccccccc',two='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const plan:PostAdPlan={accountId:'123',pageId:'456',postId:'789',campaignName:'Campaign',adsetName:'Group',adName:'Ad',dailyBudgetMinor:50000,country:'VN'};
async function fixture(){const pg=new PGlite();await pg.exec('create schema auth;create table auth.users(id uuid primary key);create role anon;create role authenticated;');await pg.exec(readFileSync('supabase/migrations/20261122200000_meta_post_ad_requests.sql','utf8'));await pg.exec(readFileSync('supabase/migrations/20261231120000_launcher_meta_diagnostics.sql','utf8'));await pg.query('insert into auth.users(id) values ($1),($2)',[actor,other]);const db={query:async(sql:string,args:unknown[])=>{const r=await pg.query(sql,args);return {rows:r.rows as Record<string,unknown>[]};}};return {pg,db};}
test('actor and expiry bind claim; account blocks concurrency',async()=>{const {pg,db}=await fixture();await createAdReview(db,actor,one,plan);await createAdReview(db,other,two,plan);assert.equal(await claimAdReview(db,other,one),null);assert(await claimAdReview(db,actor,one));assert.equal(await claimAdReview(db,actor,one),null);await assert.rejects(claimAdReview(db,other,two));await pg.query("update public.meta_post_ad_requests set status='rejected' where id=$1",[one]);await pg.query("update public.meta_post_ad_requests set expires_at=now()-interval '1 second' where id=$1",[two]);assert.equal(await claimAdReview(db,other,two),null);await pg.close();});
test('journals each id before proceeding and refuses replay',async()=>{const {pg,db}=await fixture();await createAdReview(db,actor,one,plan);await claimAdReview(db,actor,one);const seen:string[]=[];const result=await runClaimedAdReview(db,actor,one,async step=>{const {rows}=await pg.query<{stage:string,status:string}>('select stage,status from public.meta_post_ad_requests where id=$1',[one]);assert.equal(rows[0].stage,step.stage);assert.equal(rows[0].status,'sending');seen.push(step.stage);return {status:'accepted',id:String(100+seen.length)};});assert.deepEqual(result,{status:'completed'});assert.deepEqual(seen,['campaign','adset','creative','ad']);const {rows}=await pg.query<{campaign_id:string;ad_id:string;status:string}>('select campaign_id,ad_id,status from public.meta_post_ad_requests where id=$1',[one]);assert.equal(rows[0].campaign_id,'101');assert.equal(rows[0].ad_id,'104');assert.equal(rows[0].status,'completed');assert.equal((await runClaimedAdReview(db,actor,one,async()=>{throw Error('must not send')})).status,'unknown');await pg.close();});
test('uncertain and partial failure stop, retain IDs, and block next request',async()=>{const {pg,db}=await fixture();await createAdReview(db,actor,one,plan);await createAdReview(db,other,two,plan);await claimAdReview(db,actor,one);let n=0;const result=await runClaimedAdReview(db,actor,one,async()=>++n===1?{status:'accepted',id:'101'}:{status:'unknown'});assert.deepEqual(result,{status:'unknown',stage:'adset'});assert.equal(n,2);const {rows}=await pg.query<{status:string;campaign_id:string}>('select status,campaign_id from public.meta_post_ad_requests where id=$1',[one]);assert.equal(rows[0].status,'needs_attention');assert.equal(rows[0].campaign_id,'101');await assert.rejects(claimAdReview(db,other,two));await pg.close();});
test('failed journal write after Meta success stops without sending next step',async()=>{const {pg,db}=await fixture();await createAdReview(db,actor,one,plan);await claimAdReview(db,actor,one);let calls=0;const broken={query:async(sql:string,args:unknown[])=>{if(sql.includes('set campaign_id=$4'))throw Error('database unavailable');return db.query(sql,args);}};await assert.rejects(runClaimedAdReview(broken,actor,one,async()=>{calls++;return {status:'accepted',id:'101'};}));assert.equal(calls,1);const {rows}=await pg.query<{status:string;stage:string;campaign_id:string|null}>('select status,stage,campaign_id from public.meta_post_ad_requests where id=$1',[one]);assert.equal(rows[0].status,'sending');assert.equal(rows[0].stage,'campaign');assert.equal(rows[0].campaign_id,null);await pg.close();});
test('reused parents are journaled without new campaign or group requests',async()=>{
 const {pg,db}=await fixture();
 try{
  const p={...plan,batch:{campaign:actor,group:other,item:one}};
  await createAdReview(db,actor,one,p);await claimAdReview(db,actor,one);
  await runClaimedAdReview(db,actor,one,async()=>({status:'accepted',id:'101'}));
  await createAdReview(db,actor,two,{...p,batch:{...p.batch,item:two}} as typeof p);
  assert.equal(await claimAdReview(db,actor,two),null);
  assert(await claimAdReview(db,actor,two,1));
  const sent:string[]=[];
  const result=await runClaimedAdReview(db,actor,two,async step=>{sent.push(step.stage);return {status:'accepted',id:'102'}},{campaign:'101',adset:'101'});
  assert.equal(result.status,'completed');assert.deepEqual(sent,['creative','ad']);
 }finally{await pg.close()}
});
import {closeCreativeFailure,reserveRecovery} from '../src/lib/meta-post-ad-requests';
test('only owner can close definite creative rejection once, retaining IDs',async()=>{
 const {pg,db}=await fixture();
 try{
 await createAdReview(db,actor,one,plan);await claimAdReview(db,actor,one);
 await runClaimedAdReview(db,actor,one,async step=>step.stage==='creative'?{status:'rejected',code:100}:{status:'accepted',id:'101'});
 const close=(who=actor)=>closeCreativeFailure(db,who,plan.accountId,one);
 assert.equal(await close(other),false);
 await pg.exec('update public.meta_post_ad_requests set error_code=null');
 assert.equal(await close(),false);
 await pg.exec('update public.meta_post_ad_requests set error_code=100');
 assert.equal(await close(),true);assert.equal(await close(),false);
 assert.equal(await reserveRecovery(db,other,plan.accountId,one),false);assert.equal(await reserveRecovery(db,actor,plan.accountId,one),true);assert.equal(await reserveRecovery(db,actor,plan.accountId,one),false);
 assert.deepEqual((await pg.query('select status,campaign_id,adset_id from public.meta_post_ad_requests')).rows,[{status:'rejected',campaign_id:'101',adset_id:'101'}]);
 }finally{await pg.close()}
});
