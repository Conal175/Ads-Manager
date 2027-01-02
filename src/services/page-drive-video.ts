import {GoogleAuth} from 'google-auth-library';
import {previewPageDriveInventory} from '@/services/page-drive-inventory';
import {createDriveVideoReader} from '@/lib/drive-video-reader';
import {resolveDriveVideoSelection,revalidateDriveVideo,type DriveVideoSelection} from '@/lib/page-drive-video-source';
import {validateReviewedDriveVideo,type ReviewedDriveVideo} from '@/lib/page-drive-video-reviews';

/** Read-only Drive access. Revalidates configured root, subtree and reviewed version. */
export async function createPageDriveVideoService(raw:string,rootId:string){
 if(!/^[A-Za-z0-9_-]{1,256}$/.test(rootId))throw Error('Invalid configured root');
 const credentials=JSON.parse(raw) as {client_email?:unknown;private_key?:unknown};
 if(typeof credentials.client_email!=='string'||typeof credentials.private_key!=='string')throw Error('Invalid credentials');
 const auth=new GoogleAuth({credentials:{client_email:credentials.client_email,private_key:credentials.private_key},scopes:['https://www.googleapis.com/auth/drive.readonly']});
 const client=await auth.getClient();
 const reader=(id:string)=>createDriveVideoReader(id,async options=>{
  const result=await client.request({...options,redirect:'error',retry:false});
  return {status:result.status,data:result.data,headers:result.headers};
 });
 const deps={inventory:(root:string,scope:{productId:string;folderId:string})=>previewPageDriveInventory(raw,root,scope),metadata:async(id:string)=>reader(id).metadata()};
 return {
  async review(selection:DriveVideoSelection){return resolveDriveVideoSelection(rootId,selection,deps);},
  async open(reviewed:ReviewedDriveVideo){
   if(!validateReviewedDriveVideo(reviewed)||reviewed.rootId!==rootId)throw Error('Configured Drive root changed');
   await revalidateDriveVideo(reviewed,deps);
   const source=reader(reviewed.video.id);
   const video=await source.metadata();
   if(video.id!==reviewed.video.id||video.name!==reviewed.video.name||video.size!==reviewed.video.size||video.version!==reviewed.video.version||video.mimeType!==reviewed.video.mimeType)throw Error('Drive video changed');
   return source;
  },
 };
}
