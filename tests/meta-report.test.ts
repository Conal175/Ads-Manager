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
