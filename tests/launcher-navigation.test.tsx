import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {LauncherNavigation, launcherSteps, getStepStatus} from '../src/components/launcher/LauncherNavigation';
import {PreflightAndNamingPanel} from '../src/components/launcher/PreflightAndNamingPanel';

test('all six sections remain navigable and validation is not claimed complete',()=>{
 const html=renderToStaticMarkup(<LauncherNavigation checks={[{id:'x',field:'pageMetaId',level:'error',title:'Thiếu Trang',detail:'Chọn Trang'}]} selected={3} onSelect={()=>{}}/>);
 assert.equal(launcherSteps.length,6); assert.match(html,/4\. Quảng cáo/); assert.match(html,/Có lỗi \(1\)/); assert.match(html,/Chưa thiết lập/); assert.doesNotMatch(html,/✓ Hoàn thành thông tin cơ bản/); assert.match(html,/aria-current="step"/);
});
test('fix action appears on actionable errors, not Meta connection warning',()=>{
 const html=renderToStaticMarkup(<PreflightAndNamingPanel generatedCampaignName="" generatedAdsetName="" generatedAdName="" preflightChecks={[{id:'a',field:'pageMetaId',level:'error',title:'Thiếu',detail:'Chọn'},{id:'b',field:'status',level:'warning',title:'Chưa kết nối',detail:'Chưa xác minh'}]} canLaunch={false} translatedError={null} launching={false} launchSteps={[]} onFixField={()=>{}} onSaveDraft={()=>{}} onLaunchPaused={()=>{}}/>);
 assert.equal((html.match(/Sửa ngay/g)||[]).length,1);assert.doesNotMatch(html,/Lưu bản nháp|Chưa hỗ trợ đẩy lên Meta/);
});

test('step status is conservative and prioritizes errors',()=>{
 assert.equal(getStepStatus({visited:false,complete:false,errors:0,warnings:0}),'empty');
 assert.equal(getStepStatus({visited:true,complete:false,errors:0,warnings:0}),'progress');
 assert.equal(getStepStatus({visited:true,complete:true,errors:0,warnings:0}),'complete');
 assert.equal(getStepStatus({visited:true,complete:true,errors:0,warnings:1}),'warning');
 assert.equal(getStepStatus({visited:true,complete:true,errors:1,warnings:1}),'error');
});

test('advanced validation follows visible flow and preserves unverified status',async()=>{
 const {getAdvancedDraftIssues}=await import('../src/components/launcher/AdvancedAdSettings');
 const {emptyLauncherSettings}=await import('../src/lib/launcher-settings');
 const settings={...emptyLauncherSettings(),ageMin:'12',destinationUrl:'not a url'};
 assert.ok(getAdvancedDraftIssues(settings,'flow1_drive','OUTCOME_TRAFFIC').some(i=>i.field==='ageMin'));
 assert.ok(getAdvancedDraftIssues(settings,'flow1_drive','OUTCOME_TRAFFIC').some(i=>i.field==='destinationUrl'));
 assert.ok(!getAdvancedDraftIssues({...settings,destinationType:'messaging'},'flow1_drive','OUTCOME_ENGAGEMENT').some(i=>i.field==='destinationUrl'));
});

test('only the current step is in progress, even when it has a warning',()=>{
 const html=renderToStaticMarkup(<LauncherNavigation checks={[{id:'x',field:'status',level:'warning',title:'Check',detail:'Check'}]} visited={[0,1,2,3,4,5]} selected={5} onSelect={()=>{}}/>);
 assert.equal(html.split('Đang thực hiện').length,2);
 assert.match(html,/6\. Kiểm tra và đăng<\/span><span[^>]*>● Đang thực hiện · Cảnh báo/);
});
