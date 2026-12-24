import {test} from 'node:test';
import assert from 'node:assert/strict';
import {savePreviewVersion,MAX_SAVE_CONFLICTS} from '../src/lib/evaluation-save-preview';

test('preview version binds save type, snapshot and exact conflict list',()=>{
 const rows=[{id:'11',since:'2026-01-01',until:'2026-01-07',campaign_id:'123',media_code:'M001',pulled_at:'2026-01-08'}];
 const v=savePreviewVersion('media','signed-snapshot',rows);
 assert.equal(v,savePreviewVersion('media','signed-snapshot',rows));
 assert.notEqual(v,savePreviewVersion('detail','signed-snapshot',rows));
 assert.notEqual(v,savePreviewVersion('media','different-snapshot',rows));
 assert.notEqual(v,savePreviewVersion('media','signed-snapshot',[]));
 assert.notEqual(v,savePreviewVersion('media','signed-snapshot',[{...rows[0],until:'2026-01-08'}]));
 assert.equal(MAX_SAVE_CONFLICTS,500);
});
