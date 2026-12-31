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
 if(!/^v\d{2}\.0$/.test(version)||!token||! /^(act_\d+\/ads|\d+(_\d+)?(\/(comments|posts))?)$/.test(path))throw Error('invalid');
 const url=new URL('https://graph.facebook.com/'+version+'/'+path);
 const body=new URLSearchParams(params);if(method==='GET')url.search=body.toString();
 const res=await fetch(url,{method,headers:{Authorization:'Bearer '+token},body:method==='POST'?body:undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 const d=await res.json();
 if(!res.ok||d.error)throw Error('Meta #'+(Number(d.error?.code)||res.status)+(Number(d.error?.error_subcode)?' · '+Number(d.error.error_subcode):''));
 return d;
}
export function postOwned(page:string,id:string){return /^\d{1,30}_\d{1,30}$/.test(id)&&id.startsWith(page+'_')}
export type Job={channel?:string;error?:string;attachment?:string;post:string;message:string;comment:string;when:string;operation:'send'|'hide'|'unhide'|'delete';state:string;result?:string};
export async function deliver(page:string,id:string){
 const result=await pool.query(`update public.ops_records set data=data||'{"state":"sending"}'::jsonb,updated_at=now() where kind='comment' and scope=$1 and ref=$2 and data->>'state'='queued' and (data->>'when')::timestamptz<=now() returning data`,[page,id]);
 if(!result.rowCount)return false;
 const job:Job=result.rows[0].data;
 try{
  const {token}=await pageAccess(page);
  if(!postOwned(page,job.post))throw Error();
  const post=await graph(token,job.post,{fields:'id,from'});
  if(post.id!==job.post||post.from?.id!==page)throw Error();
  if(job.comment){
   if(!/^\d+(_\d+)?$/.test(job.comment))throw Error();
   const details=await graph(token,job.comment,{fields:'id,object{id}'});
   if(details.id!==job.comment||details.object?.id!==job.post)throw Error();
  }
  if(job.operation==='send'){
   const sent=await graph(token,(job.comment||job.post)+'/comments',{message:job.message,...(job.attachment?{attachment_url:job.attachment}:{})},'POST');
   if(!sent.id)throw Error();job.result=sent.id;
  }else{
   if(!job.comment)throw Error();
   const ok=job.operation==='delete'?await graph(token,job.comment,{},'DELETE'):await graph(token,job.comment,{is_hidden:String(job.operation==='hide')},'POST');
   if(ok!==true&&!ok?.success)throw Error();
  }
  job.state='done';
 }catch(e){job.state='verify';job.error=e instanceof Error&&/^Meta #/.test(e.message)?e.message:'Kiểm tra quyền và đối chiếu bài gốc trước khi thử lại.'}
 await saveRecord('comment',page,id,job);
 return job.state==='done';
}

