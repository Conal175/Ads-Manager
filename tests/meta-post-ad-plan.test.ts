import {test} from 'node:test';import assert from 'node:assert/strict';
import {postAdStep,validatePostAdPlan,type PostAdPlan} from '../src/lib/meta-post-ad-plan';
import {sendPausedAdStep} from '../src/lib/meta-ad-create-transport';
const plan:PostAdPlan={accountId:'123',pageId:'456',postId:'789',campaignName:'Campaign',adsetName:'Group',adName:'Ad',dailyBudgetMinor:50000,country:'VN'};
test('builds only explicit paused post-ID traffic operations',()=>{
 assert.equal(validatePostAdPlan(plan),null);
 const campaign=postAdStep(plan,'campaign',{}),adset=postAdStep(plan,'adset',{campaign:'101'}),creative=postAdStep(plan,'creative',{}),ad=postAdStep(plan,'ad',{adset:'102',creative:'103'});
 assert.equal(campaign.params.status,'PAUSED');assert.equal(adset.params.status,'PAUSED');assert.equal(ad.params.status,'PAUSED');assert.equal(creative.params.object_story_id,'456_789');assert.equal(adset.params.daily_budget,'50000');assert.deepEqual(JSON.parse(ad.params.creative),{creative_id:'103'});assert.throws(()=>postAdStep(plan,'ad',{}));
 for(const invalid of [{...plan,accountId:'act_123'},{...plan,country:'Vietnam'},{...plan,dailyBudgetMinor:0},{...plan,adName:' \n'}])assert(validatePostAdPlan(invalid));
});
test('uses a header for token, sends once, returns only safe results',async()=>{
 const step=postAdStep(plan,'campaign',{});let n=0;
 const fake:typeof fetch=async(url,init)=>{n++;assert(!String(url).includes('secret'));assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer secret');assert.equal(new URLSearchParams(String(init?.body)).get('status'),'PAUSED');return Response.json({id:'111'});};
 assert.deepEqual(await sendPausedAdStep('secret','v24.0',step,fake),{status:'accepted',id:'111'});assert.equal(n,1);
 const rejected=await sendPausedAdStep('secret','v24.0',step,async()=>Response.json({error:{code:100,message:'secret',error_user_msg:'bad secret',fbtrace_id:'secret'}},{status:400}));assert.equal(rejected.status,'rejected');assert.equal(rejected.status==='rejected'&&rejected.code,100);assert(!JSON.stringify(rejected).includes('secret'));
 for(const fetcher of [async()=>{throw Error('timeout')},async()=>Response.json({error:{code:2}},{status:500}),async()=>Response.json({error:{code:4}},{status:429}),async()=>Response.json({success:true})])assert.equal((await sendPausedAdStep('secret','v24.0',step,fetcher)).status,'unknown');
 await assert.rejects(sendPausedAdStep('secret','v24.0',{...step,params:{...step.params,status:'ACTIVE'}},fake));
});
