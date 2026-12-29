import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('workspace navigation exposes launcher, reports and products while retaining KPI shortcut',()=>{
 const shell=read('src/components/AppShell.tsx');
 const items=shell.slice(shell.indexOf('const NAV_ITEMS'),shell.indexOf('export function AppShell'));
 for(const href of ['/', '/creatives','/ad-accounts','/pages']) assert(items.includes(`href: "${href}"`));
 for (const path of ['/launcher','/products','/ad-accounts/evaluation'])assert(items.includes('href: "'+path+'"'));
 const rules=read('src/components/reports/GlobalRules.tsx');
 assert.match(rules,/href="\/products"/);assert.match(rules,/không tự áp dụng/);
 assert.match(shell,/canViewPage\(role, item.href\)/);
});
test('selected Drive workflow remains the visible Sheet workflow',()=>{
 const page=read('src/app/creatives/page.tsx');
 assert.match(page,/Xem trước đồng bộ/);assert.match(page,/selectedDriveIds/);
 assert.doesNotMatch(page,/<MediaSheetBulk\s*\/>/);
 assert.match(read('src/app/creatives/sheet-preview/page.tsx'),/redirect\('\/creatives'\)/);
});
test('separate sources are identified without combining data',()=>{
 const overview=read('src/components/reports/StoredMediaOverview.tsx');
 assert.match(overview,/không phải lượt kéo Meta hiện tại/);assert.match(overview,/href="\/ad-accounts\/evaluation"/);
 assert.match(read('src/components/reports/EvaluationWorkspace.tsx'),/không cộng vào Meta/);
 assert.match(read('src/components/creatives/PostIdAndCacheSection.tsx'),/không tự đảm bảo còn mới/);
 assert.match(read('src/app/pages/page.tsx'),/không tự đồng bộ/);
});
