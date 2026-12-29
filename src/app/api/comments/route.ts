import {authorizeApi} from '@/lib/auth/server';
import {createPageReader} from '@/lib/meta-pages';
import {pool} from '@/db';
import {validId} from '@/lib/meta-ad-management';
import {saveRecord} from '@/lib/ops-server';
import {version,readToken,pageAccess,graph,postOwned,deliver,type Job} from '@/lib/comment-service';
import {createHash} from 'node:crypto';
export const maxDuration=60;
const fail=(error:string)=>Response.json({error},{status:400});
export async function POST(req:Request){
 const denied=await authorizeApi('admin',true);if(denied)return denied;
 try{
  const {action,page,post,account,after,comment,operation,when,message,name,tag,confirmed,id,attachment}=await req.json();
  if(action==='pages'){
   const direct=process.env.META_PAGE_ACCESS_TOKEN?.trim(),pid=process.env.META_PAGE_ID?.trim();
   const reader=await createPageReader(readToken()||direct||'',version,fetch,readToken()?undefined:pid);
   const list=await reader.listPages().catch(()=>({pages:[] as {id:string;name:string}[],more:true}));
   if(direct&&pid&&validId(pid)&&!list.pages.some(p=>p.id===pid))list.pages.push({id:pid,name:'Trang '+pid});
   return Response.json(list);
  }
  if(!validId(page))return fail('Chọn Trang.');
  if(action==='records'){
   const r=await pool.query("select ref,kind,data,updated_at from public.ops_records where scope=$1 and kind in ('template','comment','tag') order by updated_at desc limit 500",[page]);
   return Response.json({items:r.rows,cron:!!process.env.CRON_SECRET});
  }
  if(action==='template'&&typeof name==='string'&&name.trim()&&name.length<=100&&typeof message==='string'&&message.trim()&&message.length<=3000){
   await saveRecord('template',page,crypto.randomUUID(),{name,message});return Response.json({ok:true})
  }
  if(action==='cancel'&&confirmed===true){
   const r=await pool.query(`update public.ops_records set data=data||'{"state":"cancelled"}'::jsonb where kind='comment' and scope=$1 and ref=$2 and data->>'state'='queued'`,[page,id]);
   return r.rowCount?Response.json({ok:true}):fail('Lịch đã thay đổi. Kiểm tra lịch sử.');
  }
  const cursor:Record<string,string>={limit:'50'};
  if(after){if(typeof after!=='string'||after.length>1500||after.includes('access_token'))throw Error();cursor.after=after}
  if(action==='posts'||action==='ads'){
   const ads=action==='ads';
   if(ads&&!validId(account))return fail('Nhập ID tài khoản quảng cáo.');
   const token=ads?readToken():(await pageAccess(page)).token;
   const items=new Map<string,{id:string;title:string;ads:string[]}>();
   let next='';
   for(let i=0;i<(ads?5:1);i++){
    const res=await graph(token,ads?'act_'+account+'/ads':page+'/posts',{...cursor,fields:ads?'id,name,effective_status,creative{effective_object_story_id}':'id,message,created_time'});
    for(const row of res.data){
     const pid=ads?row.creative?.effective_object_story_id:row.id;if(!postOwned(page,pid))continue;
     const item=items.get(pid)||{id:pid,title:ads?row.name:row.message||row.created_time,ads:[] as string[]};
     if(ads)item.ads.push(row.name+' · '+row.id+' · '+row.effective_status);
     items.set(pid,item);
    }
    next=res.paging?.next?res.paging.cursors?.after||'':'';
    if(!next||next===cursor.after||items.size>=50)break;cursor.after=next;
   }
   return Response.json({items:[...items.values()],after:next});
  }
  if(!postOwned(page,post))return fail('Bài viết không thuộc Fanpage.');
  if(action==='list'){
   const {token}=await pageAccess(page);
   const details=await graph(token,post,{fields:'id,message,permalink_url,full_picture'});
   const res=await graph(token,post+'/comments',{...cursor,fields:'id,message,created_time,from,is_hidden,comments.limit(30){from,id,message}',filter:'toplevel',summary:'true'});
   return Response.json({title:details.message,picture:details.full_picture,url:details.permalink_url,count:res.summary?.total_count,after:res.paging?.next?res.paging.cursors?.after:null,
    items:res.data.map((x:{id:string;message:string;created_time:string;from?:{id:string;name:string};is_hidden:boolean;comments?:{data:{from?:{id:string;name:string};message:string}[];paging?:{next?:string}}})=>({
     id:x.id,text:x.message,time:x.created_time,author:x.from?.name,own:x.from?.id===page,hidden:x.is_hidden,replies:x.comments?.data.map(r=>({text:r.message,own:r.from?.id===page,name:r.from?.name}))||[],more:!!x.comments?.paging?.next}))});
  }
  if(comment&&!/^\d+(_\d+)?$/.test(comment))throw Error();
  if(action==='tag'&&comment&&['Hỏi giá','Đặt hàng','Tư vấn','Đã xử lý',''].includes(tag)){
   await saveRecord('tag',page,comment,{tag,post});return Response.json({ok:true})
  }
  if(action!=='submit'||confirmed!==true||!['send','hide','unhide','delete'].includes(operation)||typeof message!=='string'||message.length>3000||(operation==='send'?!message.trim():!comment))return fail('Kiểm tra nội dung và xác nhận thao tác.');
  if(when&&(!process.env.CRON_SECRET||operation!=='send'||!Number.isFinite(Date.parse(when))||Date.parse(when)<=Date.now()))return fail('Kiểm tra lịch và cấu hình CRON_SECRET.');
  if(attachment){
   const image=new URL(attachment);
   if(image.protocol!=='https:'||image.username||image.password||attachment.length>2048||operation!=='send')return fail('Chọn ảnh công khai dùng HTTPS.');
  }
  const job:Job={post,attachment:attachment||undefined,comment:comment||'',operation,message:operation==='send'?message.trim():'',state:'queued',when:when||new Date().toISOString()};
  const ref=createHash('sha256').update(JSON.stringify([post,job.comment,operation,job.message,job.attachment,operation==='send'?'':id])).digest('hex');
  const r=await pool.query(`insert into public.ops_records(kind,scope,ref,data) values('comment',$1,$2,$3) on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now() where ops_records.data->>'state'='cancelled' returning ref`,[page,ref,JSON.stringify(job)]);
  if(!r.rowCount)return fail('Nội dung đã gửi hoặc chờ xử lý. Kiểm tra lịch sử để tránh trùng.');
  if(!when&&!await deliver(page,ref))return fail('Chưa xác nhận được kết quả. Kiểm tra quyền Trang và bài gốc trước khi tiếp tục.');
  return Response.json({ok:true});
 }catch{return fail('Không thể hoàn tất. Kiểm tra quyền Trang, token và lịch sử trước khi thử lại.')}
}
