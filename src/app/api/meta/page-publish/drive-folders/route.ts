import {authorizeApi} from '@/lib/auth/server';
import {db} from '@/db';import {systemSettings} from '@/db/schema';import {resolveEffectiveSecrets} from '@/lib/api-utils';
import {driveFolderAccess} from '@/services/drive-inventory';import {pagePostDriveRoot,previewPageDriveInventory} from '@/services/page-drive-inventory';
export const dynamic='force-dynamic';
const valid=(s:unknown):s is string=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,256}$/.test(s);
const reply=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(req:Request){
 const denied=await authorizeApi('admin',true);if(denied)return denied;
 try{const body=await req.json();const [settings]=await db.select().from(systemSettings).limit(1);const secrets=resolveEffectiveSecrets(settings),root=pagePostDriveRoot(secrets.googleDriveRootFolderId),raw=secrets.googleServiceAccountJson;
  if(!valid(root)||!raw)return reply({error:'Chưa cấu hình Drive.'},400);
  if(body.action==='folders'){
   const list=await driveFolderAccess(raw,root);const folder='application/vnd.google-apps.folder';
   const roots=(await list(root)).filter(item=>item.mimeType===folder);
   if(!body.productId)return reply({folders:[{id:root,name:'Toàn bộ thư mục gốc'},...roots.map(({id,name})=>({id,name}))]});
   if(!valid(body.productId))return reply({error:'Thư mục không hợp lệ.'},400);
   if(body.productId===root)return reply({folders:[{id:root,name:'Toàn bộ thư mục gốc'}]});
   if(!roots.some(item=>item.id===body.productId))return reply({error:'Thư mục không thuộc phạm vi Drive.'},403);
   const children=(await list(body.productId)).filter(item=>item.mimeType===folder&&!!item.name.trim());
   return reply({folders:[{id:body.productId,name:'Tất cả trong thư mục này'},...children.map(({id,name})=>({id,name}))]});
  }
  if(body.action==='files'&&valid(body.productId)&&valid(body.folderId))return reply(await previewPageDriveInventory(raw,root,{productId:body.productId,folderId:body.folderId}));
  return reply({error:'Thao tác không hợp lệ.'},400);
 }catch{return reply({error:'Không thể đọc thư mục Drive. Kiểm tra quyền truy cập của tài khoản kết nối.'},502);}
}
