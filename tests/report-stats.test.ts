import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stats,rank,adKey} from '../src/lib/report-stats';
import {reportLine} from '../src/lib/meta-report';
const a=reportLine({account_id:'1',ad_id:'2',campaign_id:'3',adset_id:'4',account_currency:'VND',custom_event_type:'PURCHASE',spend:'100',actions:[{action_type:'purchase',value:'5'}],action_values:[{action_type:'omni_purchase',value:'450'}]});
const b={...a,id:'3',spend:50,results:1};
test('rank excludes undersampled ads and uses revenue for ROAS',()=>{
 assert.equal(stats([a]).roas,4.5);
 assert.equal(rank([a,b],'ad','value',3,new Map(),'top').length,1);
 assert.equal(rank([a,b],'campaign','value',3,new Map(),'top')[0].v,25);
});
test('total recomputes ratios and guards mixed currencies and results',()=>{
 assert.equal(stats([a,b]).value,25);
 assert.equal(stats([a,{...b,currency:'USD'}]).spend,null);
 assert.equal(stats([a,{...b,objective:'Hội thoại'}]).results,null);
});
test('decline chart only compares matching ads',()=>{
 assert.equal(rank([a],'ad','value',3,new Map([[adKey(a),{...a,spend:50}]]),'drop')[0].v,100);
 assert.equal(rank([a],'ad','value',3,new Map(),'drop').length,0);
});
import {groupRows,resultTotals} from '../src/lib/report-tree';
import {testGroup,defaults} from '../src/lib/campaign-advice';
test('partial delivery totals keep all spend at set, campaign and table level',()=>{
 const rows=[[3457975,231],[42617,2],[20704,null],[2038389,115],[2842,null],[5618,1]].map(([spend,results],i)=>({...a,objective:'Hội thoại',id:String(i),setId:i<3?'1':'2',spend,results}));
 const [first,second]=groupRows(rows,1);
 assert.equal(first.spend,3521296);assert.equal(first.results,233);assert.equal(first.value,3521296/233);
 assert.equal(second.results,116);assert.equal(second.value,2046849/116);
 const [campaign]=groupRows(rows,0);
 assert.equal(campaign.results,349);assert.equal(campaign.partial,true);assert.equal(stats(rows).value,5568145/349);
 assert.equal(testGroup(campaign,[],{...defaults,price:20000}).grade,'Hiệu quả');
 assert.equal(testGroup(campaign,[],{...defaults,price:100},{status:'ACTIVE',effectiveStatus:'ACTIVE',name:'',canManage:true}).label,'Kiểm tra');
 assert.equal(resultTotals([...rows,{...a,objective:'Đăng ký'}]).length,2);
 const exact={objective:'Hội thoại',spend:5568145,size:6,results:350};
 const [confirmed]=groupRows(rows.map(r=>({...r,campaignTotal:exact})),0);
 assert.equal(confirmed.results,350);assert.equal(confirmed.partial,false);
 assert.equal(groupRows(rows.map(r=>({...r,results:null})),0)[0].results,null);
 assert.equal(groupRows(rows.map(r=>({...r,results:0})),0)[0].results,0);
});
