import {driveFolderAccess} from '@/services/drive-inventory';
import {collectPageDriveInventory} from '@/lib/page-drive-inventory';
/** Independent from the root used for creative inventory and sheet sync. */
export function pagePostDriveRoot(existing:string|null|undefined){return process.env.PAGE_POST_DRIVE_ROOT_FOLDER_ID?.trim()||existing?.trim()||'';}
export async function previewPageDriveInventory(raw:string,root:string,scope:{productId:string;folderId:string}){
 const list=await driveFolderAccess(raw,root);return collectPageDriveInventory(root,list,scope);
}
