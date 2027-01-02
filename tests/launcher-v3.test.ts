import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makePlan,pausedStep} from '../src/lib/paused-plan';
import {quickDefaults} from '../src/lib/launcher-quick';
import {ctas,setupProblem} from '../src/lib/launcher-options';
import {parseResources} from '../src/lib/launcher-resources';
const ids={campaign:'1',adset:'2',creative:'3'};
const build=(objective:string,destinationType:string,optimization:string,extra={})=>makePlan({
 objective,ctaType:ctas(destinationType,objective)[0],pageMetaId:'99',dailyBudget:50000,
 generatedCampaignName:'C',generatedAdsetName:'G',generatedAdName:'A',flowType:'flow3_video_id',primaryText:'GI',
 advancedSettings:{...quickDefaults(),destinationType,optimization,placementMode:'manual',devices:'mobile',placements:'feed,story',metaVideoId:'223',pixelOrDatasetId:'888',conversionEvent:'Purchase',destinationUrl:'https://example.com',formId:'32',appId:'43',storeUrl:'https://play.google.com/store/apps/details?id=example',...extra}
},'12',100000,{geo_locations:{countries:['MN']},publisher_platforms:['instagram'],instagram_positions:['story']},'https://example.com/t','');
for(const [o,d,label,goal] of [
 ['OUTCOME_AWARENESS','on_ad','Tiếp cận','REACH'],
 ['OUTCOME_TRAFFIC','website','Lượt xem trang đích','LANDING_PAGE_VIEWS'],
 ['OUTCOME_LEADS','instant_form','Khách hàng tiềm năng','LEAD_GENERATION'],
 ['OUTCOME_APP_PROMOTION','app','Cài đặt ứng dụng','APP_INSTALLS'],
 ['OUTCOME_ENGAGEMENT','messaging','Cuộc trò chuyện','CONVERSATIONS'],
 ['OUTCOME_SALES','website','Lượt chuyển đổi','OFFSITE_CONVERSIONS'],
 ['OUTCOME_SALES','messaging','Lượt mua qua tin nhắn','OFFSITE_CONVERSIONS']
])test(o+' · '+label,()=>{
 const p=build(o,d,label);
 for(const stage of ['campaign','adset','ad'] as const)assert.equal(pausedStep(p,stage,ids).params.status,'PAUSED');
 assert.equal(pausedStep(p,'campaign',ids).params.objective,o);
 const g=pausedStep(p,'adset',ids).params;
 assert.equal(g.optimization_goal,goal);
 assert.deepEqual(JSON.parse(g.targeting),{geo_locations:{countries:['MN']},publisher_platforms:['facebook'],device_platforms:['mobile'],facebook_positions:['feed','story']});
 if(d!=='website')assert.equal(p.tags,'');
 if(d==='instant_form')assert.equal(JSON.parse(pausedStep(p,'creative',ids).params.object_story_spec).video_data.call_to_action.value.lead_gen_form_id,'32');
});
test('no silent objective substitution, no invalid placements, no cross-account images',()=>{
 assert.throws(()=>build('OUTCOME_SALES','messaging','Giá trị mua qua tin nhắn'));
 assert.throws(()=>build('OUTCOME_LEADS','instant_form','Khách hàng tiềm năng',{formId:''}));
 assert.throws(()=>build('OUTCOME_AWARENESS','on_ad','Tiếp cận',{placements:'unknown_platform'}));
 assert.throws(()=>build('OUTCOME_SALES','website','Lượt chuyển đổi',{imageHashes:'a'.repeat(32),imageAccount:'72',creativeFormat:'image'}));
 assert.equal(setupProblem('OUTCOME_SALES',quickDefaults()),'');
 assert.ok(setupProblem('OUTCOME_AWARENESS',quickDefaults()));
});
test('carousel preserves card order, frequency stays with reach only',()=>{
 const hashes=['a'.repeat(32),'b'.repeat(32)];
 const p=build('OUTCOME_SALES','website','Lượt chuyển đổi',{imageHashes:hashes.join(','),imageAccount:'12',creativeFormat:'carousel'});
 const spec=JSON.parse(pausedStep(p,'creative',ids).params.object_story_spec);
 assert.deepEqual(spec.link_data.child_attachments.map((x:{image_hash:string})=>x.image_hash),hashes);
 const reach=build('OUTCOME_AWARENESS','on_ad','Tiếp cận',{frequencyCount:'2',frequencyDays:'7'});
 assert.equal(JSON.parse(pausedStep(reach,'adset',ids).params.frequency_control_specs)[0].interval_days,7);
 assert.throws(()=>build('OUTCOME_AWARENESS','on_ad','ThruPlay',{frequencyCount:'2',frequencyDays:'7'}));
});
test('active Page forms and welcome messages remain scoped',()=>{
 assert.equal(parseResources([{id:'1',status:'ARCHIVED'},{id:'2',status:'ACTIVE'}],'forms','','88').length,1);
 assert.equal(parseResources([{flow_id:'4',welcome_message:{text:'Xin chào'}}],'flows','','88')[0].text,'Xin chào');
});
import {reportLine} from '../src/lib/meta-report';
test('report and evaluation use the correct event without summing aliases',()=>{
 const actions=[{action_type:'mobile_app_install',value:'2'},{action_type:'omni_app_install',value:'2'},{action_type:'offsite_conversion.fb_pixel_view_content',value:'5'}];
 assert.equal(reportLine({actions,optimization_goal:'APP_INSTALLS'}).results,2);
 assert.equal(reportLine({actions,custom_event_type:'CONTENT_VIEW'}).results,5);
 assert.equal(reportLine({actions,custom_event_type:'INITIATED_CHECKOUT'}).results,null);
});
