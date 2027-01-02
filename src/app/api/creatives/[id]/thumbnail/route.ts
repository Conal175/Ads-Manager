import {authorizeApi} from '@/lib/auth/server';
import {catalogMedia,mediaDrive} from '@/services/media-drive';
export const dynamic='force-dynamic';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 const denied=await authorizeApi('operator');if(denied)return denied;
 try{
  const id=Number((await params).id);if(!Number.isSafeInteger(id)||id<=0)return new Response(null,{status:400});
  const item=await catalogMedia(id);if(!item)return new Response(null,{status:404});
  const drive=await mediaDrive(),{file,product}=await drive.inspect(item.drive_file_id);
  if(product!==item.product_code.toUpperCase())return new Response(null,{status:404});
  const {bytes,mime}=await drive.download(file,2_000_000,true);
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':mime,'Cache-Control':'private, max-age=300','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}})}
}
