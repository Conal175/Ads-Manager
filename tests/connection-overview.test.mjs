import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');

test('overview shows saved status without running a connection check or presenting it as current',()=>{
 const s=read('src/components/reports/ConnectionOverview.tsx');
 assert.match(s,/fetch\('\/api\/settings'/);assert.doesNotMatch(s,/test-connection|method:'POST'/);
 assert.match(s,/có thể đã cũ/);assert.match(s,/mô phỏng/);assert.match(s,/Meta báo cáo/);
 assert.match(read('src/components/reports/Operations.tsx'),/<ConnectionOverview\/>/);
});
test('connection checks do not implicitly save unsaved settings',()=>{
 const s=read('src/app/assets/page.tsx');const check=s.slice(s.indexOf('const handleTestConnection'),s.indexOf('\n  return (',s.indexOf('const handleTestConnection')));
 assert.doesNotMatch(check,/method: "PUT"/);assert.match(check,/if \(!res.ok\) throw/);assert.match(check,/catch \(error\)/);
 assert.match(read('src/components/assets/ApiConnectionsForm.tsx'),/không tự lưu các thay đổi/);
});
test('operator stored overview is limited to granted accounts',()=>{
 const api=read('src/app/api/meta/evaluation/route.ts');const stored=api.slice(api.indexOf("if(body.action==='storedAccounts')"),api.indexOf("if(body.action==='rules')"));
 assert.match(stored,/identity.role==='admin'/);assert.match(stored,/meta_ad_account_grants/);assert.match(stored,/g.user_id=\$1 and g.account_id=p.account_id/);
 assert(api.indexOf("if(identity.role!=='admin'){\n   const grant")<api.indexOf("if(body.action==='mediaHistory'||body.action==='latestMediaHistory')"));
});
