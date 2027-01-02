import {createHash} from 'node:crypto';
import {GoogleAuth} from 'google-auth-library';
import {pool} from '@/db';
import {authorizeApi} from '@/lib/auth/server';
import {manualSyncAllowed} from '@/lib/media-sheet-bulk';
import {planSelectedDriveSheet} from '@/lib/selected-drive-sheet-plan';
import {previewDriveInventory} from '@/services/drive-inventory';

export const dynamic='force-dynamic';
export const maxDuration=60;
const sheetId='1fJHNeYryZq-L5rSp3Ek3eXOiVTIDdsbXq3iua4Nm7Ns';
const title='Quản Lý Media & Tạo Tên';
const headers={'Cache-Control':'private, no-store'};
export async function POST(request:Request){
 const denied=await authorizeApi('operator',true);if(denied)return denied;
 let body: {ids?:unknown;scope?:{productId?:unknown;folderId?:unknown};action?:unknown;confirm?:unknown;hash?:unknown};try{body=await request.json();}catch{return Response.json({error:'Yêu cầu không hợp lệ.'},{status:400});}
 const ids=body?.ids,scope=body?.scope;
 if(!Array.isArray(ids)||ids.length<1||ids.length>50||new Set(ids).size!==ids.length||ids.some((x:unknown)=>typeof x!=='string'||!/^[A-Za-z0-9_-]{1,200}$/.test(x))||!scope||typeof scope.productId!=='string'||typeof scope.folderId!=='string'||![scope.productId,scope.folderId].every(x=>/^[A-Za-z0-9_-]{1,200}$/.test(x))||(typeof body.action!=='string'||!['preview','apply'].includes(body.action)))return Response.json({error:'Lựa chọn không hợp lệ.'},{status:400});
 if(body.action==='apply' && (body.confirm!==true||typeof body.hash!=='string'||!/^[a-f0-9]{64}$/.test(body.hash)))return Response.json({error:'Hãy xem trước và xác nhận.'},{status:400});
 const db=await pool.connect();let writing=false;
 try{
  await db.query('BEGIN');
  const lock=await db.query<{locked:boolean}>("SELECT pg_try_advisory_xact_lock(hashtext('ads-manager-media-sheet-sync')) AS locked");
  if(!lock.rows[0]?.locked)return Response.json({error:'Đồng bộ khác đang chạy; hãy thử lại.'},{status:409});
  const settings=await db.query<{google_service_account_json:string|null;google_drive_root_folder_id:string|null}>('SELECT google_service_account_json,google_drive_root_folder_id FROM public.system_settings ORDER BY id LIMIT 1');
  const raw=settings.rows[0]?.google_service_account_json?.trim()||process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  const root=settings.rows[0]?.google_drive_root_folder_id?.trim()||process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim();
  if(!raw||!root)throw new Error('Thiếu cấu hình Drive');
  const cred=JSON.parse(raw);if(typeof cred.client_email!=='string'||typeof cred.private_key!=='string')throw new Error('Tài khoản Google không hợp lệ');
  const client=await new GoogleAuth({credentials:{client_email:cred.client_email,private_key:cred.private_key},scopes:['https://www.googleapis.com/auth/spreadsheets']}).getClient();
  const base=`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}`;
  const meta=await client.request<{sheets?:{properties?:{title?:string;gridProperties?:{rowCount?:number}}}[]}>({url:`${base}?fields=sheets.properties(title,gridProperties.rowCount)`,timeout:10000});
  const count=meta.data.sheets?.find(s=>s.properties?.title===title)?.properties?.gridProperties?.rowCount;
  if(!count||count>10000)throw new Error('Không tìm thấy Sheet');
  const validScope={productId:scope.productId as string,folderId:scope.folderId as string};
  async function snapshot(){
   const params=new URLSearchParams({valueRenderOption:'FORMULA'});[`'${title}'!A1:P${count}`,"'Cấu Hình Dropdown'!B2:B1000","'Cấu Hình Dropdown'!G2:G1000"].forEach(r=>params.append('ranges',r));
   const [inventory,response,catalog]=await Promise.all([previewDriveInventory(raw!,root!,validScope),client.request<{valueRanges?:{values?:unknown[][]}[]}>({url:`${base}/values:batchGet?${params}`,timeout:15000}),db.query<{id:number;code:string;product:string;drive_id:string}>(`select c.id,c.creative_code as code,p.code as product,c.drive_file_id as drive_id from public.creatives c join public.products p on p.id=c.product_id order by c.id`)]);
   const ranges=response.data.valueRanges;if(!ranges||ranges.length!==3)throw new Error('Không đọc đủ Sheet');
   const selected=(ids as string[]).map((id:string)=>{const found=inventory.files.filter(f=>f.id===id);if(found.length!==1)throw new Error('File đã thay đổi hoặc không còn trong thư mục');return found[0];});
   for(const f of selected){
    const code=/^(M\d+)(?=[_.-]|$)/i.exec(f.name)?.[1].toUpperCase();
    const fileRows=catalog.rows.filter(c=>c.drive_id===f.id),codeRows=catalog.rows.filter(c=>c.code.trim().toUpperCase()===code);
    if(!code||inventory.files.filter(x=>/^(M\d+)(?=[_.-]|$)/i.exec(x.name)?.[1].toUpperCase()===code).length!==1||fileRows.length>1||codeRows.length>1||fileRows.some(c=>c.code.trim().toUpperCase()!==code||c.product.trim().toUpperCase()!==f.productCode)||codeRows.some(c=>c.drive_id!==f.id))throw new Error(`File ${f.name} không khớp hoặc trùng mã trong kho/thư mục`);
    if(body.action==='apply'&&fileRows.length!==1)throw new Error(`File ${f.name} chưa được nhập vào kho`);
   }
   const sheet=ranges[0].values??[],products=(ranges[1].values??[]).map(r=>String(r[0]??'')),formats=(ranges[2].values??[]).map(r=>String(r[0]??''));
   const rows=planSelectedDriveSheet(sheet,selected,products,formats);
   const hash=createHash('sha256').update(JSON.stringify([sheet,products,formats,selected,validScope])).digest('hex');
   return {rows,hash,selected};
  }
  const first=await snapshot();
  if(body.action==='preview')return Response.json(first,{headers});
  if(!manualSyncAllowed(new Date()))return Response.json({error:'Không đồng bộ thủ công từ 03:00–04:00 giờ Việt Nam.'},{status:409});
  if(first.hash!==body.hash)return Response.json({error:'Drive hoặc Sheet đã thay đổi. Hãy xem trước lại.'},{status:409});
  const second=await snapshot();
  if(second.hash!==first.hash||!manualSyncAllowed(new Date()))return Response.json({error:'Dữ liệu hoặc khung giờ đã thay đổi. Hãy xem trước lại.'},{status:409});
  const updates=second.rows.flatMap(r=>r.changes.map(c=>({range:`'${title}'!${c.column}${r.row}`,values:[[c.after]]})));
  if(updates.length){writing=true;await client.request({url:`${base}/values:batchUpdate`,method:'POST',timeout:15000,retry:false,data:{valueInputOption:'RAW',data:updates}});writing=false;}
  // Only names of selected files verified against the current catalog may be refreshed.
  for(const file of second.selected.filter(f=>second.rows.some(r=>r.fileId===f.id && (r.reason==='Đã khớp'||r.changes.length>0))))await db.query('update public.creatives set file_name=$1 where drive_file_id=$2',[file.name,file.id]);
  await db.query('COMMIT');
  return Response.json({updatedCells:updates.length,rows:second.rows},{headers});
 }catch(e){console.error('selected sheet sync failed',e instanceof Error?e.message:'unknown');return Response.json({error:writing?'Chưa rõ kết quả ghi Sheet. Kiểm tra Sheet trước khi thử lại.':body.action==='apply'?'Không thể hoàn tất. Nếu đã nhập kho hoặc ghi Sheet, hãy kiểm tra trước khi xem lại.':'Không thể xem trước: kiểm tra kết nối, mã trùng và cấu trúc Sheet.'},{status:502});}
 finally{await db.query('ROLLBACK').catch(()=>{});db.release();}
}
