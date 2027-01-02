import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLauncherRecovery} from '../src/lib/launcher-recovery';

test('recovery accepts only a supported version, flow and object payload',()=>{
 const valid={version:1,savedAt:'2026-11-21T10:00:00.000Z',flowType:'flow1_drive',payload:{headline:'nháp'}};
 assert.deepEqual(parseLauncherRecovery(JSON.stringify(valid)),valid);
 for (const value of [null,'bad','[]',JSON.stringify({...valid,version:2}),JSON.stringify({...valid,flowType:'unknown'}),JSON.stringify({...valid,payload:[]}),JSON.stringify({...valid,savedAt:'bad'}),'x'.repeat(500001)]) assert.equal(parseLauncherRecovery(value),null);
});
