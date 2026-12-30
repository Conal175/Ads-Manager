import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reportLine,suggestion} from '../src/lib/meta-report';
const ad={objective:'OUTCOME_SALES',campaign_name:'20261230_MESS_GI_A_ADS',spend:'600',inline_link_clicks:'7',actions:[{action_type:'purchase',value:'2'},{action_type:'video_view',value:'20'}]};
test('sales and name are not optimization events',()=>{
 assert.equal(reportLine(ad).results,null);
 assert.equal(reportLine({...ad,custom_event_type:'PURCHASE'}).value,300);
 assert.equal(reportLine({...ad,optimization_goal:'LINK_CLICKS'}).results,7);
 assert.equal(reportLine({...ad,optimization_goal:'LANDING_PAGE_VIEWS'}).results,null);
});
test('ThruPlay is distinct from video views',()=>{
 const row={...ad,optimization_goal:'THRUPLAY'};
 assert.equal(reportLine(row).results,null);
 assert.equal(reportLine({...row,video_thruplay_watched_actions:[{action_type:'video_view',value:'4'}]}).results,4);
});
test('compare like results only',()=>{
 const row=reportLine({...ad,custom_event_type:'PURCHASE',account_currency:'VND'});
 assert.match(suggestion(row,{...row,value:200}),/tăng/);
 assert.equal(suggestion(row,{...row,value:200,currency:'USD'}),'');
});
import {groupRows} from '../src/lib/report-tree';
import {listAccounts} from '../src/lib/report-accounts';
import {cleanInsightRows} from '../src/lib/meta-insights';
test('REPLIES uses conversations even if the adset also has a registration event',()=>{
 const row=reportLine({optimization_goal:'REPLIES',custom_event_type:'COMPLETE_REGISTRATION',actions:[{action_type:'onsite_conversion.messaging_conversation_started_7d',value:'12'},{action_type:'complete_registration',value:'3'}]});
 assert.equal(row.results,12);
});
test('native results supersede derived goals without adding windows',()=>{
 const results=[{indicator:'actions:omni_purchase',values:[{value:'2',attribution_windows:['1d_click']},{value:'5',attribution_windows:['default']}]}];
 const r=reportLine(cleanInsightRows({data:[{...ad,optimization_goal:'LINK_CLICKS',results}]}).rows[0]);
 assert.equal(r.results,5);assert.equal(r.objective,'Mua hàng');assert.equal(r.value,120);
 assert.equal(reportLine({...ad,results:[...results,...results]}).results,null);
});
test('roll up by ids within account, recompute cost and keep mixed goals separate',()=>{
 const a=reportLine({...ad,account_id:'1',campaign_id:'11',adset_id:'22',custom_event_type:'PURCHASE'});
 const b={...a,spend:400,results:8,setId:'33'};
 assert.equal(groupRows([a,b],0)[0].value,100);
 assert.equal(groupRows([a,b],1).length,2);
 assert.equal(groupRows([a,{...b,account:'2'}],0).length,2);
 assert.equal(groupRows([a,{...b,objective:'Hội thoại'}],0)[0].results,null);
 assert.equal(groupRows([a,{...b,results:null}],0)[0].results,null);
});
test('all Meta account pages, deduplicated and filtered by grants',async()=>{
 const read=async(_t:string,_v:string,_p:string,args:Record<string,string>)=>args.after?{data:[{id:'act_22'},{account_id:'11'}]}:{data:[{account_id:'11'}],paging:{next:'next',cursors:{after:'abc'}}};
 assert.deepEqual((await listAccounts([],true,read)).accounts.map(x=>x.id),['11','22']);
 assert.deepEqual((await listAccounts(['22'],false,read)).accounts.map(x=>x.id),['22']);
});
test('use deduplicated parent reach only when all children are present',()=>{
 const r={...reportLine({...ad,optimization_goal:'REACH',campaign_id:'1',reach:'30'}),campaignTotal:{objective:'Tiếp cận',spend:1200,size:2,results:42}};
 assert.equal(groupRows([r,r],0)[0].results,42);
 assert.equal(groupRows([r],0)[0].results,30);
});
