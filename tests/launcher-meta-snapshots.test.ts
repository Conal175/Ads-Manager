import {test} from 'node:test';import assert from 'node:assert/strict';import {NextRequest} from 'next/server';
import {createLauncherSnapshotsHandler} from '../src/lib/launcher-meta-snapshots-handler';
import {createPageReader} from '../src/lib/meta-pages';
function setup({role='admin',allowed=true,origin=true,graphResult={data:[{id:'12',name:'Camp'}]}}:{role?:'admin'|'operator'|'viewer';allowed?:boolean;origin?:boolean;graphResult?:any}={}){
 const queries:string[]=[],queryParams:unknown[][]=[],graphParams:Record<string,string>[]=[];let calls=0;const graph=async(_token:string,_version:string,_path:string,params:Record<string,string>)=>{calls++;graphParams.push(params);return graphResult;};
 const client={auth:{getUser:async()=>({data:{user:{id:'actor'}},error:null})}};
 const pool={query:async(sql:string,params?:unknown[])=>{queries.push(sql);queryParams.push(params||[]);if(sql.includes('meta_ad_account_grants'))return {rows:allowed?[{}]:[],rowCount:allowed?1:0};if(sql.includes('select data'))return {rows:[{data:[{id:'old'}],refreshed_at:'2026-01-01'}],rowCount:1};return {rows:[{data:[{id:'12'}],refreshed_at:'2026-01-02'}],rowCount:1};}};
 const handler=createLauncherSnapshotsHandler({sameOrigin:async()=>origin,authClient:async()=>client as any,resolveIdentity:async()=>({authenticated:true,role}),pool,graphAds:graph as any,createPageReader,env:{NODE_ENV:'test',META_READ_ACCESS_TOKEN:'server-secret'}});
 const req=(body:object)=>handler(new NextRequest('https://example.com/api',{method:'POST',body:JSON.stringify(body)}));return {req,queries,queryParams,graphParams,calls:()=>calls};
}
test('restore requires role and account grant and never calls Meta',async()=>{const denied=setup({role:'operator',allowed:false});assert.equal((await denied.req({kind:'campaigns',scopeId:'123',refresh:false})).status,403);assert.equal(denied.calls(),0);const ok=setup();const r=await ok.req({kind:'accounts',refresh:false});assert.equal(r.status,200);assert.equal(ok.calls(),0);assert.deepEqual((await r.json()).snapshot.items,[{id:'old'}]);const other=setup({role:'operator'});assert.equal((await other.req({kind:'pages',refresh:false})).status,403);const csrf=setup({origin:false});assert.equal((await csrf.req({kind:'accounts',refresh:true})).status,403);});
test('incomplete result preserves old snapshot and never writes',async()=>{const x=setup({graphResult:{data:[{id:'12',name:'Campaign'}],paging:{next:'https://graph.invalid',cursors:{}}}});const r=await x.req({kind:'campaigns',scopeId:'123',refresh:true});const b=await r.json();assert(b.warning);assert.deepEqual(b.snapshot.items,[{id:'old'}]);assert(!x.queries.some(q=>q.includes('insert into public.launcher_meta_snapshots')));assert.equal(x.calls(),1);});
test('complete result saves and never returns credentials',async()=>{const x=setup();const r=await x.req({kind:'campaigns',scopeId:'123',refresh:true});assert.equal(r.status,200);assert(x.queries.some(q=>q.includes('insert into public.launcher_meta_snapshots')));assert(!(await r.text()).includes('server-secret'));});
test('account snapshot stores verified metadata and omits upstream secrets',async()=>{
 const x=setup({graphResult:{data:[{id:'act_123',account_id:'123',name:'Test',currency:'USD',timezone_name:'Asia/Ulaanbaatar',account_status:1,access_token:'secret'}]}});
 const r=await x.req({kind:'accounts',refresh:true});assert.equal(r.status,200);const index=x.queries.findIndex(q=>q.includes('insert into public.launcher_meta_snapshots'));assert(index>=0);assert(x.graphParams[0].fields.includes('currency,timezone_name,account_status'));const stored=String(x.queryParams[index][2]);assert.deepEqual(JSON.parse(stored),[{id:'123',name:'Test',currency:'USD',timeZone:'Asia/Ulaanbaatar',accountStatus:1}]);assert(!stored.includes('secret'));
});
test('incomplete account metadata preserves last complete snapshot',async()=>{
 const x=setup({graphResult:{data:[{id:'act_123',name:'Test',currency:'USD',account_status:1}]}});
 const b=await (await x.req({kind:'accounts',refresh:true})).json();assert(b.warning);assert.deepEqual(b.snapshot.items,[{id:'old'}]);assert(!x.queries.some(q=>q.includes('insert into public.launcher_meta_snapshots')));
});

import {scopedResources} from '../src/lib/launcher-resources';
test('account grants and Page permissions are enforced before reading resources',async()=>{
 const t=setup({role:'operator',allowed:false});
 for(const kind of ['audiences','flows']){
  assert.equal((await t.req({kind,scopeId:'123',pageId:'456',refresh:true})).status,403);
 }
 assert.equal(t.calls(),0);
});
test('audiences are bound to one granted account and omit extra fields',async()=>{
 const t=setup({role:'operator',graphResult:{data:[{id:'11',name:'MN',access_token:'secret'},{id:'12',account_id:'999'}]}});
 const b=await (await t.req({kind:'audiences',scopeId:'123',refresh:true})).json();
 assert.deepEqual(b.items,[{id:'11',name:'MN',account:'123',page:'',kind:'audiences',text:''}]);
 assert.deepEqual(scopedResources(b.items,['999'],'',false),[]);
 assert.equal(scopedResources([...b.items,...b.items],['act_123'],'',false).length,1);
});
test('retired ad greeting sources never query Meta',async()=>{
 const t=setup();
 for(const adId of [undefined,'100'])assert.equal((await t.req({kind:'greetings',scopeId:'123',pageId:'456',refresh:true,adId})).status,400);
 assert.equal(t.calls(),0);
});
test('page flow selector uses welcome_message_flows and scopes results to the selected page',async()=>{
 const paths:string[]=[];
 const fetcher:typeof fetch=async(input)=>{
  const path=new URL(String(input)).pathname;
  paths.push(path);
  return Response.json(path.endsWith('/456')?{id:'456',access_token:'sample'}:{data:[{flow_id:'91',flow_name:'Mẫu Trang'}]});
 };
 const reader=await createPageReader('fixture','v24.0',fetcher);
 const result=await reader.welcomeFlows('456');
 const {parseResources}=await import('../src/lib/launcher-resources');
 const rows=parseResources(result.data as unknown[],'flows','','456');
 assert.ok(paths.at(-1)?.endsWith('/456/welcome_message_flows'));
 assert.equal(rows[0].id,'91');
 assert.equal(scopedResources(rows,['123'],'456',true)[0].name,'Mẫu Trang');
 assert.deepEqual(scopedResources(rows,['123'],'999',true),[]);
});
