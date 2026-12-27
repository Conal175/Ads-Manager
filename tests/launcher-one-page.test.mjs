import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('all three sources and stage links stay in the same draft builder',()=>{
 const page=readFileSync('src/app/launcher/page.tsx','utf8'),form=readFileSync('src/components/launcher/LauncherFormSection.tsx','utf8'),advanced=readFileSync('src/components/launcher/AdvancedAdSettings.tsx','utf8');
 for(const id of ['ad-source','ad-campaign','ad-group','ad-content','ad-review'])assert(page.includes(`'${id}'`),id);
 for(const flow of ['flow1_drive','flow2_post_id','flow3_video_id'])assert(form.includes(flow),flow);
 assert(form.includes('aria-pressed={active}'));assert(form.includes('thông tin chung vẫn được giữ'));assert(advanced.includes("'ad-campaign'"));assert(advanced.includes("'ad-group'"));assert(page.includes('id="ad-review"'));
 assert(readFileSync('src/components/launcher/PreflightAndNamingPanel.tsx','utf8').includes('disabled={true}'));
});
