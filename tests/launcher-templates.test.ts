import test from 'node:test';
import assert from 'node:assert/strict';
import {personalTemplate} from '../src/lib/personal-template';
import {reportCsv} from '../src/lib/report-export';
import {readFileSync} from 'node:fs';

test('private setup retains account resources and conversion settings without old publishing data',()=>{
 const config=personalTemplate({productCode:'GI',adAccountIds:['act_1','1'],pageMetaId:'23',primaryText:'old',token:'secret',editorMode:'quick',
  advancedSettings:{pixelOrDatasetId:'123',trackingUrl:'utm_source=fb',campaignId:'44',startTime:'old',metaVideoId:'55',destinationType:'website'},
  metaResources:['1','2'].map(account=>({account,id:'33',page:'',text:'old',kind:'audiences'}))});
 assert.deepEqual(config.adAccountIds,['1']);
 assert.equal(config.pageMetaId,'23');
 assert.deepEqual(config.metaResources.map(r=>r.account),['1']);
 assert.equal(config.advancedSettings.pixelOrDatasetId,'123');
 assert.equal(config.advancedSettings.trackingUrl,'utm_source=fb');
 assert.equal(config.advancedSettings.campaignMode,'new');
 assert.doesNotMatch(JSON.stringify(config),/old|secret|"44"|"55"/);
 assert.deepEqual(personalTemplate(config),config);
});
test('private templates scope reads and mutations to authenticated owner',()=>{
 const api=readFileSync('src/app/api/launcher/templates/route.ts','utf8');
 assert.match(api,/uid=user.id/);
 assert.equal(api.match(/where owner_id=\$1/g)?.length,5);
 assert.match(api,/updated_at=\$5::timestamptz/);
});
test('csv escapes commas, quotes, long IDs and formula input',()=>{
 assert.equal(reportCsv([['a,"b',' =1','123456789123456',null,0]]),`\uFEFF"a,""b","' =1","'123456789123456","","0"`);
});
