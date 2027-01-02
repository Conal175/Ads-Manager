import {test} from 'node:test';import assert from 'node:assert/strict';
import {createDriveVideoReader} from '../src/lib/drive-video-reader';
test('reads versioned metadata and verifies exact ranged responses from the fixed Drive URL',async()=>{
 const requests:string[]=[];const reader=createDriveVideoReader('file_123',async options=>{requests.push(options.url);assert(options.url.startsWith('https://www.googleapis.com/drive/v3/files/file_123?'));if(options.responseType==='arraybuffer'){assert.equal(options.headers?.Range,'bytes=2-4');return {status:206,headers:{'content-range':'bytes 2-4/6'},data:new Uint8Array([2,3,4]).buffer};}return {status:200,data:{id:'file_123',name:'clip.mp4',mimeType:'video/mp4',size:'6',version:'12',trashed:false}};});
 assert.deepEqual(await reader.metadata(),{id:'file_123',name:'clip.mp4',mimeType:'video/mp4',size:6,version:'12'});assert.deepEqual([...await reader.readRange(2,5)],[2,3,4]);assert.equal(requests.length,2);
});
test('rejects unversioned metadata, ignored ranges and unsafe file ids',async()=>{
 assert.throws(()=>createDriveVideoReader('../me',async()=>({status:200,data:{}})));
 const reader=createDriveVideoReader('id',async options=>options.responseType==='arraybuffer'?{status:200,headers:{},data:new ArrayBuffer(3)}:{status:200,data:{id:'id',name:'a.mp4',mimeType:'video/mp4',size:'3',trashed:false}});
 await assert.rejects(reader.metadata());await assert.rejects(reader.readRange(0,3));
});
