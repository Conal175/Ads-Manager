import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluateInsightAd} from '../src/lib/meta-evaluation';
const rule={target:25,minSpend:null,minResults:null,warningMarginPct:null};
test('evaluates each ad independently using its own spend and result',()=>{
 const a=evaluateInsightAd({spend:'100',reach:'50',actions:[{action_type:'onsite_conversion.messaging_conversation_started_7d',value:'10'}]},'MESS',true,rule);
 const b=evaluateInsightAd({spend:'100',reach:'60',actions:[{action_type:'onsite_conversion.messaging_conversation_started_7d',value:'2'}]},'MESS',true,rule);
 assert.equal(a.evaluation.value,10);assert.equal(a.evaluation.status,'đạt');assert.equal(b.evaluation.value,50);assert.equal(b.evaluation.status,'chưa đạt');
});
test('missing results stay missing and incomplete run blocks assessment',()=>{
 assert.equal(evaluateInsightAd({spend:'100'},'MESS',true,rule).results,null);
 assert.equal(evaluateInsightAd({spend:'100',reach:'10'},'TRAFFIC',false,rule).evaluation.status,'chưa đủ dữ liệu');
 assert.equal(evaluateInsightAd({spend:'100',reach:'30'},'TRAFFIC',true,rule).evaluation.value,30);
});
