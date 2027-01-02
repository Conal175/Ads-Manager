import {test} from 'node:test';import assert from 'node:assert/strict';import {collectPageDriveInventory} from '../src/lib/page-drive-inventory';
const folder='application/vnd.google-apps.folder';
const tree:Record<string,{id:string;name:string;mimeType:string;size?:string}[]>={root:[{id:'ads',name:'Media ADS',mimeType:folder},{id:'media',name:'Media',mimeType:folder}],ads:[{id:'gi',name:'Gi',mimeType:folder}],gi:[{id:'vid',name:'clip.mp4',mimeType:'video/mp4',size:'5'}],media:[{id:'img',name:'image.png',mimeType:'image/png',size:'5'}],outside:[{id:'bad',name:'secret.mp4',mimeType:'video/mp4',size:'5'}]};
const list=async(id:string)=>tree[id]??[];
test('selects either child folder or whole folder with descendants, including direct files',async()=>{
 assert.deepEqual((await collectPageDriveInventory('root',list,{productId:'ads',folderId:'gi'})).files.map(f=>f.id),['vid']);
 assert.deepEqual((await collectPageDriveInventory('root',list,{productId:'media',folderId:'media'})).files.map(f=>f.id),['img']);
 assert.deepEqual((await collectPageDriveInventory('root',list,{productId:'root',folderId:'root'})).files.map(f=>f.id).sort(),['img','vid']);
});
test('cannot escape configured root by forging folder ids',async()=>{
 await assert.rejects(collectPageDriveInventory('root',list,{productId:'outside',folderId:'outside'}));
 await assert.rejects(collectPageDriveInventory('root',list,{productId:'ads',folderId:'outside'}));
 await assert.rejects(collectPageDriveInventory('root',list,{productId:'root',folderId:'outside'}));
});
