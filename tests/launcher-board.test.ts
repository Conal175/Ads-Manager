import {test} from 'node:test';
import assert from 'node:assert/strict';
import {distribute,duplicate,totals,changeScope,type Draft} from '../src/lib/launcher-board';
import {quickDefaults} from '../src/lib/launcher-quick';
import {parents,chainKeys} from '../src/lib/launcher-chain';
import {makePlan} from '../src/lib/paused-plan';
import type {CreativeDTO} from '../src/types/domain';
const base:Draft={flowType:'flow3_video_id',objective:'OUTCOME_ENGAGEMENT',advancedSettings:{...quickDefaults(),metaVideoId:'456'},productCode:'GI',pageMetaId:'789',adAccountIds:['123'],metaResources:[],dailyBudget:100000,generatedCampaignName:'Camp',generatedAdsetName:'Set',generatedAdName:'Ad',primaryText:'Message',headline:'',effectiveObjectStoryId:'',ctaType:'SEND_MESSAGE'};
const media=Array.from({length:5},(_,i)=>({id:i+1,creativeCode:'M'+i} as CreativeDTO));
test('multiple accounts, cross product, ABO, no stale Meta video',()=>{
 const rows=distribute({...base,adAccountIds:['123','456']},media,['1','2','3'],true,5,3);
 assert.deepEqual(totals(rows),{campaigns:2,groups:6,budget:600000,unknown:0});
 assert.equal(rows.length,30);assert.equal(new Set(rows.map(r=>r.item)).size,30);
 assert.ok(rows.every(r=>!r.p.advancedSettings.metaVideoId&&r.p.adAccountIds.length===1));
});
test('CBO only counted once, scoped edits and duplicate IDs',()=>{
 const rows=distribute({...base,advancedSettings:{...base.advancedSettings,budgetLevel:'campaign',budgetAmount:'200000'}},media,[],false,2,3);
 assert.equal(totals(rows).budget,200000);
 const copy=duplicate(rows,'campaign');
 assert.equal(totals([...rows,...copy]).groups,6);
 const changed=changeScope(rows,'item',rows[0].item,{...base,primaryText:'New'});
 assert.equal(changed[1].p.primaryText,'Message');assert.equal(changed[0].p.primaryText,'New');
 assert.throws(()=>changeScope(rows,'campaign',rows[0].campaign,{...base,adAccountIds:['999']}));
});
test('do not repeat a completed item or attach a changed target',()=>{
 const rows=distribute(base,media,[],false,2,4);
 const plan=makePlan(base,'123',1000000,null,'https://example.org/thumb','');
 const stored=[{plan:{...plan,batch:chainKeys(rows[0])},campaign_id:'123',adset_id:'456'}];
 assert.throws(()=>parents(stored[0].plan,stored));
 const next={...plan,batch:chainKeys(rows[1])};
 assert.deepEqual(parents(next,stored),{campaign:'123',adset:'456'});
 assert.throws(()=>parents({...next,target:{}},stored));
 assert.equal(parents({...plan,batch:chainKeys(rows[2])},stored).adset,undefined);
});
import {distinctNames} from '../src/lib/launcher-board';
import {personalTemplate} from '../src/lib/personal-template';
test('new names do not collide with earlier campaigns and remain common to children',()=>{
 const initial=distribute(base,[],[],false,1,1);
 const list=distinctNames(initial,distribute(base,media,[],false,5,1));
 assert.equal(list[1].p.generatedCampaignName,'Camp_2');assert.equal(list[5].p.generatedCampaignName,'Camp_2');
});
test('only explicit content templates retain the copy',()=>{
 assert.equal(personalTemplate(base).primaryText,undefined);
 assert.equal(personalTemplate({...base,templateScope:'item'}).primaryText,'Message');
});
import {websiteTags} from '../src/lib/launcher-utm';
test('batch tags follow each selected creative across copy variants',()=>{
 const rows=distribute({...base,advancedSettings:quickDefaults(true)},media.slice(0,2),['a','b'],true,5,1);
 assert.deepEqual(rows.map(({p})=>new URLSearchParams(websiteTags(p.advancedSettings,p.productCode,p.mediaCode)).get('media_code')),['M0','M0','M1','M1']);
});
