import {test} from 'node:test';
import assert from 'node:assert/strict';
import {indexByCreative} from '../src/lib/creative-index';
test('indexed lookup preserves the exact contents and order of per-creative filtering',()=>{
 const rows=[{creativeId:2,label:'a'},{creativeId:1,label:'b'},{creativeId:null,label:'orphan'},{creativeId:2,label:'c'},{creativeId:8,label:'d'}];
 const index=indexByCreative(rows);
 for(const id of [1,2,3,8])assert.deepEqual(index.get(id)??[],rows.filter(row=>row.creativeId===id));
 assert.deepEqual(indexByCreative([]),new Map());
});
test('works with a larger collection without dropping repeated relationships',()=>{
 const rows=Array.from({length:10000},(_,i)=>({creativeId:i%317,id:i}));const index=indexByCreative(rows);
 assert.equal([...index.values()].reduce((n,v)=>n+v.length,0),rows.length);
 for(let id=0;id<317;id++)assert.deepEqual(index.get(id),rows.filter(r=>r.creativeId===id));
});
