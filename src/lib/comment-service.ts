import {blocked,statusQuery} from './seed-control';
import {CommentError,detail,type CommentDetail} from './meta-comment-diagnostics';
import {resolvePageToken} from './page-publish-token';
import {pool} from '@/db';
import {saveRecord} from './ops-server';
export const version=process.env.META_GRAPH_API_VERSION?.trim()||'v24.0';
export const readToken=()=>process.env.META_READ_ACCESS_TOKEN?.trim()||process.env.META_SYSTEM_USER_TOKEN?.trim()||'';
export async function pageAccess(page:string){
 const direct=process.env.META_PAGE_ID===page?process.env.META_PAGE_ACCESS_TOKEN?.trim():undefined;
 return resolvePageToken(page,direct||readToken(),version,direct?page:undefined);
}
export async function graph(token:string,path:string,params:Record<string,string>,method='GET'){
 if(!/^v\d{2}\.0$/.test(version)||!token||! /^(me|me\/(permissions|accounts)|act_\d+\/ads|\d+(_\d+)?(\/(comments|posts))?)$/.test(path))throw Error('invalid');
 const url=new URL('https://graph.facebook.com/'+version+'/'+path);
 const body=new URLSearchParams(params);if(method==='GET')url.search=body.toString();
 const res=await fetch(url,{method,headers:{Authorization:'Bearer '+token},body:method==='POST'?body:undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 const d=await res.json();
 if(!res.ok||d.error)throw new CommentError(detail(d.error||{},res.status,token));
 return d;
}
export function postOwned(page:string,id:string){return /^\d{1,30}_\d{1,30}$/.test(id)&&id.startsWith(page+'_')}
export type Job={batch?:string;gap?:number;position?:number;stage?:string;detail?:CommentDetail;channel?:string;error?:string;attachment?:string;post:string;message:string;comment:string;when:string;operation:'send'|'hide'|'unhide'|'delete';state:string;result?:string};
// Apply the same guard to both pollers and the atomic claim. An overdue batch
// must still wait for the previous delivery to finish plus the planned gap.
export const seedDue = `j.data->>'state'='queued' and (j.data->>'when')::timestamptz<=now()
 and (j.data->>'batch' is null or not exists (
   select 1 from public.ops_records prior
    where prior.kind='comment' and prior.scope=j.scope
      and prior.data->>'batch'=j.data->>'batch'
      and (prior.data->>'position')::int < (j.data->>'position')::int
      and prior.data->>'state'<>'cancelled'
      and (prior.data->>'state' in ('queued','sending')
           or prior.updated_at + make_interval(mins => (j.data->>'gap')::int)>now())
 ))`;
export async function deliver(page:string,id:string,batch?:string){
 const client=await pool.connect();
 let job:Job;
 try{
  await client.query('begin');
  // Shared global lock plus exclusive per-page lock until the quota reservation commits.
  await client.query('select pg_advisory_xact_lock_shared(73922,0)');
  await client.query('select pg_advisory_xact_lock(73923,hashtext($1))',[page]);
  const info=(await client.query(statusQuery,[page])).rows[0];
  const result=await client.query(`update public.ops_records as j set data=data||'{"state":"sending"}'::jsonb,updated_at=now()
    where kind='comment' and scope=$1 and ref=$2 and ${seedDue}
    and ($3::text is null or data->>'batch'=$3)
    and (data->>'operation'<>'send' or not $4::boolean) returning data`,[page,id,batch??null,blocked(info)]);
  await client.query('commit');
  if(!result.rowCount)return false;
  job=result.rows[0].data;
 }catch(e){await client.query('rollback');throw e}
 finally{client.release()}
 try{
  job.stage='Quyền Trang';const {token}=await pageAccess(page);
  if(!postOwned(page,job.post))throw Error();
  job.stage='Đọc bài';const post=await graph(token,job.post,{fields:'id,from'});
  if(post.id!==job.post||post.from?.id!==page)throw Error();
  if(job.comment){
   if(!/^\d+(_\d+)?$/.test(job.comment))throw Error();
   const details=await graph(token,job.comment,{fields:'id,object{id}'});
   if(details.id!==job.comment||details.object?.id!==job.post)throw Error();
  }
  if(job.operation==='send'){
   job.stage=job.attachment?'Gửi kèm ảnh':'Gửi văn bản';const sent=await graph(token,(job.comment||job.post)+'/comments',{message:job.message,...(job.attachment?{attachment_url:job.attachment}:{})},'POST');
   if(!sent.id)throw Error();job.result=sent.id;
  }else{
   if(!job.comment)throw Error();
   const ok=job.operation==='delete'?await graph(token,job.comment,{},'DELETE'):await graph(token,job.comment,{is_hidden:String(job.operation==='hide')},'POST');
   if(ok!==true&&!ok?.success)throw Error();
  }
  job.state='done';
 }catch(e){job.state='verify';
 if(e instanceof CommentError){job.detail=e.info;if(!e.info.transient&&e.info.http<500&&[10,100,190,200].includes(e.info.code))job.state='rejected'}
 job.error=e instanceof Error&&/^Meta #/.test(e.message)?e.message:'Kiểm tra quyền và đối chiếu bài gốc trước khi thử lại.'}
 await saveRecord('comment',page,id,job);
 return job.state==='done';
}


export async function permissions(page:string){
 const direct=process.env.META_PAGE_ID===page&&!!process.env.META_PAGE_ACCESS_TOKEN?.trim();
 const base=readToken();
 const [scopes,list,access]=await Promise.all([
  graph(base,'me/permissions',{limit:'100'}).catch(()=>null),
  graph(base,'me/accounts',{fields:'id,tasks',limit:'100'}).catch(()=>null),
  pageAccess(page).catch(()=>null)
 ]);
 const task=list?.data?.find((x:{id:string})=>x.id===page)?.tasks;
 const active=access?await graph(access.token,'me',{fields:'id'}).catch(()=>null):null;
 const scope=(name:string)=>!Array.isArray(scopes?.data)?'chưa xác minh':scopes.data.find((v:{permission:string})=>v.permission===name)?.status==='granted'?'đã cấp':'chưa thấy cấp';
 return ['Trang '+page+' · '+(active?.id===page?'Đúng danh tính':'Chưa xác minh danh tính'),
 direct?'Dùng token riêng của Trang. Các quyền bên dưới thuộc kết nối gốc.':'Dùng kết nối gốc để lấy quyền Trang',
 ...['pages_manage_engagement','pages_read_user_content','pages_read_engagement','pages_show_list'].map(k=>k+' · '+scope(k)),
 'Tác vụ trên Trang · '+(Array.isArray(task)?task.filter((t:unknown)=>typeof t==='string'&&/^[A-Z_]+$/.test(t)).join(', ')||'không có':'chưa xác minh (100 Trang đầu)')];
}
export async function auditPost(page:string,post:string){
 if(!postOwned(page,post))throw Error();
 const {token}=await pageAccess(page);
 const owner=await graph(token,post,{fields:'id,from'});
 if(owner.id!==post||owner.from?.id!==page)throw Error();
 const res=await graph(token,post+'/comments',{fields:'id,from,message,attachment{type,media_type}',limit:'100',filter:'toplevel',order:'reverse_chronological'});
 const jobs=await pool.query("select data from ops_records where kind='comment' and scope=$1 and data->>'post'=$2 and data->>'operation'='send' and coalesce(data->>'comment','')='' order by updated_at desc limit 50",[page,post]);
 type Entry={id:string;from?:{id:string};message?:string;attachment?:{type?:string;media_type?:string}};
 const own:Entry[]=res.data.filter((x:Entry)=>x.from?.id===page);
 return ['Bài '+post+' · Đọc được '+res.data.length+' bình luận trực tiếp'+(res.paging?.next?' (còn trang khác)':''),
 ...jobs.rows.map(({data:j})=>{
 const match=own.find(x=>j.result?x.id===j.result:x.message===j.message);
 return [j.message.slice(0,80),match?'Meta ID '+match.id+' · '+(match.attachment?.media_type||match.attachment?.type||'văn bản'):'Chưa thấy trong kết quả Meta'].join(' · ')
 })];
}
