import {test} from 'node:test';import assert from 'node:assert/strict';import {filterLauncherAccounts} from '../src/lib/launcher-account-search';
test('filters locally by name or ID, case-insensitive and without changing source',()=>{const items=[{name:'Unitek Test',metaId:'123'},{name:'Khác',metaId:'456'}];assert.deepEqual(filterLauncherAccounts(items,'  UNITEK '),[items[0]]);assert.deepEqual(filterLauncherAccounts(items,'456'),[items[1]]);assert.deepEqual(filterLauncherAccounts(items,'zzz'),[]);assert.deepEqual(filterLauncherAccounts(items,''),items);assert.equal(items.length,2);});
test('currency and status filters use saved values and keep unknown separate',()=>{
 const items=[{name:'A',metaId:'1',currency:'VND',accountStatus:1},{name:'B',metaId:'2',currency:'USD',accountStatus:2},{name:'C',metaId:'3',currency:null,accountStatus:null}];
 assert.deepEqual(filterLauncherAccounts(items,'',{currency:'vnd'}),[items[0]]);
 assert.deepEqual(filterLauncherAccounts(items,'',{currency:'other',status:'other'}),[items[1]]);
 assert.deepEqual(filterLauncherAccounts(items,'',{currency:'unknown',status:'unknown'}),[items[2]]);
 assert.deepEqual(filterLauncherAccounts(items,'a',{status:'unknown'}),[]);
 assert.equal(items.length,3);
});
