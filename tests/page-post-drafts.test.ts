import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {listPageDrafts,savePageDraft,validDraftMessage,validDraftPageId} from '../src/lib/page-post-drafts';

test('validates page IDs and text without conflating missing data and content',()=>{
 assert(validDraftPageId('123'));assert(!validDraftPageId('../me'));assert(!validDraftPageId(123));
 assert(!validDraftMessage('  '));assert(!validDraftMessage('a\0b'));assert(validDraftMessage('Hello 👋'));
 assert(validDraftMessage('👋'.repeat(20000)));assert(!validDraftMessage('a'.repeat(20001)));
});
test('migration and draft storage isolate user and page and never publish',async()=>{
 const db=new PGlite();
 await db.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated;');
 await db.exec(readFileSync(new URL('../supabase/migrations/20261122130000_fanpage_post_drafts.sql',import.meta.url),'utf8'));
 const u1='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',u2='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
 await db.query('insert into auth.users(id) values ($1),($2)',[u1,u2]);
 await savePageDraft(db,u1,'123','first');await savePageDraft(db,u1,'456','other page');await savePageDraft(db,u2,'123','other user');await savePageDraft(db,u1,'123','second');
 const rows=await listPageDrafts(db,u1,'123');assert.deepEqual(rows.map(r=>r.message),['second','first']);
 const info=await db.query<{relrowsecurity:boolean}>("select relrowsecurity from pg_class where oid='public.fanpage_post_drafts'::regclass");assert.equal(info.rows[0].relrowsecurity,true);
 await db.close();
});
