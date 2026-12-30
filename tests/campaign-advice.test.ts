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
import {resolveRule,ruleId} from '../src/lib/campaign-advice';
test('grade edges and zero vs missing results',()=>{
 const rule={...defaults,price:100,zero:500};
 assert.equal(testGroup(make('1',500),[],rule).grade,'Hiệu quả');
 assert.equal(testGroup(make('1',650),[],rule).grade,'Bình thường');
 assert.equal(testGroup(make('1',651),[],rule).grade,'Kém hiệu quả');
 assert.equal(testGroup(make('1',500,0),[],rule,state).label,'Cân nhắc tắt');
 assert.equal(testGroup({...make('1',500),results:null},[],rule,state).grade,'Cần xác minh');
});
test('adset objective wins over campaign naming, conflicting signals block decisions',()=>{
 const raw={campaign_id:'3',campaign_name:'GI_MESS_PURCHASE',account_currency:'VND',spend:'500',optimization_goal:'OFFSITE_CONVERSIONS',custom_event_type:'COMPLETE_REGISTRATION'};
 assert.equal(reportLine(raw).objective,'Đăng ký');
 assert.equal(reportLine({...raw,custom_event_type:'ADD_TO_CART'}).objective,'Thêm vào giỏ');
 const g=campaignsFor([reportLine({...raw,results:[{indicator:'actions:purchase',values:[{value:'12'}]}]})])[0];
 assert.equal(testGroup(g,[],{...defaults,price:5},state).grade,'Cần xác minh');
});
test('account override wins unless disabled and mixed goals cannot advise',()=>{
 const g=make('1',500),k=JSON.stringify([g.objective,g.currency,'1','']);
 const rules={[ruleId(g)]:{...defaults,price:55},[k]:{...defaults,price:95,enabled:true}};
 assert.equal(resolveRule(g,rules).price,95);
 rules[k].enabled=false;
 assert.equal(resolveRule(g,rules).price,55);
 assert.equal(testGroup({...g,items:[...g.items,{...g.items[0],objective:'Mua hàng'}]},[],rules[k],state).grade,'Cần xác minh');
});
test('distinguish small samples, missing target, no result and inconsistent totals',()=>{
 const a=make('1',463848,3),b=make('2',640465,4);
 assert.equal(testGroup(make('3',581335,2),[],defaults).grade,'Đang theo dõi');
 const missing=testGroup(a,[a,b],defaults);
 assert.equal(missing.grade,'Chưa đặt quy tắc');
 assert.match(missing.why,/1\/2/);
 assert.equal(testGroup(make('4',100,0),[],defaults).grade,'Chưa có kết quả');
 assert.equal(testGroup(campaignsFor([{...a.items[0],results:null}])[0],[],defaults).grade,'Chưa có kết quả');
 const mismatch={...a,partial:true,items:[{...a.items[0],campaignTotal:{objective:a.objective,spend:464005,size:1,results:3}}]};
 const check=testGroup(mismatch,[],defaults);
 assert.equal(check.grade,'Cần xác minh');assert.match(check.why,/157/);
});
