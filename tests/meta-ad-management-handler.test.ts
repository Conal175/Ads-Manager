import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NextRequest} from 'next/server';
import {createAdManagementHandler} from '../src/lib/meta-ad-management-handler';
import type {AppRole} from '../src/lib/auth/policy';

type Options={origin?:boolean;authenticated?:boolean;role?:AppRole|null;grant?:boolean;manage?:boolean;campaignAccount?:string;campaignStatus?:string;grantRowCount?:number;auditFail?:boolean};
function fixture(options:Options={}) {
 const calls:{path:string;method?:string;params:Record<string,string>}[]=[];
 const queries:string[]=[];
 const deps={
  sameOrigin:async()=>options.origin!==false,
  authClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'11111111-1111-1111-1111-111111111111'}},error:null})}}),
  resolveIdentity:async()=>({authenticated:options.authenticated!==false,role:options.role===undefined?'operator':options.role}),
  pool:{query:async(sql:string)=>{queries.push(sql);if(sql.startsWith('select can_manage'))return {rows:options.grant?[{can_manage:!!options.manage}]:[],rowCount:options.grant?1:0};if(sql.startsWith('insert into public.meta_ad_change_log')) {if(options.auditFail)throw new Error('db');return {rows:[{id:'1'}],rowCount:1};}if(sql.startsWith('insert into'))return {rows:[],rowCount:options.grantRowCount??1};return {rows:[],rowCount:0};}},
  graphAds:async(_token:string,_version:string,path:string,params:Record<string,string>,method?:string)=>{calls.push({path,params,method});if(method==='POST')return {success:true};if(path==='me/adaccounts')return {data:[{id:'act_123',name:'Test'}]};if(path==='987')return {id:'987',account_id:'123',campaign_id:'456',adset_id:'555',status:calls.some(c=>c.method==='POST')?'PAUSED':'ACTIVE'};if(path==='456')return {id:'456',account_id:options.campaignAccount??'123',status:options.campaignStatus??'ACTIVE'};if(path.endsWith('/campaigns')||path.endsWith('/adsets')||path.endsWith('/ads'))return {data:[]};if(path.endsWith('/insights'))return {data:[]};return {id:'act_123',name:'Demo'};}
 };
 const handler=createAdManagementHandler(deps as unknown as Parameters<typeof createAdManagementHandler>[0]);
 async function post(body:object){const res=await handler(new NextRequest('https://app.test/api/meta/ad-management',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));return {status:res.status,body:await res.json()};}
 return {post,calls,queries};
}
process.env.META_READ_ACCESS_TOKEN='test-secret';
test('same-origin, identity and role enforced before graph calls',async()=>{
 for(const [options,status] of [[{origin:false},403],[{authenticated:false},401],[{role:'viewer'},403],[{role:null},403]] as [Options,number][]){const f=fixture(options);assert.equal((await f.post({action:'load',accountId:'123'})).status,status);assert.equal(f.calls.length,0);}
});
test('account grants enforce view and manage separately, including admin-only grant',async()=>{
 const denied=fixture();assert.equal((await denied.post({action:'load',accountId:'123'})).status,403);assert.equal(denied.calls.length,0);
 const read=fixture({grant:true});assert.equal((await read.post({action:'load',accountId:'123'})).status,200);assert.equal((await read.post({action:'setStatus',accountId:'123',campaignId:'456',expectedStatus:'ACTIVE',status:'PAUSED'})).status,403);
 assert.equal((await read.post({action:'grant',userId:'11111111-1111-1111-1111-111111111111',accountId:'123',canManage:true})).status,403);
 const admin=fixture({role:'admin',grantRowCount:0});assert.equal((await admin.post({action:'grant',userId:'11111111-1111-1111-1111-111111111111',accountId:'123',canManage:true})).status,400);
});
test('mutation verifies campaign ownership and expected state before sending update',async()=>{
 const body={action:'setStatus',accountId:'123',campaignId:'456',expectedStatus:'ACTIVE',status:'PAUSED'};
 const wrong=fixture({grant:true,manage:true,campaignAccount:'999'});assert.equal((await wrong.post(body)).status,403);assert.equal(wrong.calls.filter(c=>c.method==='POST').length,0);
 const stale=fixture({grant:true,manage:true,campaignStatus:'PAUSED'});assert.equal((await stale.post(body)).status,409);assert.equal(stale.calls.filter(c=>c.method==='POST').length,0);
 const allowed=fixture({grant:true,manage:true});assert.equal((await allowed.post(body)).status,200);assert.deepEqual(allowed.calls.map(c=>[c.path,c.method]),[['456',undefined],['456','POST']]);assert.equal(allowed.calls[1].params.status,'PAUSED');
});

test('insights require account grants and reject invalid dates before Graph request',async()=>{
 const body={action:'insights',accountId:'123',level:'ad',since:'2025-01-01',until:'2025-01-31'};
 const denied=fixture();assert.equal((await denied.post(body)).status,403);assert.equal(denied.calls.length,0);
 const allowed=fixture({grant:true});assert.equal((await allowed.post({...body,level:'invalid'})).status,400);assert.equal(allowed.calls.length,0);
 const result=await allowed.post(body);assert.equal(result.status,200);assert.equal(allowed.calls[0].path,'act_123/insights');assert.equal(allowed.calls[0].params.level,'ad');assert.equal(allowed.calls[0].params.limit,'100');
});

test('only admin can enumerate Meta accounts; no token is returned',async()=>{
 const operator=fixture({grant:true});assert.equal((await operator.post({action:'accounts'})).status,403);assert.equal(operator.calls.length,0);
 const admin=fixture({role:'admin'});const result=await admin.post({action:'accounts'});assert.equal(result.status,200);assert.deepEqual(result.body.accounts,[{id:'123',name:'Test'}]);assert.equal(admin.calls[0].path,'me/adaccounts');assert(!JSON.stringify(result.body).includes('test-secret'));
});

test('writes require audit record first; history requires account grant',async()=>{
 const body={action:'setStatus',accountId:'123',campaignId:'456',expectedStatus:'ACTIVE',status:'PAUSED'};
 const blocked=fixture({grant:true,manage:true,auditFail:true});assert.equal((await blocked.post(body)).status,500);assert.equal(blocked.calls.filter(c=>c.method==='POST').length,0);
 const ok=fixture({grant:true,manage:true});assert.equal((await ok.post(body)).status,200);assert(ok.queries.some(q=>q.startsWith('insert into public.meta_ad_change_log')));assert(ok.queries.some(q=>q.startsWith('update public.meta_ad_change_log')));
 const denied=fixture();assert.equal((await denied.post({action:'history',accountId:'123'})).status,403);
});
test('insights validate cursors and drilldown filter',async()=>{
 const base={action:'insights',accountId:'123',level:'adset',since:'2025-01-01',until:'2025-01-31'};const f=fixture({grant:true});
 assert.equal((await f.post({...base,after:'https://evil'})).status,400);assert.equal((await f.post({...base,parent:{level:'campaign',id:'bad'}})).status,400);assert.equal(f.calls.length,0);
 assert.equal((await f.post({...base,after:'abc_123=',parent:{level:'campaign',id:'456'}})).status,200);assert.equal(f.calls[0].params.after,'abc_123=');assert.deepEqual(JSON.parse(f.calls[0].params.filtering),[{field:'campaign.id',operator:'IN',value:['456']}]);
});
test('campaign picker is read-only and enforces the selected account grant',async()=>{
 const blocked=fixture();assert.equal((await blocked.post({action:'campaigns',accountId:'123'})).status,403);assert.equal(blocked.calls.length,0);
 const f=fixture({grant:true});const result=await f.post({action:'campaigns',accountId:'123'});assert.equal(result.status,200);assert.deepEqual(result.body,{campaigns:[],more:false});assert.deepEqual(f.calls.map(c=>[c.path,c.method]),[['act_123/campaigns',undefined]]);assert.equal(f.calls[0].params.limit,'100');
});
test('campaign copy preparation reads only the selected account and does not create anything',async()=>{
 const blocked=fixture();assert.equal((await blocked.post({action:'campaignCopySource',accountId:'123',campaignId:'456'})).status,403);assert.equal(blocked.calls.length,0);
 const wrong=fixture({grant:true,campaignAccount:'999'});assert.equal((await wrong.post({action:'campaignCopySource',accountId:'123',campaignId:'456'})).status,403);assert.equal(wrong.calls.filter(c=>c.method==='POST').length,0);
 const good=fixture({grant:true});const result=await good.post({action:'campaignCopySource',accountId:'123',campaignId:'456'});assert.equal(result.status,200);assert.equal(result.body.campaign.id,'456');assert.equal(result.body.campaign.accountId,'123');assert.deepEqual(good.calls.map(c=>[c.path,c.method]),[['456',undefined]]);assert.equal((await good.post({action:'campaignCopySource',accountId:'123',campaignId:'x'})).status,400);assert.equal(good.calls.length,1);
});

test('campaign copy tree validates ownership before reading its children',async()=>{
 const wrong=fixture({grant:true,campaignAccount:'999'});assert.equal((await wrong.post({action:'campaignCopyTree',accountId:'123',campaignId:'456'})).status,403);assert.deepEqual(wrong.calls.map(c=>c.path),['456']);
 const ok=fixture({grant:true});const r=await ok.post({action:'campaignCopyTree',accountId:'123',campaignId:'456'});assert.equal(r.status,200);assert.equal(r.body.adsets.more,false);assert.equal(r.body.ads.more,false);assert.deepEqual(ok.calls.map(c=>c.path),['456','456/adsets','456/ads']);assert(ok.calls.every(c=>!c.method));
});
test('inspection rechecks account and child ownership, with read-only Graph calls',async()=>{
 const body={action:'campaignCopyInspect',accountId:'123',campaignId:'456',objectId:'789',kind:'adset'};
 const denied=fixture();assert.equal((await denied.post(body)).status,403);assert.equal(denied.calls.length,0);
 const wrong=fixture({grant:true,campaignAccount:'999'});assert.equal((await wrong.post(body)).status,403);assert.deepEqual(wrong.calls.map(c=>c.path),['456']);
 const child=fixture({grant:true});assert.equal((await child.post(body)).status,403);assert.deepEqual(child.calls.map(c=>c.path),['456','789']);assert(child.calls.every(c=>!c.method));
 const ok=fixture({grant:true});const result=await ok.post({...body,kind:'campaign',objectId:'456'});assert.equal(result.status,200);assert.equal(result.body.fields.id,'456');assert(!JSON.stringify(result.body).includes('test-secret'));assert(ok.calls.every(c=>!c.method));
 assert.equal((await ok.post({...body,kind:'campaign'})).status,400);
});
test('campaign management does not request reporting data',async()=>{
 const f=fixture({grant:true});
 assert.equal((await f.post({action:'load',accountId:'123'})).status,200);
 assert.deepEqual(f.calls.map(c=>c.path),['act_123','act_123/campaigns']);
});
test('recommendation status reads are scoped, bounded and read-only',async()=>{
 const body={action:'campaignStates',accountId:'123',ids:['456']};
 const denied=fixture();
 assert.equal((await denied.post(body)).status,403);
 assert.equal(denied.calls.length,0);
 const f=fixture({grant:true});
 assert.equal((await f.post({...body,ids:Array(101).fill('456')})).status,400);
 const response=await f.post(body);
 assert.equal(response.status,200);
 assert.equal(response.body.canManage,false);
 assert.equal(f.calls.length,1);
 assert.equal(f.calls[0].path,'act_123/campaigns');
 assert.notEqual(f.calls[0].method,'POST');
});
test('pauseAd only writes to a verified leaf, requires management and verifies after write',async()=>{
 const b={action:'pauseAd',accountId:'123',campaignId:'456',setId:'555',adId:'987',status:'PAUSED',expectedStatus:'ACTIVE'};
 const viewer=fixture({grant:true});
 assert.equal((await viewer.post(b)).status,403);
 assert.equal(viewer.calls.length,0);
 const f=fixture({grant:true,manage:true});
 for(const patch of [{status:'ACTIVE'},{setId:'999'},{campaignId:'999'},{accountId:'999'},{adId:'456'}]){
  assert.ok((await f.post({...b,...patch})).status>=400);
 }
 assert.equal(f.calls.filter(c=>c.method==='POST').length,0);
 assert.equal((await f.post(b)).status,200);
 assert.deepEqual(f.calls.filter(c=>c.method==='POST').map(c=>[c.path,c.params.status]),[['987','PAUSED']]);
 assert.equal(f.calls.at(-1)?.path,'987');
 assert.equal((await f.post(b)).status,409);
});
test('preview requires account grant and checks ownership before returning media',async()=>{
 const b={action:'previewAd',accountId:'123',adId:'987'};
 const denied=fixture();
 assert.equal((await denied.post(b)).status,403);assert.equal(denied.calls.length,0);
 const f=fixture({grant:true});
 assert.equal((await f.post({...b,accountId:'999'})).status,403);
 assert.equal((await f.post(b)).status,200);
 assert.ok(f.calls.every(c=>c.method!=='POST'));
});
