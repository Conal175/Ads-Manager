import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('ad reporting uses one workspace and legacy overview redirects',()=>{
 const tabs=read('src/components/reports/WorkspaceTabs.tsx');
 for(const path of ['/reports','/reports/import','/ad-accounts/evaluation'])assert(tabs.includes(path));
 assert.match(read('src/app/ad-accounts/overview/page.tsx'),/redirect\('\/ad-accounts\/evaluation'\)/);
 const evaluation=read('src/components/reports/EvaluationWorkspace.tsx');
 assert.match(evaluation,/MetaInsights/);assert.match(evaluation,/gửi yêu cầu đọc Meta riêng/);
 assert.match(evaluation,/{isAdmin&&<WorkspaceTabs/);assert.doesNotMatch(tabs,/launcher|ad-accounts\/rules/);
});
test('Drive and Sheet workflow is consolidated and legacy route redirects',()=>{
 assert.match(read('src/app/creatives/page.tsx'),/Xem trước đồng bộ/);
 assert.match(read('src/app/creatives/sheet-preview/page.tsx'),/redirect\('\/creatives'\)/);
 assert.match(read('src/app/system/page.tsx'),/assets\?tab=system/);assert.match(read('src/app/users/page.tsx'),/assets\?tab=users/);
});
test('launcher uses the shared sidebar while preserving operator access',()=>{
 const shell=read('src/components/AppShell.tsx');
 assert.doesNotMatch(shell,/const standalone=.*launcher|if\(pathname==='\/launcher'\)return/);
 assert.match(shell,/aria-current=\{active/);
 assert.match(shell,/launcher:leave/);
 assert.match(read('src/app/launcher/page.tsx'),/addEventListener\('launcher:leave'/);
 assert.match(shell,/visibleGroups\(role\)/);
 assert.match(read('src/app/launcher/page.tsx'),/aria-label="Các bước tạo quảng cáo"/);
 assert.match(read('src/app/actions/page.tsx'),/Operations recommendations/);
 assert.match(read('src/app/page.tsx'),/redirect.*evaluation/);
 assert.doesNotMatch(read('src/app/page.tsx'),/ActionCenter/);

});
