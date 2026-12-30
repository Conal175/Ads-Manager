import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyWindow,splitHistory,summarizeDays,datesIn} from '../src/lib/report-history';
const now=Date.parse('2026-12-29T17:00:00Z');
test('61 calendar days inclusive in Vietnam, rolling at midnight',()=>{
 const w=historyWindow(now);assert.equal(w.until,'2026-12-30');assert.equal(w.since,'2026-10-31');
 assert.equal(historyWindow(now-1).until,'2026-12-29');assert.equal(datesIn(w.since,w.until).length,61);
});
test('completed days include zero delivery, never incomplete syncs, ratios use totals',()=>{
 const part={started:'v1',since:'2026-10-01',until:'2026-12-31',lines:[{currency:'VND'}],daily:[{id:'1',account:'2',date:'2026-12-29',clicks:5,impressions:100,spend:50,results:null}]};
 const history=splitHistory(part,now);
 assert.equal(Object.keys(history).length,61);
 assert.deepEqual(history['2026-10-31'].rows,[]);
 assert.deepEqual(splitHistory({...part,daily:null},now),{});
 assert.deepEqual(summarizeDays(Object.values(history)),{spend:50,clicks:5,impressions:100,ctr:5,cpc:10});
});
import {localLines} from '../src/lib/report-history';
import {reportLine} from '../src/lib/meta-report';
import {cleanInsightRows} from '../src/lib/meta-insights';
test('filter device recalculates metrics and removes original-period totals',()=>{
 const ad={...reportLine({account_id:'2',ad_id:'1',account_currency:'VND'}),objective:'Đăng ký',spend:1000,reach:999,campaignTotal:{size:1,spend:1000,results:15,objective:'Đăng ký'}};
 const day={started:'v',currency:'VND',rows:[{id:'1',account:'2',date:'2026-12-29',clicks:5,impressions:100,spend:50,results:2}]};
 const [r]=localLines('2',[ad],[day,day]);
 assert.equal(r.spend,100);assert.equal(r.results,4);assert.equal(r.value,25);assert.equal(r.linkCpc,10);assert.equal(r.campaignTotal,undefined);assert.equal(r.reach,null);
 assert.equal(localLines('2',[{...ad,objective:'Tiếp cận'}],[day,day])[0].results,null);
 assert.throws(()=>localLines('3',[ad],[day]));
});
test('larger daily pages do not silently truncate at 100',()=>{
 const input={data:Array.from({length:300},(_,i)=>({ad_id:String(i)}))};
 assert.equal(cleanInsightRows(input,300).rows.length,300);
 assert.equal(cleanInsightRows(input).rows.length,100);
});
