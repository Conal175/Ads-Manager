import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('campaign overview uses account and campaign Meta levels separately from stored history',()=>{
 const s=read('src/components/reports/CampaignOverview.tsx');
 const insights=read('src/components/reports/MetaInsights.tsx');
 const overview=read('src/components/reports/StoredMediaOverview.tsx');
 const history=read('src/components/reports/MediaPeriodHistory.tsx');
 assert.match(s,/MetaInsights .*accountId=\{account\}/);
 assert.match(insights,/\['account','Tài khoản'\]/);
 assert.match(insights,/\['campaign','Chiến dịch'\]/);
 assert.match(insights,/action:'insights',accountId,level,since,until/);
 assert.match(insights,/result.more&&/);
 assert.match(insights,/load\(result.nextCursor!\)/);
 assert.match(insights,/request.current\+\+/);
 assert.match(overview,/MediaPeriodHistory account=\{account\}/);
 assert.match(s,/không cộng vào bảng Meta/);
 assert.match(history,/launcher\?adAccount=.*encodeURIComponent\(account\).*mediaCode=.*encodeURIComponent\(p.media_code\)/);
 assert.doesNotMatch(s+insights+history,/action:'setStatus'|action:'sync'/);
});
test('existing account grants protect Meta and stored history requests',()=>{
 const api=read('src/lib/meta-ad-management-handler.ts'),history=read('src/app/api/meta/evaluation/route.ts');
 assert(api.indexOf('meta_ad_account_grants')<api.indexOf("if(body.action==='insights')"));
 assert(history.indexOf("if(identity.role!=='admin'){\n   const grant")<history.indexOf("if(body.action==='mediaHistory'||body.action==='latestMediaHistory')"));
});
