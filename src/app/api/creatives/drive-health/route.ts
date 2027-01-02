import {authorizeApi} from '@/lib/auth/server';
import {pool} from '@/db';
import {catalogMedia,mediaDrive} from '@/services/media-drive';
import {validMediaIds} from '@/lib/media-workspace';
export const maxDuration=120;
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(req:Request){
 const denied=await authorizeApi('operator',true);if(denied)return denied;
 try{
  const b=await req.json();
  if(!validMediaIds(b.ids)||b.ids.length>20||!['inspect','refresh'].includes(b.action)||b.action==='refresh'&&(!b.confirm||!b.versions||typeof b.versions!=='object'))return json({error:'Chọn tối đa 20 file; cần kiểm tra trước khi cập nhật.'},400);
  const drive=await mediaDrive(),results=[];
  // Bounded concurrency and no Drive writes. Every refresh re-checks the file and folder.
  for(let i=0;i<b.ids.length;i+=4)results.push(...await Promise.all(b.ids.slice(i,i+4).map(async(id:number)=>{
   try{
    const c=await catalogMedia(id);if(!c)throw Error('Không tìm thấy Media.');
    const d=await drive.inspect(c.drive_file_id),f=d.file;
    const previous=(await pool.query("select data from ops_records where kind='media_drive_version' and scope='shared' and ref=$1",[String(id)])).rows[0]?.data;
    const version=JSON.stringify([f.id,f.version,f.modifiedTime,f.md5Checksum,f.name,d.path,f.size,f.mimeType]);
    const flags:string[]=[];
    if(f.name!==c.file_name)flags.push('Đổi tên');
    if(d.path!==c.drive_folder_path)flags.push('Chuyển thư mục');
    if(Math.abs(d.size/1e6-c.file_size_mb)>.01||d.duration!==c.duration_sec)flags.push('Thay đổi dung lượng/thời lượng');
    if(previous&&previous.version!==version)flags.push('Phiên bản Drive thay đổi');
    const code=/^(M\d+)(?=[_.-]|$)/i.exec(f.name)?.[1]?.toUpperCase();
    const conflict=d.product!==c.product_code.toUpperCase()||!f.mimeType.startsWith(c.media_type+'/')||code!==c.creative_code.toUpperCase();
    if(conflict)flags.push('Khác mã, sản phẩm hoặc loại — không tự cập nhật');
    if(b.action==='refresh'){
     if(conflict||b.versions[String(id)]!==version)throw Error('File đã thay đổi hoặc xung đột. Kiểm tra lại.');
     const conn=await pool.connect();
     try{
      await conn.query('begin');
      const updated=await conn.query('update creatives set file_name=$2,drive_folder_path=$3,file_size_mb=$4,duration_sec=$5,size_warning=$4>=80,synced_at=now() where id=$1 and drive_file_id=$6 and product_id=(select id from products where code=$7) and creative_code=$8 and media_type=$9 and file_name=$10 and drive_folder_path=$11 returning id',[id,f.name,d.path,d.size/1e6,d.duration,c.drive_file_id,c.product_code,c.creative_code,c.media_type,c.file_name,c.drive_folder_path]);
      if(!updated.rowCount)throw Error('Dữ liệu vừa thay đổi.');
      await conn.query("insert into ops_records(kind,scope,ref,data) values('media_drive_version','shared',$1,$2) on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now()",[String(id),JSON.stringify({version,driveVersion:f.version,modifiedTime:f.modifiedTime,width:d.width,height:d.height,checkedAt:new Date().toISOString()})]);
      await conn.query('commit');
     }catch(e){await conn.query('rollback');throw e}finally{conn.release()}
    }
    return {id,ok:true,conflict,flags,version,name:f.name,path:d.path,mb:d.size/1e6,duration:d.duration,width:d.width,height:d.height,modifiedTime:f.modifiedTime,baseline:!!previous,refreshed:b.action==='refresh'};
   }catch(e){return {id,ok:false,conflict:true,flags:[e instanceof Error?e.message:'Không kiểm tra được Drive.']}}
  })));
  return json({results});
 }catch{return json({error:'Không thể kiểm tra kho Drive. Kiểm tra kết nối và thử lại.'},502)}
}
