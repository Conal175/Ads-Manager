import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('draft builder loads live accounts and pages only on explicit request',()=>{
 const ui=readFileSync('src/components/launcher/LiveMetaSources.tsx','utf8'),page=readFileSync('src/app/launcher/page.tsx','utf8');
 for(const s of ["action:'grants'","action:'accounts'","action:'pages'",'không lưu hoặc thay đổi Meta','Chưa xác minh quyền dùng Trang'])assert(ui.includes(s),s);
 for(const s of ['liveAccounts ?? adAccounts','livePages ?? fanpages','setMultiAccountIds([])','setPageMetaId("")'])assert(page.includes(s),s);
 assert(!ui.includes("action:'launch'"));assert(!ui.includes("method:'GET'"));
});
