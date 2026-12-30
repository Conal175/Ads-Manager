import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('overview keeps stored media and actions separate',()=>{
 const page=read('src/app/page.tsx'), ui=read('src/components/reports/StoredMediaOverview.tsx');
 assert.doesNotMatch(page,/StoredMediaOverview/);assert.match(page,/redirect.*evaluation/);assert.doesNotMatch(page,/ActionCenter/);assert.doesNotMatch(page,/CampaignOverview|OverviewTabs/);
 assert.match(ui,/action:'storedAccounts'/);assert.match(ui,/latestOnly/);assert.doesNotMatch(ui,/ad-management|action:'sync'|action:'insights'/);
 const api=read('src/app/api/meta/evaluation/route.ts');const accounts=api.slice(api.indexOf("if(body.action==='storedAccounts')"),api.indexOf("if(body.action==='rules')"));
 assert.match(accounts,/identity.role==='admin'/);assert.match(accounts,/meta_ad_account_grants/);assert.match(accounts,/g\.user_id=\$1/);assert.match(accounts,/public.meta_media_periods/);
 assert.match(api,/pulled_at=\(select max\(pulled_at\)/);assert.ok(api.indexOf('select 1 from public.meta_ad_account_grants where user_id=$1 and account_id=$2') < api.indexOf("if(body.action==='mediaHistory'"));
});
