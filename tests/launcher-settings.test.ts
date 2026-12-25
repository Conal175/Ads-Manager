import {test} from 'node:test';
import assert from 'node:assert/strict';
import {launcherFields,emptyLauncherSettings,restoreLauncherSettings} from '../src/lib/launcher-settings';
import {restoreLauncherDraft} from '../src/lib/launcher-draft';

test('all planning fields are uniquely keyed and restore with no implicit values',()=>{
 assert.equal(new Set(launcherFields.map(f=>f.key)).size,launcherFields.length);
 const empty=emptyLauncherSettings();assert(launcherFields.every(f=>empty[f.key]===''));
 assert.deepEqual(restoreLauncherSettings(null),empty);
 const restored=restoreLauncherSettings({locations:'Hà Nội',ageMin:'20',excludedAudiences:'999',campaignMode:'existing',unknown:'ignored',pixelOrDatasetId:123});
 assert.equal(restored.locations,'Hà Nội');assert.equal(restored.ageMin,'20');assert.equal(restored.pixelOrDatasetId,'');assert(!('unknown' in restored));
});
test('all three flows save and restore advanced settings; older drafts reset them',()=>{
 const config={...emptyLauncherSettings(),campaignId:'123',destinationUrl:'https://example.com',ageMax:'45'};
 for(const flow of ['flow1_drive','flow2_post_id','flow3_video_id'])assert.deepEqual(restoreLauncherDraft(flow,{advancedSettings:config}).advancedSettings,config);
 assert.deepEqual(restoreLauncherDraft('flow2_post_id',{}).advancedSettings,emptyLauncherSettings());
});
test('a selected campaign retains its source account in drafts, while old drafts stay unverified',()=>{
 const s=restoreLauncherSettings({campaignMode:'existing',campaignId:'123',campaignAccountId:'456'});assert.equal(s.campaignAccountId,'456');assert.equal(restoreLauncherSettings({campaignId:'123'}).campaignAccountId,'');
});
