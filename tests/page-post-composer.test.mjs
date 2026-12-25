import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('composer separates reviewed publishing confirmation from draft storage',()=>{
 const composer=read('src/components/pages/PagePostComposer.tsx');
 assert.match(composer,/action:'save'/);assert.match(composer,/action:'review'/);assert.match(composer,/action:'confirm',id,confirm:true/);
 assert.match(composer,/mediaReady/);assert.match(composer,/mediaPreview/);assert.match(composer,/window\.confirm/);
 assert.match(composer,/Không gửi lại/);assert.doesNotMatch(composer,/graph\.facebook\.com|localStorage|sessionStorage/);
 const drafts=read('src/app/api/meta/page-drafts/route.ts');assert.match(drafts,/sameOrigin/);assert.match(drafts,/identity.role!=='admin'/);assert.doesNotMatch(drafts,/graph\.facebook\.com|access.token/i);
 const publish=read('src/app/api/meta/page-publish/route.ts');assert.match(publish,/sameOrigin/);assert.match(publish,/identity.role!=='admin'/);assert.match(publish,/claimPostReview/);assert.match(publish,/body.confirm!==true/);assert.match(publish,/body.media!==undefined/);
});
