import {GoogleAuth} from 'google-auth-library';
import {previewPageDriveInventory} from '@/services/page-drive-inventory';
import {MAX_POST_MEDIA_BYTES,type PreparedMedia,validatePostMedia} from '@/lib/page-post-media';
/** Re-scan the authorized subtree and verify immutable metadata before reading bytes. */
export async function loadDrivePostMedia(raw:string,root:string,selection:{id:string;name:string;mimeType:string;sizeBytes:string|null;modifiedTime:string|null;productId:string;folderId:string}):Promise<PreparedMedia>{
 const valid=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,256}$/.test(v);
 if(!valid(selection.id)||!valid(selection.productId)||!valid(selection.folderId))throw new Error('File Drive không hợp lệ.');
 const inventory=await previewPageDriveInventory(raw,root,{productId:selection.productId,folderId:selection.folderId});
 const matches=inventory.files.filter(f=>f.id===selection.id);
 if(matches.length!==1)throw new Error('Không tìm thấy file duy nhất trong thư mục đã chọn.');
 const file=matches[0];
 if(file.name!==selection.name||file.mimeType!==selection.mimeType||file.sizeBytes!==selection.sizeBytes||file.modifiedTime!==selection.modifiedTime)throw new Error('File Drive đã thay đổi. Hãy quét và chọn lại.');
 if(!file.sizeBytes||!/^\d+$/.test(file.sizeBytes)||Number(file.sizeBytes)>MAX_POST_MEDIA_BYTES||Number(file.sizeBytes)===0)throw new Error('Chỉ hỗ trợ một file tối đa 3 MB trong phiên bản này.');
 const parsed=JSON.parse(raw) as {client_email?:unknown;private_key?:unknown};
 if(typeof parsed.client_email!=='string'||typeof parsed.private_key!=='string')throw new Error('Cấu hình Drive không hợp lệ.');
 const auth=new GoogleAuth({credentials:{client_email:parsed.client_email,private_key:parsed.private_key},scopes:['https://www.googleapis.com/auth/drive.readonly']});const client=await auth.getClient();
 const result=await client.request<ArrayBuffer>({url:`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`,responseType:'arraybuffer',timeout:30000,maxContentLength:MAX_POST_MEDIA_BYTES});
 const bytes=new Uint8Array(result.data);if(bytes.length!==Number(file.sizeBytes))throw new Error('Kích thước Drive đã thay đổi, hãy chọn lại.');
 const media={name:file.name,mimeType:file.mimeType as PreparedMedia['mimeType'],bytes};const invalid=validatePostMedia(media);if(invalid)throw new Error(invalid);return media;
}
