import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import type {PoolClient} from 'pg';
import {findSaveConflicts,saveEvaluationInTransaction,mediaSaveKeys,SaveConflictError,type SaveContext} from '../src/lib/evaluation-save-storage';
import {savePreviewVersion} from '../src/lib/evaluation-save-preview';

const user='b37b2945-b705-420f-a9ca-f2dbf00c7616';
const group={campaignId:'101',campaignName:'A_MESS_SP01_X_Y',mediaCode:'M001',objective:'MESS' as const,link:'https://drive.google.com/file/d/a/view',ads:[{account_currency:'VND'}],spend:20,results:2,reach:10};
const context=(kind:'media'|'detail'):SaveContext=>({kind,accountId:'123',since:'2026-01-05',until:'2026-01-10',userId:user,signature:'test-signature',snapshot:{status:'complete',startedAt:'2026-02-01T00:00:00Z',finishedAt:'2026-02-01T00:01:00Z',rows:[],sheet:[],error:null},groups:[group]});
async function database(){
 const db=new PGlite();
 await db.exec(`create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated;`);
 for(const f of ['20261121150000_meta_evaluation.sql','20261121170000_meta_media_periods.sql'])await db.exec(await readFile(new URL(`../supabase/migrations/${f}`,import.meta.url),'utf8'));
 await db.query('insert into auth.users(id) values($1)',[user]);
 return db;
}
const adapter=(db:PGlite)=>db as unknown as PoolClient;
async function preview(db:PGlite,ctx:SaveContext){const conflicts=await findSaveConflicts(adapter(db),ctx.kind,ctx.accountId,ctx.since,ctx.until,mediaSaveKeys(ctx.groups));return {conflicts,version:savePreviewVersion(ctx.kind,ctx.signature,conflicts)};}
async function save(db:PGlite,ctx:SaveContext,version:string){await db.exec('BEGIN');try{await db.query("select pg_advisory_xact_lock(hashtext($1))",[`${ctx.kind}:${ctx.accountId}`]);const result=await saveEvaluationInTransaction(adapter(db),ctx,version);await db.exec('COMMIT');return result;}catch(e){await db.exec('ROLLBACK');throw e;}}
async function addMedia(db:PGlite,account:string,campaign:string,media:string,since:string,until:string,pulled='2026-01-20T00:00:00Z'){await db.query(`insert into public.meta_media_periods(account_id,campaign_id,media_code,since_date,until_date,pulled_at,actor_id,data) values($1,$2,$3,$4,$5,$6,$7,'{}')`,[account,campaign,media,since,until,pulled,user]);}

test('media save previews and replaces only matching overlapping account, campaign and media',async()=>{
 const db=await database();try{
  await addMedia(db,'123','101','M001','2026-01-01','2026-01-05');
  await addMedia(db,'123','101','M002','2026-01-01','2026-01-05');
  await addMedia(db,'999','101','M001','2026-01-01','2026-01-05');
  await addMedia(db,'123','101','M001','2026-01-11','2026-01-15');
  const ctx=context('media'),p=await preview(db,ctx);assert.equal(p.conflicts.length,1);assert.equal(p.conflicts[0].until,'2026-01-05');
  assert.deepEqual(await save(db,ctx,p.version),{removed:1,saved:1});
  const rows=await db.query<{account_id:string;media_code:string;since:string}>(`select account_id,media_code,since_date::text as since from public.meta_media_periods order by id`);
  assert.equal(rows.rows.length,4);assert(rows.rows.some(r=>r.account_id==='999'));assert(rows.rows.some(r=>r.media_code==='M002'));assert(rows.rows.some(r=>r.since==='2026-01-11'));assert(rows.rows.some(r=>r.account_id==='123'&&r.media_code==='M001'&&r.since==='2026-01-05'));
 }finally{await db.close();}
});

test('stale preview and newer pulls do not delete data',async()=>{
 const db=await database();try{
  const ctx=context('media'),p=await preview(db,ctx);await addMedia(db,'123','101','M001','2026-01-01','2026-01-05');
  await assert.rejects(save(db,ctx,p.version),SaveConflictError);
  const p2=await preview(db,ctx);await db.query(`update public.meta_media_periods set pulled_at='2026-02-02T00:00:00Z'`);
  await assert.rejects(save(db,ctx,p2.version),SaveConflictError);
  const p3=await preview(db,ctx);await assert.rejects(save(db,ctx,p3.version),/mới hơn/);
  assert.equal((await db.query('select * from public.meta_media_periods')).rows.length,1);
 }finally{await db.close();}
});

test('failed insert rolls back deletion and detail save is account-scoped',async()=>{
 const db=await database();try{
  await addMedia(db,'123','101','M001','2026-01-01','2026-01-05');
  const ctx=context('media'),p=await preview(db,ctx);
  await assert.rejects(save(db,{...ctx,userId:'f8a02e36-4765-44e8-a43a-30edda98f5b7'},p.version));
  const still=await db.query<{since:string}>('select since_date::text as since from public.meta_media_periods');assert.equal(still.rows[0].since,'2026-01-01');
  for(const account of ['123','999'])await db.query(`insert into public.meta_evaluation_runs(account_id,since_date,until_date,status,actor_id) values($1,'2026-01-01','2026-01-05','complete',$2)`,[account,user]);
  const d=context('detail'),pd=await preview(db,d);assert.equal(pd.conflicts.length,1);assert.deepEqual(await save(db,d,pd.version),{removed:1,saved:1});
  const runs=await db.query<{account_id:string;since:string}>(`select account_id,since_date::text as since from public.meta_evaluation_runs`);assert.equal(runs.rows.length,2);assert(runs.rows.some(r=>r.account_id==='999'&&r.since==='2026-01-01'));assert(runs.rows.some(r=>r.account_id==='123'&&r.since==='2026-01-05'));
 }finally{await db.close();}
});
