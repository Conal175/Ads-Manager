import {test} from 'node:test';
import assert from 'node:assert/strict';
import {metaObjectives,restoreObjective} from '../src/lib/launcher-objectives';
import {restoreLauncherDraft} from '../src/lib/launcher-draft';
import {runPreflightChecks,type PreflightInput} from '../src/lib/meta-errors';

test('six objectives round trip without silently remapping older choices',()=>{
 assert.equal(metaObjectives.length,6);
 for(const [objective] of metaObjectives) assert.equal(restoreLauncherDraft('flow1_drive',{objective}).objective,objective);
 for(const objective of ['MESSAGES','CONVERSIONS','TRAFFIC']) assert.equal(restoreObjective(objective),objective);
});
test('budget preflight checks the selected budget level without claiming Meta approval',()=>{
 const base:PreflightInput={flowType:'flow1_drive',objective:'OUTCOME_TRAFFIC',dailyBudget:0,dailyBudgetSafetyCap:1000000,adAccountMetaId:'123',pageMetaId:'456',ctaType:'LEARN_MORE'};
 const campaign=runPreflightChecks({...base,budgetLevel:'campaign',budgetType:'daily',budgetAmount:'100000'});
 assert(campaign.checks.some(c=>c.id==='campaign_budget_unverified'));
 assert(!campaign.checks.some(c=>c.id==='budget_min'));
 assert(runPreflightChecks({...base,budgetLevel:'campaign',budgetType:'daily',budgetAmount:''}).checks.some(c=>c.id==='campaign_budget_missing'));
 assert(runPreflightChecks({...base,budgetLevel:'adset'}).checks.some(c=>c.id==='budget_min'));
 assert(!runPreflightChecks({...base,budgetLevel:'adset',dailyBudget:10000}).checks.some(c=>c.id==='budget_min'));
});
