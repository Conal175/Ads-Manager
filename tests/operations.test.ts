import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,advice,sum,validMap,type Mapping} from '../src/lib/ops-analysis';
import {cleanInsightRows} from '../src/lib/meta-insights';
const rule={GI:{MESS:{minSpend:150000,target:25000,minResults:null,warningMarginPct:null}}};
const map:Mapping={product:'GI',objective:'MESS'};
const ad={ad_name:'GI_M005_VID',campaign_name:'Gi NB',account_currency:'VND',spend:'200000',actions:[{action_type:'onsite_conversion.messaging_conversation_started_7d',value:'10'}]};
test('legacy ad still shows spend without inventing an objective',()=>{
 const r=analyze(ad,rule);assert.equal(r.status,'cần kiểm tra');assert.equal(r.results,null);assert.equal(r.spend,200000);
 assert.ok(validMap(map));assert.equal(analyze(ad,rule,map).value,20000);
});
test('do not apply VND thresholds to unrelated currencies or sum missing results',()=>{
 const r={...analyze({...ad,account_currency:'USD'},rule,map),account:'1'};
 assert.equal(r.value,null);assert.equal(r.target,null);
 assert.equal(sum([r,{...r,results:null}],'results'),null);
});
test('budget suggestion needs two good periods and does not activate anything',()=>{
 const r={...analyze(ad,rule,map),account:'1'};
 assert.equal(advice(r),'Giữ ổn định');assert.equal(advice(r,r),'Thử tăng ngân sách');
 assert.equal(advice(r,{...r,product:'X'}),'Giữ ổn định');
});
test('video array fields survive filtering without adding unrelated events',()=>{
 const x=cleanInsightRows({data:[{...ad,video_p25_watched_actions:[{action_type:'video_view',value:'18'}]}]});
 assert.deepEqual(analyze(x.rows[0],rule,map).watched,[18,null,null,null]);
});
import {validSale} from '../src/lib/ops-sales';
import {makeExcel} from '../src/lib/ops-excel';
import {strFromU8,unzipSync} from 'fflate';
test('reconciliation requires whole daily figures and a real date',()=>{
 const sale={date:'2025-01-02',product:'GI',revenue:50000,cost:20000,orders:2};
 assert.ok(validSale(sale));assert.ok(!validSale({...sale,date:'2025-02-29'}));assert.ok(!validSale({...sale,orders:-1}));
});
test('workbook does not turn names into formulas or numeric IDs',()=>{
 const xml=strFromU8(unzipSync(makeExcel([['=1+2','123456789123456789',120]]))['xl/worksheets/sheet1.xml']);
 assert.match(xml,/inlineStr/);assert.match(xml,/<v>120<\/v>/);assert.doesNotMatch(xml,/<f>/);
});
