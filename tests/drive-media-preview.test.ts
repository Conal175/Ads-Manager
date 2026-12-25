import {test} from 'node:test';import assert from 'node:assert/strict';import {drivePreviewRange} from '../src/lib/drive-media-preview';
test('images must fit in one response and are never served for untrusted types',()=>{
 assert.deepEqual(drivePreviewRange('image/webp',42,null),{start:0,end:41,partial:false});assert.equal(drivePreviewRange('image/webp',3000001,null),null);assert.deepEqual(drivePreviewRange('image/jpeg',3000000,null),{start:0,end:2999999,partial:false});assert.equal(drivePreviewRange('image/png',3000001,null),null);assert.equal(drivePreviewRange('image/svg+xml',10,null),null);assert.equal(drivePreviewRange('image/png',100,'bytes=0-10'),null);
});
test('video preview bounds range and rejects malformed or unsupported requests',()=>{
 assert.deepEqual(drivePreviewRange('video/mp4',99_999_999,'bytes=4000000-'),{start:4000000,end:5999999,partial:true});assert.deepEqual(drivePreviewRange('video/mp4',6,'bytes=4-500'),{start:4,end:5,partial:true});
 for(const r of ['bytes=-3','bytes=1-3,5-7','bytes=6-','bytes=5-1'])assert.equal(drivePreviewRange('video/mp4',6,r),null);
 assert.equal(drivePreviewRange('video/mp4',100_000_000,null),null);
});
