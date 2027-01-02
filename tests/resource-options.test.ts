import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resourceOptions} from '../src/lib/resource-options';
const options=[{id:'1234',name:'Đông Á'},{id:'123',name:'GI Joint'}];
test('Vietnamese search ignores accent marks, case and outer spaces',()=>{
 assert.deepEqual(resourceOptions(options,' DONG A ',false),[options[0]]);
 assert.deepEqual(resourceOptions(options,'gi JOINT',false),[options[1]]);
});
test('exact ID takes priority and a raw ID is offered only for manual access',()=>{
 assert.deepEqual(resourceOptions(options,'act_123',true),[options[1],options[0]]);
 assert.deepEqual(resourceOptions(options,'978',false),[]);
 assert.equal(resourceOptions(options,'978',true)[0].id,'978');
 for(const invalid of ['a978','123/','1'.repeat(31)])assert.deepEqual(resourceOptions(options,invalid,true),[]);
});
