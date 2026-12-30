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
