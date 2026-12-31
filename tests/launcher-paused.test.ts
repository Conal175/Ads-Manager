import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makePlan,pausedStep} from '../src/lib/paused-plan';
import {quickDefaults} from '../src/lib/launcher-quick';
import {parseResources,scopedResources} from '../src/lib/launcher-resources';
const b={pageMetaId:'56',objective:'OUTCOME_SALES',dailyBudget:200000,generatedAdName:'Ad',generatedAdsetName:'Set',generatedCampaignName:'Camp',ctaType:'SHOP_NOW',flowType:'flow3_video_id',primaryText:'Test',advancedSettings:{...quickDefaults(true),metaVideoId:'77',videoAccount:'123',pixelOrDatasetId:'789',destinationUrl:'https://example.com',trackingUrl:'utm_medium=paid'}};
const plan=(data:Record<string,unknown>,greeting='')=>makePlan(data,'123',300000,null,'https://example.com/thumb',greeting);
const ids={campaign:'1',adset:'2',creative:'3'};
test('website sales with ABO, pixel, tracked video and no activation',()=>{
 const p=plan({...b,status:'ACTIVE'});
 for(const stage of ['campaign','adset','ad'] as const)assert.equal(pausedStep(p,stage,ids).params.status,'PAUSED');
 assert.equal(pausedStep(p,'campaign',ids).params.objective,'OUTCOME_SALES');
 const group=pausedStep(p,'adset',ids).params;
 assert.deepEqual(JSON.parse(group.promoted_object),{pixel_id:'789',custom_event_type:'PURCHASE'});
 assert.equal(group.daily_budget,'200000');
 assert.equal(group.optimization_goal,'OFFSITE_CONVERSIONS');
 const creative=pausedStep(p,'creative',ids).params;
 assert.equal(creative.url_tags,'utm_medium=paid');
 assert.equal(JSON.parse(creative.object_story_spec).video_data.call_to_action.value.link,'https://example.com');
 assert.equal(creative.object_story_id,undefined);
});
test('CBO messenger uses one budget, Page and correct greeting',()=>{
 const p=plan({...b,objective:'OUTCOME_ENGAGEMENT',ctaType:'SEND_MESSAGE',advancedSettings:{...quickDefaults(),metaVideoId:'44',videoAccount:'123',budgetLevel:'campaign',budgetAmount:'150000'}},'Hello');
 assert.equal(pausedStep(p,'campaign',ids).params.daily_budget,'150000');
 const g=pausedStep(p,'adset',ids).params;
 assert.equal(g.daily_budget,undefined);
 assert.equal(g.destination_type,'MESSENGER');
 assert.deepEqual(JSON.parse(g.promoted_object),{page_id:'56'});
 assert.equal(JSON.parse(pausedStep(p,'creative',ids).params.object_story_spec).video_data.page_welcome_message,'Hello');
});
test('reject unsupported overrides, bad URL, missing pixel and excessive budget',()=>{
 for(const delta of [{destinationUrl:'javascript:void(0)'},{conversionEvent:'bad'},{pixelOrDatasetId:''},{startTime:'2027-02-01'},{campaignMode:'existing'},{trackingUrl:'?invalid'}])assert.throws(()=>plan({...b,advancedSettings:{...b.advancedSettings,...delta}}));
 assert.throws(()=>plan({...b,dailyBudget:400000}));
 assert.throws(()=>plan({...b,flowType:'flow2_post_id',effectiveObjectStoryId:'12_77'}));
 const post=plan({...b,flowType:'flow2_post_id',effectiveObjectStoryId:'56_77'});
 assert.equal(pausedStep(post,'creative',ids).params.object_story_id,'56_77');
});
test('read template JSON from previous video ad and bind source to account and Page',()=>{
 const rows=[{id:'44',effective_object_story_id:'56_7',object_story_spec:JSON.stringify({video_data:{page_welcome_message:{message:{text:'Hi'}}}})}];
 const item=parseResources(rows,'greetings','123','56')[0];
 assert.equal(JSON.parse(item.text).message.text,'Hi');
 assert.deepEqual(parseResources(rows,'greetings','123','99'),[]);
 assert.equal(scopedResources([{...item,adId:'111'}],['123'],'56',true)[0].adId,'111');
 assert.equal(parseResources([{flow_id:'1',flow_name:'Hi'}],'flows','','56')[0].name,'Hi');
});
test('partner flow ID travels on Messenger creative only, all delivery stages stay paused',()=>{
 const p=plan({...b,objective:'OUTCOME_ENGAGEMENT',ctaType:'SEND_MESSAGE',advancedSettings:{...quickDefaults(),metaVideoId:'44',videoAccount:'123',budgetLevel:'campaign',budgetAmount:'150000'}});
 p.flowId='53';
 const creative=pausedStep(p,'creative',ids).params;
 assert.equal(JSON.parse(creative.asset_feed_spec).additional_data.partner_app_welcome_message_flow_id,'53');
 for(const stage of ['campaign','adset','ad'] as const)assert.equal(pausedStep(p,stage,ids).params.status,'PAUSED');
 assert.throws(()=>pausedStep({...p,mode:'sales'},'creative',ids));
});
test('greetings stay bound to account and page across multi-account batches',()=>{
 const source=['123','456'].map(account=>({kind:'greetings',account,id:'44',name:'Hi',page:'56',text:'hello'}));
 const rows=scopedResources([...source,source[0]],['123','456'],'56',true);
 assert.equal(rows.length,2);
 assert.deepEqual(scopedResources(rows,['456'],'56',true).map(x=>x.account),['456']);
 assert.equal(scopedResources(rows,['123','456'],'99',true).length,0);
 assert.equal(scopedResources(rows,['123','456'],'56',false).length,0);
});
import {sendPausedAdStep} from '../src/lib/meta-ad-create-transport';
import {websiteTags} from '../src/lib/launcher-utm';
test('auto UTM survives form encoding and is sent only with creative', async()=>{
 const s={...b.advancedSettings,trackingUrl:'',destinationUrl:'https://example.com/?utm_source=kept'};
 const p=plan({...b,advancedSettings:s,productCode:'GI Joint',mediaCode:'M204&A'});
 assert.equal(p.tags,websiteTags(s,'GI Joint','M204&A'));
 assert.equal(p.tags,'utm_medium=paid_social&utm_campaign={{campaign.id}}&utm_term={{adset.id}}&utm_content={{ad.id}}&product=GI%20Joint&media_code=M204%26A');
 for(const stage of ['campaign','adset','ad'] as const)assert.equal(pausedStep(p,stage,ids).params.url_tags,undefined);
 let posted='';
 await sendPausedAdStep('test','v24.0',pausedStep(p,'creative',ids),async(_,init)=>{
  posted=new URLSearchParams(String(init?.body)).get('url_tags')||'';
  return Response.json({id:'123'});
 });
 assert.equal(posted,p.tags);
});
test('UTM respects manual, off, and Messenger',()=>{
 assert.equal(plan({...b,advancedSettings:{...b.advancedSettings,utmMode:'off'}}).tags,'');
 assert.equal(websiteTags({...b.advancedSettings,trackingUrl:'utm_source=one&utm_source=two'},'GI','M204'),'utm_source=one');
 assert.equal(websiteTags(quickDefaults(),'GI','M204'),'');
});
test('quick messenger sends mobile Facebook only and preserves multiline copy',()=>{
 const primaryText='Үе мөч\n💬 GI';
 const p=plan({...b,primaryText,objective:'OUTCOME_ENGAGEMENT',ctaType:'SEND_MESSAGE',advancedSettings:{...quickDefaults(),metaVideoId:'44',videoAccount:'123'}});
 const target=JSON.parse(pausedStep(p,'adset',ids).params.targeting);
 assert.deepEqual(target.publisher_platforms,['facebook']);
 assert.deepEqual(target.device_platforms,['mobile']);
 assert.equal(JSON.parse(pausedStep(p,'creative',ids).params.object_story_spec).video_data.message,primaryText);
});
