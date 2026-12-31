import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sendUnderPausedCampaign} from '../src/lib/meta-ad-create-transport';
import {targetWithPlacement,placementError} from '../src/lib/launcher-placement';
import {quickDefaults} from '../src/lib/launcher-quick';
import {sheetNames,todayCode} from '../src/lib/board-names';
import type {Entry} from '../src/lib/launcher-board';
test('only paused parent in correct account permits active children',async()=>{
 const calls:string[]=[];
 const send:typeof fetch=async(_,i)=>{calls.push(new URLSearchParams(String(i?.body)).get('status')!);return Response.json({id:'456'})};
 const group={stage:'adset' as const,path:'act_12/adsets',params:{campaign_id:'34',status:'PAUSED'}};
 const ad={stage:'ad' as const,path:'act_12/ads',params:{adset_id:'56',status:'PAUSED'}};
 for(const step of [group,ad]){
  for(const parent of [{status:'ACTIVE',account_id:'12'},{status:'PAUSED',account_id:'13'},{}]){
   await assert.rejects(sendUnderPausedCampaign('test','v24.0',step,'12','34',async id=>id==='56'?{campaign_id:'34',account_id:'12',status:'ACTIVE'}:parent,send));
  }
  await assert.rejects(sendUnderPausedCampaign('test','v24.0',step,'12','34',async()=>{throw Error('timeout')},send));
  await sendUnderPausedCampaign('test','v24.0',step,'12','34',async id=>id==='56'?{campaign_id:'34',account_id:'12',status:'ACTIVE'}:{account_id:'12',status:'PAUSED'},send);
 }
 assert.deepEqual(calls,['ACTIVE','ACTIVE']);
 await assert.rejects(sendUnderPausedCampaign('test','v24.0',{path:'act_12/campaigns',stage:'campaign',params:{status:'ACTIVE'}},'12',undefined,async()=>({}),send));
});
test('custom placements replace conflicting saved audience networks',()=>{
 const s={...quickDefaults(),placements:'instagram:reels,facebook:feed'};
 assert.equal(placementError(s),'');
 assert.deepEqual(targetWithPlacement({messenger_positions:['story']},s),{publisher_platforms:['instagram','facebook'],instagram_positions:['reels'],facebook_positions:['feed'],device_platforms:['mobile']});
});
test('sheet numbering applies across groups and strips only final extension',()=>{
 const p={productCode:'Gi',objective:'OUTCOME_ENGAGEMENT',creativeId:1,metaResources:[],advancedSettings:{...quickDefaults(),structure:'113',regionLabel:'Tỉnh',ageLabel:'35-65'}};
 const value=sheetNames(['x','y'].map(group=>({p,campaign:'a',group} as unknown as Entry)),{a:'C30'},[{id:1,creativeCode:'M204',fileName:'M204_KB2 3.12 H1.mp4',driveFileId:'file',mediaType:'video'} as never])[1].p;
 assert.equal(value.generatedCampaignName,todayCode()+'_MESS_Gi_113_C30');
 assert.equal(value.generatedAdsetName,'C30.2_Broad_35-65_Tỉnh');
 assert.equal(value.generatedAdName,'GI_M204_KB2 3.12 H1_VID');
});
