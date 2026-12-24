import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('page post composer only stores drafts and previews, never publishes',()=>{
 const composer=read('src/components/pages/PagePostComposer.tsx');
 assert.match(composer,/không gửi Meta/);assert.match(composer,/action:'save'/);
 assert.match(composer,/disabled=\{!message\.trim\(\)\|\|busy\}/);
 assert.match(composer,/setPreview\(false\)/);
 assert.doesNotMatch(composer,/graph\.facebook\.com|localStorage|sessionStorage/);
 const route=read('src/app/api/meta/page-drafts/route.ts');
 assert.match(route,/sameOrigin/);assert.match(route,/identity.role!=='admin'/);assert.match(route,/user\.id/);
 assert.doesNotMatch(route,/graph\.facebook\.com|access.token/i);
 const page=read('src/app/pages/page.tsx');assert.match(page,/selected&&pageName&&<PagePostComposer key=\{selected\}/);
});
