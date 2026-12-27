import {test} from 'node:test';import assert from 'node:assert/strict';
import {cleanCopyInspection} from '../src/lib/campaign-copy-inspection';
test('limits fields and bounds large nested values without inventing missing values',()=>{
 const r=cleanCopyInspection('adset',{id:'42',name:'A',targeting:{countries:['VN']},daily_budget:'50000',lifetime_budget:null,secret:'secret'});
 assert.deepEqual(r.fields,{id:'42',name:'A',daily_budget:'50000',lifetime_budget:null,targeting:{countries:['VN']}});assert(!JSON.stringify(r).includes('secret'));assert(!('end_time' in r.fields));
 const large=cleanCopyInspection('adset',{id:'42',targeting:{extra:'x'.repeat(21000)}});assert.deepEqual(large.omitted,['targeting']);assert(!('targeting' in large.fields));
});
test('creative only exposes explicitly requested metadata',()=>{
 const r=cleanCopyInspection('ad',{id:'42',creative:{id:'51',name:'Creative',object_story_id:'12_34',access_token:'secret'},secret:'secret'});assert.deepEqual(r.fields,{id:'42',creative:{id:'51',name:'Creative',object_story_id:'12_34'}});assert(!JSON.stringify(r).includes('secret'));
});
