import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NextRequest} from 'next/server';
import {createAdManagementHandler} from '../src/lib/meta-ad-management-handler';
import {applyStates,deliveryLabel,target} from '../src/lib/live-delivery';
import {reportLine} from '../src/lib/meta-report';
process.env.META_READ_ACCESS_TOKEN='mock';
const row=reportLine({account_id:'1',campaign_id:'2',adset_id:'3',ad_id:'4',configured:'ACTIVE',delivery:'ACTIVE',setStatus:'ACTIVE',setDelivery:'ACTIVE',adStatus:'ACTIVE',adDelivery:'ACTIVE'});
function mock(edit=true,audit=true,verify=true){
 const writes:string[]=[],log:string[]=[];
 const state:Record<string,string>={'2':'ACTIVE','3':'ACTIVE','4':'ACTIVE'};
 const graphAds=async(_:string,v:string,path:string,p:Record<string,string>,method:string)=>{
  if(method==='POST'){writes.push(path);if(verify)state[path]=p.status;return {success:true}}
  const entity=(id:string)=>({id,account_id:'1',status:state[id],effective_status:state[id],...id==='2'?{objective:'OUTCOME_SALES'}:id==='3'?{campaign_id:'2',optimization_goal:'CONVERSATIONS'}:{campaign_id:'2',adset_id:'3'}});
  if(path==='act_1/ads')return {data:[{...entity('4'),campaign:entity('2'),adset:entity('3')}]};
  return entity(path);
 };
 const deps={graphAds,sameOrigin:async()=>true,authClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'u'}}})}}),resolveIdentity:async()=>({authenticated:true,role:'operator'}),pool:{query:async(sql:string,args:unknown[])=>{
  if(sql.includes('select can_manage'))return {rows:[{can_manage:edit}]};
  if(sql.startsWith('insert into public.meta_ad_change_log')){log.push('pending');return {rows:audit?[{id:'88'}]:[]}}
  if(sql.startsWith('update public.meta_ad_change_log'))log.push(String(args[1]));
  return {rows:[]}
 }}};
 const handler=createAdManagementHandler(deps as unknown as Parameters<typeof createAdManagementHandler>[0]);
 return {writes,log,post:(body:object)=>handler(new NextRequest('https://app.test/api/meta/ad-management',{method:'POST',body:JSON.stringify(body)}))};
}
const change=(level:number)=>({...target(row,level),action:'changeDelivery',status:'PAUSED'});
test('batch reads deliver three levels without writes and parent stop preserves child settings',async()=>{
 const f=mock(false),r=await f.post({accountId:'1',action:'deliveryBatch',ids:['4']});
 const data=await r.json();assert.equal(data.canEdit,false);assert.equal(Object.keys(data.states).length,3);assert.deepEqual(f.writes,[]);
 const stopped=applyStates(row,{'1:1:3':{status:'PAUSED',effective:'PAUSED',at:1}});
 assert.equal(stopped.adStatus,'ACTIVE');assert.equal(deliveryLabel(stopped,2),'Dừng theo nhóm');
});
test('all levels independently verify pause, stale conflict, activation and history',async()=>{
 for(const level of [0,1,2]){
  const f=mock(),body=change(level);
  assert.equal((await f.post(body)).status,200);
  assert.equal((await f.post(body)).status,409);
  assert.equal((await f.post({...body,status:'ACTIVE',expectedStatus:'PAUSED'})).status,200);
  assert.deepEqual(f.writes,[body.id,body.id]);assert.deepEqual(f.log,['pending','confirmed','pending','confirmed']);
 }
});
test('permissions, type, ancestry, audit failure and unconfirmed change',async()=>{
 const f=mock(),viewer=mock(false),broken=mock(true,false),unknown=mock(true,true,false);
 assert.equal((await viewer.post(change(1))).status,403);
 assert.equal((await f.post({...change(2),campaignId:'888'})).status,403);
 assert.equal((await f.post({...change(1),setId:'4',id:'4'})).status,403);
 assert.equal((await broken.post(change(0))).status,500);
 assert.deepEqual([...f.writes,...viewer.writes,...broken.writes],[]);
 assert.equal((await unknown.post(change(0))).status,502);assert.deepEqual(unknown.log,['pending','unknown']);
});
