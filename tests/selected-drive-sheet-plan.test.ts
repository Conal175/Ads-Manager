import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applySelectedSheetReview,planSelectedDriveSheet} from '../src/lib/selected-drive-sheet-plan';
const header=['Mã Media','','','Tên SP','','','','','','Định dạng','','','','','Link Media / Post ID','Tên media'];
const file={id:'abc',name:'M001_new.mp4',productCode:'GI',mimeType:'video/mp4'};
const row=['M001','','','Gi','','','','','','VID','','','','','https://drive.google.com/file/d/abc/view','M001_old.mp4'];
test('previews old and new name for selected unique file',()=>{const [p]=planSelectedDriveSheet([header,row],[file],['Gi'],['VID']);assert.deepEqual(p.changes,[{column:'P',before:'M001_old.mp4',after:'M001_new.mp4'}]);});
test('blocks formulas, conflicting links and duplicates',()=>{for(const bad of [[...row.slice(0,15),'=A1'],[...row.slice(0,14),'https://example.com',row[15]]])assert.equal(planSelectedDriveSheet([header,bad],[file],['Gi'],['VID'])[0].changes.length,0);assert.ok(planSelectedDriveSheet([header,row,row],[file],['Gi'],['VID'])[0].reason.includes('duy nhất'));});

test('reviewed Sheet write performs only selected cell writes and local name refresh, rejects stale or disallowed plans',async()=>{
 const first={hash:'same',rows:planSelectedDriveSheet([header,row],[file],['Gi'],['VID']),selected:[file]};
 let writes=0,names=0,reads=0;
 const snapshot=async()=>{reads++;return first};
 const write=async(updates:{range:string;values:string[][]}[])=>{writes++;assert.deepEqual(updates,[{range:"'Test'!P2",values:[[file.name]]}])};
 const local=async(f:typeof file)=>{names++;assert.equal(f.id,file.id)};
 const apply=(hash:string,allowed=()=>true,get=snapshot,send=write)=>applySelectedSheetReview(hash,first,'Test',get,allowed,send,local);
 assert.equal((await apply('stale')).ok,false);assert.equal((await apply('same',()=>false)).ok,false);assert.equal(reads,0);assert.equal(writes,0);assert.equal(names,0);
 assert.equal((await apply('same',()=>true,async()=>({...first,hash:'changed'}))).ok,false);assert.equal(writes,0);assert.equal(names,0);
 const result=await apply('same');assert(result.ok);assert.equal(result.updatedCells,1);assert.equal(writes,1);assert.equal(names,1);
 let uncertain=0;await assert.rejects(apply('same',()=>true,snapshot,async()=>{uncertain++;throw Error('timeout')}));
 assert.equal(uncertain,1);assert.equal(names,1);
});
