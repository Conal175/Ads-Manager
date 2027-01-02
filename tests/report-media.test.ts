import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allocation,formatOf,objectiveOf,mediaUrl,creativeMedia} from '../src/lib/report-media';
import {reportLine} from '../src/lib/meta-report';
test('spend by media and goal conserves total and isolates unknowns',()=>{
 const rows=[reportLine({optimization_goal:'CONVERSATIONS',spend:'60',mediaType:'Ảnh'}),reportLine({custom_event_type:'PURCHASE',spend:'30',videoId:'42'}),reportLine({spend:'10',ad_name:'GI_VID'}),reportLine({})];
 for(const group of [objectiveOf,formatOf]){
 const a=allocation(rows,group);
 assert.equal(a.total,100);assert.equal(a.missing,1);assert.deepEqual(a.parts.map(x=>x.percent),[60,30,10]);
 assert.equal(a.parts[2].label,'Chưa rõ');
 }
 assert.equal(objectiveOf(rows[0]),'Tin nhắn');assert.equal(objectiveOf(rows[1]),'Chuyển đổi');
});
test('Meta media parser ignores untrusted URLs and separates dynamic creatives',()=>{
 assert.equal(mediaUrl('https://fbcdn.net.invalid/a'),'');
 assert.equal(mediaUrl('https://a.fbcdn.net/x?access_token=test'),'');
 assert.equal(creativeMedia({image_hash:'a'}).mediaType,'Ảnh');
 assert.equal(creativeMedia({asset_feed_spec:{videos:[{video_id:'21'}],images:[{}]}}).mediaType,'Hỗn hợp');
 assert.equal(creativeMedia({video_id:'123',thumbnail_url:'https://s.fbcdn.net/t'}).thumbnail,'https://s.fbcdn.net/t');
});
import {goalResults} from '../src/lib/report-media';
test('objective costs weight all spend, separate events and mark missing results',()=>{
 const row={...reportLine({campaign_id:'1',account_currency:'VND'}),objective:'Đăng ký',results:2,spend:200};
 const rows=[row,{...row,results:1,spend:400},{...row,objective:'Mua hàng',results:0}];
 const [reg,sale]=goalResults(rows,'Chuyển đổi');
 assert.equal(reg.results,3);assert.equal(reg.cost,200);assert.equal(sale.results,0);assert.equal(sale.cost,null);
 assert.equal(goalResults([row,{...row,results:null}],'Chuyển đổi')[0].partial,true);
});
test('reach never adds ad reach across campaigns or overlapping ads',()=>{
 const row={...reportLine({campaign_id:'1',account_currency:'VND'}),objective:'Tiếp cận',results:100,spend:200};
 const data=goalResults([row,row,{...row,campaignId:'2'}],'Nhận biết');
 assert.equal(data.length,2);assert.equal(data[0].results,null);assert.equal(data[1].cost,2);
});
import {goalSummary} from '../src/lib/report-media';
test('one objective summary ignores idle subgroups and avoids mixing unlike results',()=>{
 const row={...reportLine({campaign_id:'1',account_currency:'VND'}),objective:'Đăng ký',results:64,spend:22404993};
 const idle={...row,objective:'Mua hàng',results:null,spend:0};
 const result=goalSummary([row,idle],'Chuyển đổi');
 assert.equal(result.results,64);assert.equal(result.cost,22404993/64);
 assert.equal(goalSummary([row,{...idle,spend:25,results:1}],'Chuyển đổi').cost,null);
});
import {allocationMetrics} from '../src/lib/report-media';
test('December mixed conversions use event spend, not the full allocation',()=>{
 const row={...reportLine({campaign_id:'1',account_currency:'VND'}),objective:'Đăng ký',results:286,spend:90769416};
 const [reg,purchase]=allocationMetrics([row,{...row,objective:'Mua hàng',spend:727879,results:3}],'Chuyển đổi');
 assert.equal(reg.cost,90769416/286);assert.equal(purchase.cost,727879/3);
});
test('December reach counts each parent once and keeps ad recall separate across cache versions',()=>{
 const row={...reportLine({campaign_id:'1',account_currency:'VND'}),objective:'Tiếp cận',results:90000,spend:470325.5,campaignTotal:{size:2,objective:'Tiếp cận',spend:940651,results:156716}};
 const recall=reportLine({spend:'388648',campaign_id:'3',account_currency:'VND',optimization_goal:'AD_RECALL_LIFT',results:[{indicator:'estimated_ad_recallers',values:[{value:'1130'}]}]});
 for(const ad of [recall,{...recall,objective:'estimated_ad_recallers'}]){
  assert.equal(objectiveOf(ad),'Nhận biết');
  const [reach,estimated]=allocationMetrics([row,row,{...row,campaignId:'2',campaignTotal:undefined,results:294541,spend:7221952},ad],'Nhận biết');
  assert.equal(reach.results,451257);assert.equal(reach.combined,true);assert.equal(reach.cost,8162603/451257);
  assert.equal(estimated.results,1130);assert.equal(estimated.cost,388648/1130);
 }
});
