import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('stored account and page snapshots are restored without Meta; live refresh is explicit',()=>{
 const ui=readFileSync('src/components/launcher/LiveMetaSources.tsx','utf8'),page=readFileSync('src/app/launcher/page.tsx','utf8'),handler=readFileSync('src/lib/launcher-meta-snapshots-handler.ts','utf8');
 for(const s of ["action:'grants'","kind:'accounts',refresh:false","kind:'pages',refresh:false","call({kind,refresh:true}","load('accounts')","load('pages')",'không xác nhận quyền trên Meta'])assert(ui.includes(s),s);
 assert(handler.indexOf('if(!refresh)return reply({snapshot:await existing()})')<handler.indexOf('await graphAds('));
 for(const s of ['liveAccounts ?? adAccounts','livePages ?? fanpages','setLiveAccounts(items)'])assert(page.includes(s),s);
 assert(!ui.includes("action:'launch'"));
});
