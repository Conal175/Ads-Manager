import {test} from 'node:test';
import assert from 'node:assert/strict';
import {restoreSelectedAccountIds,uniqueAccounts,videoReadyForAccounts} from '../src/lib/launcher-account-selection';
import {runPreflightChecks} from '../src/lib/meta-errors';

test('restores active old scope, not inactive scope; supports old single-account drafts',()=>{
 assert.deepEqual(restoreSelectedAccountIds({adAccountMetaId:'101',adAccountIds:['101'],inactiveSourceInputs:{multiAccountIds:['999']}}),['101']);
 assert.deepEqual(restoreSelectedAccountIds({adAccountIds:['101','102'],inactiveSourceInputs:{singleAccountId:'999'}}),['101','102']);
 assert.deepEqual(restoreSelectedAccountIds({adAccountMetaId:'101'}),['101']);
 assert.deepEqual(uniqueAccounts(['act_101','101','102']),['act_101','102']);
});
test('Meta video is locally ready only when every selected account has a ready video ID',()=>{
 const cache=[{adAccountMetaId:'act_101',metaVideoId:'v1',encodingStatus:'ready'},{adAccountMetaId:'102',metaVideoId:'v2',encodingStatus:'processing'}];
 assert.equal(videoReadyForAccounts(cache,[]),false);assert.equal(videoReadyForAccounts(cache,['101']),true);assert.equal(videoReadyForAccounts(cache,['101','102']),false);
 cache[1].encodingStatus='ready';assert.equal(videoReadyForAccounts(cache,['101','102']),true);
});
test('preflight warns that multiple account mapping is not verified',()=>{
 const result=runPreflightChecks({flowType:'flow1_drive',objective:'OUTCOME_TRAFFIC',dailyBudget:1000,dailyBudgetSafetyCap:10000,adAccountMetaId:'1',adAccountIds:['1','2'],pageMetaId:'3',ctaType:'LEARN_MORE',hasCreative:true});
 assert(result.checks.some(c=>c.id==='multi_account_unverified' && c.level==='warning'));
});
