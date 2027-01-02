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
  assert.match(page, /<LaunchBoard/);assert.match(read('src/components/launcher/BatchReview.tsx'),/action==='confirm'.*window.confirm/);assert.match(read('src/components/launcher/LaunchBoard.tsx'),/modal==='Kiểm tra trước khi tạo'\?<BatchReview/);
  assert.match(read('src/app/api/launcher/paused/route.ts'),/b.confirm==='CAMPAIGN_OFF'/);
  assert.match(read('src/app/api/launcher/paused/route.ts'),/identity.role!=='admin'/);
  assert.match(read('src/components/launcher/MetaSubmit.tsx'),/snapshot!==current/);
  assert.doesNotMatch(page, /act_1029384756|109283746501_8841209381/);
});
