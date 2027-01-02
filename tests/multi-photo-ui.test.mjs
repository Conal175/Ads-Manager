import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('multi-photo workflow requires review, full preview and explicit confirmation',()=>{
 const ui=readFileSync('src/components/pages/MultiPhotoComposer.tsx','utf8'),route=readFileSync('src/app/api/meta/multi-photo/route.ts','utf8');
 for(const token of ["action:'review'","action:'preview'","action:'confirm'",'window.confirm','ready[i]','không gửi lại'])assert.ok(ui.includes(token),token);
 for(const token of ['sameOrigin()','identity.role!==\'admin\'','createPhotoReview','claimPhotoReview','body.confirm!==true','finishPhotoReview'])assert.ok(route.includes(token),token);
});
