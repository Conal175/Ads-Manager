import {test} from 'node:test';import assert from 'node:assert/strict';import {resolveDriveVideoSelection,revalidateDriveVideo} from '../src/lib/page-drive-video-source';
const selection={id:'file_1',name:'movie.mp4',mimeType:'video/mp4',sizeBytes:'6',modifiedTime:'2026-11-21T00:00:00Z',productId:'product',folderId:'folder'};
const snapshot={id:'file_1',name:'movie.mp4',mimeType:'video/mp4' as const,size:6,version:'5'};
test('only resolves uniquely inventoried file under configured root and detects changed version',async()=>{
 const deps={inventory:async(root:string,scope:{productId:string;folderId:string})=>{assert.equal(root,'root');assert.deepEqual(scope,{productId:'product',folderId:'folder'});return {files:[selection]};},metadata:async()=>snapshot};
 const review=await resolveDriveVideoSelection('root',selection,deps);assert.equal(review.video.version,'5');await revalidateDriveVideo(review,deps);
 await assert.rejects(revalidateDriveVideo(review,{...deps,metadata:async()=>({...snapshot,version:'6'})}));
 await assert.rejects(resolveDriveVideoSelection('root',selection,{...deps,inventory:async()=>({files:[]})}));
 await assert.rejects(resolveDriveVideoSelection('root',selection,{...deps,inventory:async()=>({files:[selection,selection]})}));
 await assert.rejects(resolveDriveVideoSelection('root',selection,{...deps,inventory:async()=>({files:[{...selection,modifiedTime:'changed'}]})}));
});
