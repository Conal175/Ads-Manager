import {test} from 'node:test';
import assert from 'node:assert/strict';
import {destinations,workspaceFor,visibleGroups} from '../src/lib/workspace-nav';
test('each destination has exactly one active item, including nested campaign pages',()=>{
 assert.equal(visibleGroups('admin').find(g=>g.group==='Theo dõi')?.items.length,1);
 const links=visibleGroups('admin').flatMap(g=>g.items);
 assert.equal(new Set(links.map(i=>i.href)).size,destinations.length);
 for(const link of links)assert.equal(workspaceFor(link.href+'/'),link);
 assert.equal(workspaceFor('/ad-accounts/rules')?.label,'Báo cáo');
 assert.equal(workspaceFor('/actions')?.label,'Báo cáo');
 for(const route of ['/reports','/reports/import','/ad-accounts/overview'])assert.equal(workspaceFor(route)?.label,'Báo cáo');
 for(const route of ['/system','/users'])assert.equal(workspaceFor(route)?.href,'/assets');
});
test('operator navigation contains only allowed workspaces and no duplicate overview',()=>{
 const links=visibleGroups('operator').flatMap(g=>g.items.map(i=>i.href));
 assert.deepEqual(links,['/ad-accounts/evaluation','/launcher','/ad-accounts','/creatives','/products','/assets']);
 assert.deepEqual(visibleGroups(null),[]);
});
