import {GoogleAuth} from 'google-auth-library';
import {pool} from '@/db';
import {db} from '@/db';
import {systemSettings} from '@/db/schema';
import {resolveEffectiveSecrets} from '@/lib/api-utils';
export type DriveFile={id:string;name:string;mimeType:string;size?:string;modifiedTime?:string;version?:string;md5Checksum?:string;parents?:string[];trashed?:boolean;thumbnailLink?:string;videoMediaMetadata?:{width?:number;height?:number;durationMillis?:string};imageMediaMetadata?:{width?:number;height?:number}};
const validId=(id:string)=>/^[\w-]{1,256}$/.test(id);
export async function mediaDrive(){
 const [settings]=await db.select().from(systemSettings).limit(1);
 const secrets=resolveEffectiveSecrets(settings);
 const root=secrets.googleDriveRootFolderId;
 const {client_email,private_key}=JSON.parse(secrets.googleServiceAccountJson||'{}');
 if(!validId(root)||typeof client_email!=='string'||typeof private_key!=='string')throw Error('Chưa cấu hình Google Drive.');
 const client=await new GoogleAuth({credentials:{client_email,private_key},scopes:['https://www.googleapis.com/auth/drive.readonly']}).getClient();
 const token=(await client.getAccessToken()).token;
 if(!token)throw Error('Không thể xác thực Google Drive.');
 const headers={Authorization:'Bearer '+token};
 const nodes=new Map<string,Promise<DriveFile>>();
 const get=(id:string)=>{
  if(!validId(id))throw Error('ID Drive không hợp lệ.');
  if(!nodes.has(id))nodes.set(id,(async()=>{
   const fields='id,name,mimeType,size,modifiedTime,version,md5Checksum,parents,trashed,thumbnailLink,videoMediaMetadata(width,height,durationMillis),imageMediaMetadata(width,height)';
   const r=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?supportsAllDrives=true&fields='+encodeURIComponent(fields),{headers,redirect:'error',signal:AbortSignal.timeout(10000),cache:'no-store'});
   if(!r.ok)throw Error(r.status===404||r.status===403?'Không đọc được file hoặc đã mất quyền.':'Lỗi đọc Drive.');
   const data=await r.json();if(data.id!==id||data.trashed!==false)throw Error('File không còn khả dụng.');
   return data as DriveFile;
  })());
  return nodes.get(id)!;
 };
 async function inspect(id:string){
  const file=await get(id);
  if(!/^(video|image)\//.test(file.mimeType)||!file.size||!/^\d+$/.test(file.size)||!Number.isSafeInteger(Number(file.size))||!Number(file.size))throw Error('Không phải file media hợp lệ.');
  const names:string[]=[],seen=new Set([id]);let parent=file.parents?.[0];
  while(parent&&parent!==root&&names.length<24){
   if(seen.has(parent))throw Error('Thư mục Drive không hợp lệ.');
   seen.add(parent);const folder=await get(parent);if(folder.mimeType!=='application/vnd.google-apps.folder')throw Error('Thư mục không hợp lệ.');
   names.unshift(folder.name);parent=folder.parents?.[0];
  }
  if(parent!==root||!names.length)throw Error('File nằm ngoài kho Drive đã cấu hình.');
  const dimensions=file.videoMediaMetadata||file.imageMediaMetadata;
  return {file,path:names.join('/'),product:names[0].trim().toUpperCase(),size:Number(file.size),duration:Math.round(Number(file.videoMediaMetadata?.durationMillis||0)/1000),width:dimensions?.width||0,height:dimensions?.height||0};
 }
 async function download(file:DriveFile,max:number,thumbnail=false){
  let url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(file.id)+'?alt=media&supportsAllDrives=true';
  if(thumbnail){
   if(!file.thumbnailLink)throw Error('Drive chưa tạo ảnh thu nhỏ.');
   const u=new URL(file.thumbnailLink);
   if(u.protocol!=='https:'||u.username||u.password||u.port||!/(^|\.)googleusercontent\.com$/i.test(u.hostname))throw Error('Đường dẫn thumbnail không hợp lệ.');
   url=u.href;
  }
  const res=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(thumbnail?10000:60000),cache:'no-store'});
  const mime=res.headers.get('content-type')?.split(';')[0]||'';
  if(!res.ok||!res.body||Number(res.headers.get('content-length')||0)>max||thumbnail&&!/^image\/(jpeg|png|gif|webp)$/.test(mime))throw Error('Không tải được nội dung Drive.');
  const reader=res.body.getReader();const parts:Uint8Array[]=[];let size=0;
  try{while(true){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>max){await reader.cancel();throw Error('File vượt giới hạn.')}parts.push(r.value)}}finally{reader.releaseLock()}
  return {bytes:Buffer.concat(parts),mime:thumbnail?mime:file.mimeType};
 }
 return {inspect,download,secrets};
}
export async function catalogMedia(id:number){
 const {rows:[row]}=await pool.query('select c.*,p.code as product_code from creatives c join products p on p.id=c.product_id where c.id=$1',[id]);
 return row as {id:number;creative_code:string;drive_file_id:string;drive_folder_path:string;file_name:string;media_type:string;file_size_mb:number;duration_sec:number;product_code:string;hook_angle:string}|undefined;
}
