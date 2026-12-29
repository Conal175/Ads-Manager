import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {NextRequest} from 'next/server';
import {createLauncherAutosaveHandlers} from '../src/lib/launcher-autosave-handler';

test('private autosave uses version checks and never overwrites another tab or another user',async()=>{
 const db=new PGlite();
 try{
  await db.exec('create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);');
  await db.exec(readFileSync('supabase/migrations/20261123100000_launcher_working_drafts.sql','utf8'));
  const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  await db.query('insert into auth.users(id) values($1),($2)',[a,b]);
  const pool={query:async(sql:string,params?:unknown[])=>{const result=await db.query(sql,params);return {rows:result.rows,rowCount:result.affectedRows??result.rows.length};}};
  const setup=(id:string,role:'operator'|'viewer'='operator',origin=true)=>createLauncherAutosaveHandlers({sameOrigin:async()=>origin,authClient:async()=>({auth:{getUser:async()=>({data:{user:{id}},error:null})}} as any),resolveIdentity:async()=>({authenticated:true,role}),pool});
  const payload={flowType:'flow1_drive',primaryText:'đầu tiên'};
  const put=(h:ReturnType<typeof setup>,version:number,p:unknown)=>h.PUT(new NextRequest('https://example.test/api',{method:'PUT',body:JSON.stringify({version,payload:p})}));
  const first=setup(a);assert.equal((await first.GET()).status,200);assert.equal((await (await first.GET()).json()).draft,null);
  assert.equal((await put(first,0,payload)).status,200);
  assert.equal((await put(first,0,{...payload,primaryText:'tab hai'})).status,409);
  assert.equal((await put(first,1,{...payload,primaryText:'phiên bản mới'})).status,200);
  assert.equal((await put(first,1,payload)).status,409);
  const saved=(await (await first.GET()).json()).draft;assert.equal(saved.version,2);assert.equal(saved.payload.primaryText,'phiên bản mới');
  const other=setup(b);assert.equal((await (await other.GET()).json()).draft,null);assert.equal((await put(other,0,payload)).status,200);
  assert.equal((await put(setup(a,'viewer'),2,payload)).status,403);assert.equal((await put(setup(a,'operator',false),2,payload)).status,403);
  assert.equal((await put(first,2,{flowType:'invalid'})).status,400);
  const rights=await db.query<{allowed:boolean}>("select has_table_privilege('authenticated','public.launcher_working_drafts','select') as allowed");assert.equal(rights.rows[0].allowed,false);
 }finally{await db.close();}
});
