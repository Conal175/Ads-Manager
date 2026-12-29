import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {LauncherNavigation, launcherSteps} from '../src/components/launcher/LauncherNavigation';
import {PreflightAndNamingPanel} from '../src/components/launcher/PreflightAndNamingPanel';

test('all six sections remain navigable and validation is not claimed complete',()=>{
 const html=renderToStaticMarkup(<LauncherNavigation checks={[{id:'x',field:'pageMetaId',level:'error',title:'Thiếu Trang',detail:'Chọn Trang'}]} selected={3} onSelect={()=>{}}/>);
 assert.equal(launcherSteps.length,6); assert.match(html,/4\. Quảng cáo/); assert.match(html,/1 lỗi nội bộ/); assert.match(html,/Chưa xác minh/); assert.doesNotMatch(html,/Hoàn thành/); assert.match(html,/aria-current="step"/);
});
test('fix action appears on actionable errors, not Meta connection warning',()=>{
 const html=renderToStaticMarkup(<PreflightAndNamingPanel generatedCampaignName="" generatedAdsetName="" generatedAdName="" preflightChecks={[{id:'a',field:'pageMetaId',level:'error',title:'Thiếu',detail:'Chọn'},{id:'b',field:'status',level:'warning',title:'Chưa kết nối',detail:'Chưa xác minh'}]} canLaunch={false} translatedError={null} launching={false} launchSteps={[]} onFixField={()=>{}} onSaveDraft={()=>{}} onLaunchPaused={()=>{}}/>);
 assert.equal((html.match(/Sửa ngay/g)||[]).length,1);assert.match(html,/disabled=""/);
});
