import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('ad reporting uses one workspace and legacy overview redirects',()=>{
 const tabs=read('src/components/reports/WorkspaceTabs.tsx');
 for(const path of ['/ad-accounts','/ad-accounts/evaluation','/ad-accounts/rules','/launcher'])assert(tabs.includes(`href="${path}"`));
 assert.match(read('src/app/ad-accounts/overview/page.tsx'),/redirect\('\/ad-accounts\/evaluation'\)/);
 const evaluation=read('src/components/reports/EvaluationWorkspace.tsx');
 assert.match(evaluation,/MetaInsights/);assert.match(evaluation,/gửi yêu cầu đọc Meta riêng/);
 assert.match(evaluation,/{isAdmin&&<div/);assert.match(evaluation,/href="\/reports\/import"/);
});
test('Drive and Sheet workflow is consolidated and legacy route redirects',()=>{
 assert.match(read('src/app/creatives/page.tsx'),/Xem trước đồng bộ/);
 assert.match(read('src/app/creatives/sheet-preview/page.tsx'),/redirect\('\/creatives'\)/);
 assert.match(read('src/app/system/page.tsx'),/assets\?tab=system/);assert.match(read('src/app/users/page.tsx'),/assets\?tab=users/);
});
test('launcher has a direct entry and independent navigation while preserving operator access',()=>{
 const shell=read('src/components/AppShell.tsx');
 assert.match(shell,/pathname\.startsWith\('\/launcher'\)/);assert.match(shell,/canViewPage\(role, '\/actions'\)/);
 assert.match(shell,/href: "\/launcher"/);
 assert.match(read('src/app/launcher/page.tsx'),/aria-label="Tạo nhanh"/);
 assert.match(read('src/app/actions/page.tsx'),/ActionCenter/);
 assert.match(read('src/app/page.tsx'),/StoredMediaOverview/);
 assert.match(read('src/app/page.tsx'),/ActionCenter/);

});
