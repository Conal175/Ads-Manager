import {test} from 'node:test';
import assert from 'node:assert/strict';
import {restoreLauncherDraft} from '../src/lib/launcher-draft';
import {runPreflightChecks} from '../src/lib/meta-errors';

const payload={productCode:'SP01',objective:'MESSAGES',adAccountMetaId:'101',adAccountIds:['101','102'],pageMetaId:'456',creativeId:2,effectiveObjectStoryId:'456_789',targetPresetCodes:['T1','T2'],messagePresetCode:'MSG',copyVersion:'B',primaryText:'Nội dung',headline:'Tiêu đề',ctaType:'SEND_MESSAGE',dailyBudget:100000};
test('all three draft flows restore their own saved fields',()=>{
 for(const flow of ['flow1_drive','flow2_post_id','flow3_video_id']){
  const d=restoreLauncherDraft(flow,payload);assert.equal(d.flowType,flow);assert.equal(d.creativeId,'2');assert.deepEqual(d.adAccountIds,['101','102']);assert.deepEqual(d.targetPresetCodes,['T1','T2']);assert.equal(d.effectiveObjectStoryId,'456_789');assert.equal(d.primaryText,'Nội dung');assert.equal(d.headline,'Tiêu đề');assert.equal(d.dailyBudget,100000);
 }
});
test('old or incomplete drafts reset missing values instead of keeping another draft',()=>{
 const d=restoreLauncherDraft('flow3_video_id',{creativeId:null,adAccountIds:['101',5],dailyBudget:'invalid'});
 assert.equal(d.flowType,'flow3_video_id');assert.equal(d.creativeId,'');assert.equal(d.productCode,'');assert.equal(d.effectiveObjectStoryId,'');assert.equal(d.ctaType,'');assert.deepEqual(d.adAccountIds,['101']);assert.equal(d.dailyBudget,0);
 assert.equal(restoreLauncherDraft('unknown',null).flowType,'flow1_drive');
});
test('preflight for each flow uses stored information and never claims Meta is connected',()=>{
 const d=restoreLauncherDraft('flow1_drive',payload);
 const base={flowType:d.flowType,objective:d.objective,dailyBudget:d.dailyBudget,dailyBudgetSafetyCap:200000,adAccountMetaId:d.adAccountMetaId,adAccountIds:d.adAccountIds,accountStatuses:[{id:'101',status:1},{id:'102',status:1}],pageMetaId:d.pageMetaId,ctaType:d.ctaType,productCode:d.productCode,targetPresetCodes:d.targetPresetCodes,hasCreative:true,creativeFileSizeMb:20};
 for(const extra of [{flowType:'flow1_drive' as const},{flowType:'flow2_post_id' as const,effectiveObjectStoryId:d.effectiveObjectStoryId},{flowType:'flow3_video_id' as const,hasCachedVideo:true}]){
  const result=runPreflightChecks({...base,...extra});assert(result.checks.some(c=>c.id==='not_connected'));assert(result.checks.every(c=>c.level!=='error'));
 }
});
test('saved drafts retain inactive source inputs but active copy edits take priority',()=>{
 const post=restoreLauncherDraft('flow2_post_id',{...payload,effectiveObjectStoryId:'456_new',headline:'',primaryText:'',creativeId:undefined,inactiveSourceInputs:{creativeId:'12',copyVersion:'C',headline:'Tiêu đề đã ẩn',primaryText:'Nội dung đã ẩn',singleAccountId:'900'}});
 assert.equal(post.effectiveObjectStoryId,'456_new');assert.equal(post.creativeId,'12');assert.equal(post.headline,'Tiêu đề đã ẩn');assert.equal(post.adAccountMetaId,'900');
 const video=restoreLauncherDraft('flow1_drive',{...payload,headline:'Nội dung sửa trong bản sao',inactiveSourceInputs:{effectiveObjectStoryId:'456_222',multiAccountIds:['101','102']}});
 assert.equal(video.headline,'Nội dung sửa trong bản sao');assert.equal(video.effectiveObjectStoryId,'456_222');assert.deepEqual(video.adAccountIds,['101','102']);
});
test('an unavailable video selection survives a draft without being treated as validated',()=>{
 const d=restoreLauncherDraft('flow3_video_id',{...payload,creativeId:undefined,inactiveSourceInputs:{unverifiedCreativeId:'42'}});
 assert.equal(d.creativeId,'42');
 const copy=restoreLauncherDraft('flow3_video_id',{...payload,creativeId:9,inactiveSourceInputs:{unverifiedCreativeId:'42'}});
 assert.equal(copy.creativeId,'9');
});
