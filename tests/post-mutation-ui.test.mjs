import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('edit and delete require review and explicit confirmation, with no automatic retries',()=>{
 const route=readFileSync('src/app/api/meta/post-mutations/route.ts','utf8'),ui=readFileSync('src/components/pages/PostMutationControls.tsx','utf8');
 for(const guard of ['sameOrigin()','identity.role!==\'admin\'','createMutationReview','claimMutationReview','currentPost','body.confirm!==true'])assert.ok(route.includes(guard));
 assert.ok(ui.includes("action:'review'"));assert.ok(ui.includes("action:'confirm',id:review.id,confirm:true"));assert.ok(ui.includes('window.confirm'));assert.ok(ui.includes('Không gửi lại'));assert.ok(!ui.includes('graph.facebook.com'));
});
