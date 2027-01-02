import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('retired media sync has no scheduled job or writing endpoint',()=>{
 const config=JSON.parse(readFileSync('vercel.json','utf8'));
 assert(!config.crons.some(c=>c.path==='/api/cron/media-sheet-sync'));
 const route=readFileSync('src/app/api/cron/media-sheet-sync/route.ts','utf8');
 assert.match(route,/status:410/);assert(!route.includes('runMediaSheetSync'));assert(!route.includes('GOOGLE_SERVICE_ACCOUNT_JSON'));
});
