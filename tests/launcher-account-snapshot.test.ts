import {test} from 'node:test';import assert from 'node:assert/strict';
import {parseLauncherAccountSnapshot} from '../src/lib/launcher-account-snapshot';
test('allowlists account metadata and never retains tokens',()=>{
 const a=parseLauncherAccountSnapshot({id:'act_123',name:'Account',currency:'USD',timezone_name:'Asia/Ulaanbaatar',account_status:1,access_token:'secret'});
 assert.deepEqual(a,{id:'123',name:'Account',currency:'USD',timeZone:'Asia/Ulaanbaatar',accountStatus:1});assert(!JSON.stringify(a).includes('secret'));
});
test('missing or malformed metadata never appears complete',()=>{
 const a={id:'act_123',name:'Account',currency:'USD',timezone_name:'Asia/Ulaanbaatar',account_status:1};
 for(const bad of [{...a,currency:null},{...a,timezone_name:''},{...a,account_status:null},{...a,id:'bad'}]) assert.equal(parseLauncherAccountSnapshot(bad),null);
});
