/** Resolve a selected Drive file using a fresh authorized inventory, never a client URL. */
import {validateReviewedDriveVideo,type ReviewedDriveVideo} from './page-drive-video-reviews';
import type {VideoSnapshot} from './page-video-upload';

type FileEntry={id:string;name:string;mimeType:string;sizeBytes:string|null;modifiedTime:string|null};
export type DriveVideoSelection=FileEntry&{productId:string;folderId:string};
type SourceDependencies={inventory:(rootId:string,scope:{productId:string;folderId:string})=>Promise<{files:FileEntry[]}>;metadata:(fileId:string)=>Promise<VideoSnapshot>};
const validId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,256}$/.test(v);
export async function resolveDriveVideoSelection(rootId:string,selection:DriveVideoSelection,deps:SourceDependencies):Promise<ReviewedDriveVideo>{
 if(!validId(rootId)||!selection||!validId(selection.id)||!validId(selection.productId)||!validId(selection.folderId))throw Error('Invalid Drive selection');
 const inventory=await deps.inventory(rootId,{productId:selection.productId,folderId:selection.folderId});
 const matches=inventory.files.filter(f=>f.id===selection.id);if(matches.length!==1)throw Error('File outside selected Drive subtree or ambiguous');
 const file=matches[0];if(file.name!==selection.name||file.mimeType!==selection.mimeType||file.mimeType!=='video/mp4'||file.sizeBytes!==selection.sizeBytes||file.modifiedTime!==selection.modifiedTime||!file.modifiedTime||!file.sizeBytes||!/^\d+$/.test(file.sizeBytes))throw Error('Drive selection changed');
 const video=await deps.metadata(file.id);
 if(video.id!==file.id||video.name!==file.name||video.mimeType!==file.mimeType||video.size!==Number(file.sizeBytes))throw Error('Drive metadata changed');
 const reviewed={rootId,productId:selection.productId,folderId:selection.folderId,video};
 if(!validateReviewedDriveVideo(reviewed))throw Error('Invalid Drive video');
 return reviewed;
}
export async function revalidateDriveVideo(reviewed:ReviewedDriveVideo,deps:SourceDependencies){
 if(!validateReviewedDriveVideo(reviewed))throw Error('Invalid review');
 const {rootId,productId,folderId,video}=reviewed;
 const inventory=await deps.inventory(rootId,{productId,folderId});
 const matches=inventory.files.filter(file=>file.id===video.id);
 if(matches.length!==1)throw Error('File outside selected Drive subtree or ambiguous');
 const file=matches[0];
 if(file.name!==video.name||file.mimeType!==video.mimeType||file.sizeBytes!==String(video.size))throw Error('Drive inventory changed');
 const current=await deps.metadata(video.id);
 if(current.id!==video.id||current.name!==video.name||current.mimeType!==video.mimeType||current.size!==video.size||current.version!==video.version)throw Error('Reviewed Drive video changed');
 return current;
}
