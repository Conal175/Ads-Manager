import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('overview does not display or edit legacy rule thresholds',()=>{
 const s=readFileSync(new URL('../src/components/actions/ActionCenter.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(s,/RuleThresholdsForm|setShowRulesPanel|update_rules|Tùy chỉnh ngưỡng/);
 assert.match(s,/chưa áp dụng quy tắc đánh giá media/);
});
