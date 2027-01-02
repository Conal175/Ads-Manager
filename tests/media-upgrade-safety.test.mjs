import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Drive import and Sheet are separate explicit actions',()=>{
 const page=read('src/app/creatives/page.tsx');
 const drive=page.slice(page.indexOf('const handleImportOnly'),page.indexOf('const handleImportDrive'));
 const sheet=page.slice(page.indexOf('const handleImportDrive'),page.indexOf('const handleLifecycleChange'));
 assert.match(drive,/api\/creatives\/import-drive/);
 assert.doesNotMatch(drive,/selected-sheet-sync/);
 assert.match(sheet,/selected-sheet-sync/);
 assert.doesNotMatch(sheet,/import-drive/);
 assert.match(sheet,/window.confirm/);
});
test('private endpoints guard auth; AI requires opt in and deletes only its own temporary file',()=>{
 for(const path of ['[id]/thumbnail','[id]/analyze','drive-health'])assert.match(read('src/app/api/creatives/'+path+'/route.ts'),/authorizeApi\(/);
 const ai=read('src/app/api/creatives/[id]/analyze/route.ts');
 assert.match(ai,/b.confirm!==true/);assert.match(ai,/method:'DELETE'/);
 const workspace=read('src/app/api/creatives/workspace/route.ts');
 assert.match(workspace,/sameOrigin/);assert.match(workspace,/writeMediaReview/);
 const mutation=read('src/lib/media-workspace-mutations.ts');assert.match(mutation,/for update/);assert.match(mutation,/link.source!=='candidate'/);assert.match(mutation,/link.reviewKey!==reviewKey/);
});
