import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('no duplicate reporting or KPI panel inside campaign management and rules',()=>{
 const manager=read('src/app/ad-accounts/page.tsx');
 const rules=read('src/components/reports/GlobalRules.tsx');
 assert.doesNotMatch(manager,/WorkspaceTabs|MetaInsights/);
 assert.doesNotMatch(rules,/WorkspaceTabs|KPI tài chính/);
 assert.match(rules,/<ProductRules/);
 assert.doesNotMatch(read('src/app/products/page.tsx'),/ProductKpiCard|KpiUpsertModal|KPI/);
 assert.match(read('src/app/ad-accounts/rules/page.tsx'),/redirect/);
 assert.doesNotMatch(read('src/components/reports/Operations.tsx'),/KPI|grade/);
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
