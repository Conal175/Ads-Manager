import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planSelectedDriveSheet} from '../src/lib/selected-drive-sheet-plan';
const header=['Mã Media','','','Tên SP','','','','','','Định dạng','','','','','Link Media / Post ID','Tên media'];
const file={id:'abc',name:'M001_new.mp4',productCode:'GI',mimeType:'video/mp4'};
const row=['M001','','','Gi','','','','','','VID','','','','','https://drive.google.com/file/d/abc/view','M001_old.mp4'];
test('previews old and new name for selected unique file',()=>{const [p]=planSelectedDriveSheet([header,row],[file],['Gi'],['VID']);assert.deepEqual(p.changes,[{column:'P',before:'M001_old.mp4',after:'M001_new.mp4'}]);});
test('blocks formulas, conflicting links and duplicates',()=>{for(const bad of [[...row.slice(0,15),'=A1'],[...row.slice(0,14),'https://example.com',row[15]]])assert.equal(planSelectedDriveSheet([header,bad],[file],['Gi'],['VID'])[0].changes.length,0);assert.ok(planSelectedDriveSheet([header,row,row],[file],['Gi'],['VID'])[0].reason.includes('duy nhất'));});
