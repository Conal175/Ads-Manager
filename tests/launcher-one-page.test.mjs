import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('three sources stay on one page with source-specific inputs and separate confirmation',()=>{
 const page=readFileSync('src/app/launcher/page.tsx','utf8'),form=readFileSync('src/components/launcher/LauncherFormSection.tsx','utf8'),advanced=readFileSync('src/components/launcher/AdvancedAdSettings.tsx','utf8');
 for(const flow of ['flow1_drive','flow2_post_id','flow3_video_id'])assert(form.includes(flow),flow);
 assert(form.includes('aria-pressed={active}'));assert(form.includes('thông tin chung vẫn được giữ'));assert(form.includes('sourcesPanel'));assert(advanced.includes('Kiểm tra thiết lập nâng cao'));assert(page.includes('id="ad-review"'));
 assert(page.includes('<LaunchBoard'));assert(readFileSync('src/components/launcher/LaunchBoard.tsx','utf8').includes("modal==='Kiểm tra trước khi tạo'?<BatchReview"));assert(readFileSync('src/components/launcher/BatchReview.tsx','utf8').includes('window.confirm'));
});
test('irrelevant data is omitted from submitted draft while source-specific inputs remain separated',()=>{
 const page=readFileSync('src/app/launcher/page.tsx','utf8'),form=readFileSync('src/components/launcher/LauncherFormSection.tsx','utf8');
 assert(page.includes('creativeId: effectiveCreativeId ? Number(effectiveCreativeId)'));assert(page.includes("flowType === 'flow2_post_id' ? ''"));assert(page.includes('effectiveObjectStoryId: flowType === "flow2_post_id"'));assert(page.includes('messagePresetCode,'));
 assert(form.includes('advancedSettings?.destinationType === "messaging"')); assert(form.includes('videoReadyForAccounts(c.mediaCache,multiAccountIds)'));assert(form.includes("c.mediaType.toLowerCase() === 'video'"));
});
test('navigation switches the visible editor without automatically creating server drafts',()=>{
 const page=readFileSync('src/app/launcher/page.tsx','utf8'),form=readFileSync('src/components/launcher/LauncherFormSection.tsx','utf8');
 assert(page.includes('<LauncherFormSection activeStep={selectedStep}'));
 assert(page.includes('hidden={selectedStep !== 5}'));
 assert(page.includes('beforeunload'));
 assert(page.includes('Đang tự lưu lên máy chủ'));
 assert(form.includes('hidden={props.activeStep !== undefined'));
});
