import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('launcher preflight depends only on fields that affect it and aborts obsolete requests',()=>{
 const page=read('src/app/launcher/page.tsx');const payload=page.slice(page.indexOf('const preflightPayload'),page.indexOf('const preflightRequest'));
 for(const field of ['flowType','objective','dailyBudget','productCode','pageMetaId','ctaType','adAccountMetaId','adAccountIds','creativeId','effectiveObjectStoryId','targetPresetCodes'])assert(payload.includes(field));
 for(const field of ['primaryText','headline','copyVersion','generatedCampaignName'])assert(!payload.includes(field));
 assert.match(page,/signal:controller.signal/);assert.match(page,/controller\.abort\(\)/);assert.match(page,/id !== preflightRequest\.current/);
 for(const [,field] of payload.matchAll(/advancedSettings\.(\w+)/g))assert(['groupPeriod','groupTotal','endTime','budgetLevel','budgetType','budgetAmount','metaVideoId'].includes(field));
 assert.doesNotMatch(payload,/\.\.\.advancedSettings|advancedSettings[:,}]/);
 assert.match(page,/const payload = \{\.\.\.buildPayload\(\),board\};[\s\S]*action:"save_draft",\.\.\.payload/);
});
test('legacy rules do not load until opened and are not overwritten when reopening',()=>{
 const ui=read('src/components/reports/GlobalRules.tsx');assert.match(ui,/if\(!legacyOpen\)return/);assert.match(ui,/loadedOld\.current=true/);assert.match(ui,/loadedLegacy\.current=true/);assert.match(ui,/onToggle=\{e=>setLegacyOpen\(e\.currentTarget\.open\)\}/);
});
test('creative enrichment uses one index per related collection',()=>{
 const route=read('src/app/api/creatives/route.ts');assert.match(route,/indexByCreative\(allCache\)/);assert.match(route,/indexByCreative\(allPosts\)/);assert.doesNotMatch(route,/allCache\.filter\(\(m\) => m\.creativeId === c\.id\)/);
});
