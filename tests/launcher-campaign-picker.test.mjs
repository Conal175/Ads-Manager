import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('campaign lookup is explicitly refreshed, scoped and cannot launch ads',()=>{
 const picker=readFileSync('src/components/launcher/CampaignPicker.tsx','utf8'),page=readFileSync('src/app/launcher/page.tsx','utf8');
 for(const s of ["kind:'campaigns'",'scopeId:accountId','refresh:false','refresh:true','AbortController','Bản đã lưu được giữ nguyên'])assert(picker.includes(s),s);
 assert(page.includes('multiAccountIds.length===1'));assert(page.includes('campaignMode:"existing"'));assert(page.includes('Không áp dụng một ID chiến dịch cho nhiều tài khoản'));
 assert(page.includes('<LaunchBoard'));assert(readFileSync('src/components/launcher/LaunchBoard.tsx','utf8').includes("modal==='Kiểm tra trước khi tạo'?<BatchReview"));assert(readFileSync('src/components/launcher/BatchReview.tsx','utf8').includes('window.confirm'));
});
