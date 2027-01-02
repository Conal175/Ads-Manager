import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('settings are persisted with drafts but require separate review before Meta creation',()=>{
 const page=read('src/app/launcher/page.tsx'),panel=read('src/components/launcher/AdvancedAdSettings.tsx');
 assert.match(page,/advancedSettings,/);assert.match(page,/setAdvancedSettings\(p\.advancedSettings\)/);assert.match(page,/<AdvancedAdSettings/);
 assert.match(panel,/chưa ánh xạ hay gửi Meta/);assert.match(panel,/không ghi đè mẫu/);assert.match(panel,/Chưa thiết lập/);
 assert.match(page,/<LaunchBoard/);assert.match(read('src/components/launcher/LaunchBoard.tsx'),/modal==='Kiểm tra trước khi tạo'\?<BatchReview/);assert.match(read('src/components/launcher/BatchReview.tsx'),/action==='confirm'.*window.confirm/);
 assert.match(read('src/app/api/launcher/route.ts'),/chưa được kết nối/);
});
test('shared preset deletion and loading drafts require confirmation',()=>{
 const page=read('src/app/launcher/page.tsx');assert.match(page,/window\.confirm\(`Xóa mẫu/);assert.match(page,/window\.confirm\("Nạp bản nháp/);assert.match(page,/Không thể xóa mẫu/);
 assert.match(read('src/components/launcher/PresetsManagerSection.tsx'),/chưa kiểm chứng với Meta/);
});
