import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import type {PoolClient} from 'pg';
import {readFile} from 'node:fs/promises';
import {findSaveConflicts,saveEvaluationInTransaction,SaveConflictError,type SaveContext} from '../src/lib/evaluation-save-storage';
import {savePreviewVersion} from '../src/lib/evaluation-save-preview';

test('more than 500 overlapping detailed runs cannot be silently replaced',async()=>{
 const db=new PGlite();try {
  await db.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated;');
  await db.exec(await readFile(new URL('../supabase/migrations/20261121150000_meta_evaluation.sql',import.meta.url),'utf8'));
  await db.exec("insert into public.meta_evaluation_runs(account_id,since_date,until_date,status) select '123','2026-01-01','2026-01-15','complete' from generate_series(1,501)");
  const client=db as unknown as PoolClient;
  const conflicts=await findSaveConflicts(client,'detail','123','2026-01-05','2026-01-10',[]);
  assert.equal(conflicts.length,501);
  const ctx:SaveContext={kind:'detail',accountId:'123',since:'2026-01-05',until:'2026-01-10',userId:'b37b2945-b705-420f-a9ca-f2dbf00c7616',signature:'signed',snapshot:{status:'complete',startedAt:'2026-02-01T00:00:00Z',finishedAt:'2026-02-01T00:01:00Z',rows:[],sheet:[],error:null},groups:[]};
  await db.exec('BEGIN');await assert.rejects(saveEvaluationInTransaction(client,ctx,savePreviewVersion('detail','signed',conflicts)),SaveConflictError);await db.exec('ROLLBACK');
  const count=await db.query<{n:number}>('select count(*)::int as n from public.meta_evaluation_runs');assert.equal(count.rows[0].n,501);
 } finally {await db.close();}
});
