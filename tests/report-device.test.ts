import {test} from 'node:test';
import assert from 'node:assert/strict';
import {settingKey,knownVersions,cachedReports} from '../src/lib/report-device';
test('only report settings belonging to the logged-in user can sync',()=>{
 for(const key of ['report-layout-2:a:true','advice-layout-1:a:false:level','filters:a','charts-v1:a','ads-groups:a'])assert.ok(settingKey(key,'a'));
 for(const key of ['report-layout-2:b:true','filters:ab','auth:a','filters:a:token','report-layout-2:a:true:scroll'])assert.ok(!settingKey(key,'a'))
});
test('batch restore excludes missing accounts and stale periods',()=>{
 const dates={since:'2026-12-20',until:'2026-12-30'};
 const a={...dates,loaded:[{account:'1'}],version:'101'};
 assert.deepEqual(knownVersions(['1','2','3','4'],{'1':a,'2':{...a,loaded:[{account:'2'}],since:'2026-12-21'},'4':a},dates),{'1':'101','2':'','3':'','4':''});
});
test('unavailable device storage rejects so the caller can fall back to server',async()=>{
 await assert.rejects(cachedReports('u',['1'],['1']));
});
