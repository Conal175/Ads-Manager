import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(p, 'utf8');
test('launcher cannot execute the simulated launch or claim it is connected', () => {
  const route = read('src/app/api/launcher/route.ts');
  const panel = read('src/components/launcher/PreflightAndNamingPanel.tsx');
  const page = read('src/app/launcher/page.tsx');
  assert.doesNotMatch(route, /executePausedCampaignLaunch/);
  assert.match(route, /Chức năng tạo quảng cáo thật chưa được kết nối/);
  assert.match(page, /disabled title="Chưa kết nối tạo quảng cáo thật"/);
  assert.match(page, /Chưa kết nối tạo quảng cáo thật/);
  assert.doesNotMatch(page, /act_1029384756|109283746501_8841209381/);
});
