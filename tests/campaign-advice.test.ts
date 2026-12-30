import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignsFor,testGroup,defaults,validRule} from '../src/lib/campaign-advice';
import {reportLine} from '../src/lib/meta-report';
const state={name:'test',status:'ACTIVE',effectiveStatus:'ACTIVE',canManage:true};
function make(id:string,spend:number,n=5){
 return campaignsFor([reportLine({campaign_id:id,ad_id:id,account_id:'1',account_currency:'VND',spend:String(spend),optimization_goal:'REPLIES',actions:[{action_type:'onsite_conversion.messaging_conversation_started_7d',value:String(n)}]})])[0];
}
test('same objective peers, thresholds and current delivery',()=>{
 const peers=[make('2',500),make('3',600)];
 assert.equal(testGroup(make('1',400),peers,defaults,state).label,'Giữ chạy');
 assert.equal(testGroup(make('1',400),peers,defaults,{...state,status:'PAUSED',effectiveStatus:'PAUSED'}).label,'Cân nhắc bật');
 assert.equal(testGroup(make('1',900),peers,defaults,state).label,'Cân nhắc tắt');
 assert.equal(testGroup(make('1',900,1),peers,defaults,state).label,'Theo dõi');
 assert.equal(testGroup(make('1',900),[],defaults,state).label,'Theo dõi');
 assert.equal(testGroup(make('1',900),[],{...defaults,price:100},state).label,'Cân nhắc tắt');
 assert.equal(testGroup(make('1',900,0),peers,defaults,state).label,'Kiểm tra');
});
test('invalid rules and unlike peers excluded',()=>{
 assert.ok(validRule(defaults));assert.ok(!validRule({...defaults,price:-2}));
 assert.equal(testGroup(make('1',900),[make('2',500),{...make('3',600),currency:'USD'}],defaults,state).label,'Theo dõi');
});
