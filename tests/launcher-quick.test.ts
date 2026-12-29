import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignTemplate,quickDefaults,quickIndex} from '../src/lib/launcher-quick';
test('shared campaign defaults do not include private assets or content',()=>{
 const t=campaignTemplate({advancedSettings:{...quickDefaults(true),campaignId:'123',campaignAccountId:'456',startTime:'private',campaignName:'private'},productCode:'MN',primaryText:'private',pageMetaId:'private',dailyBudget:80000});
 assert.equal(t.productCode,'MN');
 assert.equal(t.dailyBudget,80000);
 assert.equal(t.advancedSettings.destinationType,'website');
 assert.equal(t.advancedSettings.campaignId,'');
 assert.equal(t.advancedSettings.campaignAccountId,'');
 assert(!JSON.stringify(t).includes('private'));
});
test('quick steps keep content and review separate',()=>{
 assert.deepEqual([0,1,2,3,4,5].map(quickIndex),[0,0,0,3,0,5]);
});
