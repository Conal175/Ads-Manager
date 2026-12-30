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
