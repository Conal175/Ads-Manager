import {GoogleAuth} from 'google-auth-library';
import {pool} from '@/db';
import {createDriveVideoReader} from '@/lib/drive-video-reader';
import {sendAdVideo,underDriveRoot,videoState} from '@/lib/drive-ad-video';
import {graphAds,validId} from '@/lib/meta-ad-management';
import {requirePlan,PlanError} from '@/lib/paused-plan';

type Input={creativeId:number;product:string;account:string;actor:string;raw:string;root:string;token:string;version:string;upload:boolean;selection?:string};
export async function prepareDriveVideo(x:Input){
 requirePlan(Number.isSafeInteger(x.creativeId)&&x.creativeId>0,'Chọn một video Drive trong thư viện.');
 requirePlan(x.raw&&x.root,'Chưa cấu hình Google Drive trên máy chủ.');
 const {rows:[item]}=await pool.query("select c.drive_file_id from creatives c join products p on p.id=c.product_id where c.id=$1 and p.code=$2 and lower(c.media_type)='video'",[x.creativeId,x.product]);
 requirePlan(item,'Video không thuộc sản phẩm đã chọn.');
 const fileId=item.drive_file_id;
 try{
  const {client_email,private_key}=JSON.parse(x.raw);
  requirePlan(client_email&&private_key,'Kiểm tra tài khoản dịch vụ Google Drive.');
  const client=await new GoogleAuth({credentials:{client_email,private_key},scopes:['https://www.googleapis.com/auth/drive.readonly']}).getClient();
  const verify=async()=>requirePlan(await underDriveRoot(fileId,x.root,async id=>{
   const {data}=await client.request<{parents?:string[];trashed:boolean}>({url:'https://www.googleapis.com/drive/v3/files/'+id+'?fields=parents,trashed&supportsAllDrives=true',timeout:8000,redirect:'error',retry:false});
   return data.trashed===false?data.parents?.[0]:undefined;
  }),'Video nằm ngoài thư mục Drive đã cấu hình hoặc đã bị xóa.');
  await verify();
  const reader=createDriveVideoReader(fileId,async opts=>{
   const res=await client.request({...opts,timeout:60000,retry:false,redirect:'error'});
   return {data:res.data,status:res.status,headers:res.headers};
  });
  const file=await reader.metadata();
  const key=[x.account,file.id,file.version];
  const selection=JSON.stringify([...key,file.name,file.size]);
  const where='account_id=$1 and file_id=$2 and drive_version=$3';
  const {rows:[old]}=await pool.query('select state,video_id from public.launcher_drive_uploads where '+where,key);
  if(old&&old.state!=='rejected'){
   requirePlan(validId(old.video_id),'Video đang tải hoặc chưa rõ kết quả. Kiểm tra thư viện Meta trước khi dùng lại. Hệ thống không gửi trùng.');
   let video;
   try{video=await graphAds(x.token,x.version,old.video_id,{fields:'id,status,picture,thumbnails{uri,is_preferred}'})}
   catch{throw new PlanError('Đã tải video '+old.video_id+'. Meta chưa cho đọc trạng thái. Đợi một chút rồi kiểm tra lại quyền video.')}
   requirePlan(video.id===old.video_id,'Sai ID video Meta.');
   const status=videoState(video);
   requirePlan(status.state!=='error','Meta không xử lý được video. Kiểm tra mã hóa MP4 và chọn phiên bản mới.');
   if(status.state==='processing')return {drive:{state:'processing',name:file.name,id:old.video_id}};
   if(old.state!=='ready')await pool.query("update public.launcher_drive_uploads set state='ready',updated_at=now() where "+where,key);
   return {id:old.video_id as string,cover:status.cover};
  }
  if(!x.upload)return {drive:{state:'review',name:file.name,size:file.size,selection}};
  requirePlan(x.selection===selection,'Video đã thay đổi. Đóng cửa sổ và rà soát lại.');
  const bytes=await reader.readRange(0,file.size);
  await verify();
  const latest=await reader.metadata();
  requirePlan(latest.version===file.version&&latest.size===file.size,'Tệp vừa thay đổi, chưa gửi Meta.');
  const claim=await pool.query(`insert into public.launcher_drive_uploads(account_id,file_id,drive_version,actor_id,state)
   values($1,$2,$3,$4,'sending') on conflict(account_id,file_id,drive_version)
   do update set state='sending',actor_id=$4,updated_at=now() where launcher_drive_uploads.state='rejected' returning account_id`,[...key,x.actor]);
  requirePlan(claim.rowCount,'Đã có lệnh tải video này. Đóng và kiểm tra lại.');
  const result=await sendAdVideo(x.token,x.version,x.account,file,bytes);
  try{
   await pool.query("update public.launcher_drive_uploads set state=$4,video_id=$5,updated_at=now() where "+where,[...key,result.state,result.state==='processing'?result.id:null]);
  }catch{throw new PlanError('Không ghi được kết quả tải. Kiểm tra thư viện Meta trước khi tiếp tục.')}
  if(result.state==='rejected')throw new PlanError('Meta từ chối tải video (mã '+result.code+'). Kiểm tra quyền ads_management và định dạng file.');
  if(result.state!=='processing')throw new PlanError('Không rõ kết quả tải lên Meta. Kiểm tra thư viện video TKQC, không tải lại tự động.');
  return {drive:{state:'processing',name:file.name,id:result.id}};
 }catch(e){
  if(e instanceof PlanError)throw e;
  throw new PlanError('Không đọc được video Drive. Kiểm tra quyền thư mục và tệp MP4 dưới 100 MB.');
 }
}
