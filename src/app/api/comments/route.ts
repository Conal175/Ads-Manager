import {blocked,limits,wake} from '@/lib/seed-control';
import {timingError} from '@/lib/seed-timing';
import {resolveInput} from '@/lib/seed-input';
import {resolveSession} from '@/lib/auth/identity';
import {authClient,sameOrigin} from '@/lib/auth/server';
import {createPageReader} from '@/lib/meta-pages';
import {pool} from '@/db';
import {validId} from '@/lib/meta-ad-management';
import {saveRecord} from '@/lib/ops-server';
import {permissions,auditPost,version,readToken,pageAccess,graph,postOwned,deliver,type Job} from '@/lib/comment-service';
import {createHash} from 'node:crypto';
export const maxDuration=60;
const fail=(error:string)=>Response.json({error},{status:400});
export async function POST(req:Request){
 try{
  if(!await sameOrigin())return Response.json({error:'Nguồn không hợp lệ.'},{status:403});
  const identity=await resolveSession(await authClient());
  if(!identity.authenticated||!identity.user||identity.role!=='admin')return Response.json({error:'Cần quyền quản trị.'},{status:identity.authenticated?403:401});
  const body=await req.json();const {action,page,post,account,after,comment,operation,when,message,name,tag,confirmed,id,attachment}=body;
  if(action==='pages'){
   const direct=process.env.META_PAGE_ACCESS_TOKEN?.trim(),pid=process.env.META_PAGE_ID?.trim();
   const reader=await createPageReader(readToken()||direct||'',version,fetch,readToken()?undefined:pid);
   const list=await reader.listPages().catch(()=>({pages:[] as {id:string;name:string}[],more:true}));
   if(direct&&pid&&validId(pid)&&!list.pages.some(p=>p.id===pid))list.pages.push({id:pid,name:'Trang '+pid});
   return Response.json(list);
  }
  if(action==='completed'){
   const actor=identity.user.id;
   const keys=Array.isArray(body.items)?body.items.filter((v:unknown)=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v)).slice(0,100):[];
   if(body.items&&(!keys.length||keys.length!==body.items.length))return fail('Chọn tối đa 100 quảng cáo hợp lệ.');
   const r=await pool.query(`select ad_id as ad,account_id as account,plan->>'pageId' as page, plan->>'campaignName' as campaign,plan->>'adsetName' as grp,plan->>'adName' as name from meta_post_ad_requests where actor_id=$1 and status='completed' and ad_id is not null and ($3::text is null or ad_id=$3) and (cardinality($2::text[])=0 or plan#>>'{batch,item}'=any($2::text[])) order by created_at desc limit 200`,[actor,keys,typeof body.ad==='string'&&validId(body.ad)?body.ad:null]);
   return Response.json({items:r.rows})
  }
  if(action==='tick')return Response.json({count:0});
  if(!validId(page))return fail('Chọn Fanpage.');
  if(action==='control'&&confirmed===true){
   const global=body.target==='all',daily=body.target==='daily';
   if(daily?(!Number.isInteger(body.daily)||body.daily<1||body.daily>1000):(!['all','page'].includes(body.target)||typeof body.paused!=='boolean'))return fail('Kiểm tra giới hạn từ 1 đến 1000 lượt.');
   const client=await pool.connect();
   try{
    await client.query('begin');
    if(global)await client.query('select pg_advisory_xact_lock(73922,0)');
    else await client.query('select pg_advisory_xact_lock(73923,hashtext($1))',[page]);
    await client.query(`insert into public.ops_records(kind,scope,ref,data) values('seed_control',$1,$2,$3)
      on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now()`,
      [global?'*':page,daily?'daily':'pause',JSON.stringify(daily?{daily:body.daily}:{paused:body.paused})]);
    await client.query('commit');
   }catch(e){await client.query('rollback');throw e}
   finally{client.release()}
   return Response.json({ok:true});
  }
  if(action==='permissions')return Response.json({lines:await permissions(page)});
  if(action==='audit')return Response.json({lines:await auditPost(page,post)});
  if(action==='resolve'){
    const input=String(body.input||'');
    if(input.length>2000)return fail('Link quá dài.');
    let resolved;
    try{resolved=resolveInput(input,page)}catch(e){return fail((e as Error).message)}
    let pid=resolved.post;
    if(resolved.ad){
      const ad=await graph(readToken(),resolved.ad,{fields:'id,creative{effective_object_story_id}'});
      pid=ad.creative?.effective_object_story_id;
    }
    if(!pid||!postOwned(page,pid))return fail('Chưa có Post ID khớp Fanpage. Kiểm tra lại Trang hoặc chờ Meta đồng bộ.');
    const {token}=await pageAccess(page);
    const row=await graph(token,pid,{fields:'id,from,message,permalink_url'});
    if(row.id!==pid||row.from?.id!==page)return fail('Chưa xác minh được chủ bài.');
    if(resolved.ad)await saveRecord('verified_post',page,resolved.ad,{post:pid});
    return Response.json({id:pid,title:row.message?.slice(0,150)||pid,url:row.permalink_url});
  }
  if(action==='bundle'){
   if(!Array.isArray(body.steps)||!body.steps.length||body.steps.length>10||typeof name!=='string'||!name.trim()||name.length>100)return fail('Cần tên và 1–10 nội dung.');
   const steps=[];
   for(const s of body.steps){
    if(typeof s.message!=='string'||!s.message.trim()||s.message.length>3000||typeof s.attachment!=='string'||s.attachment.length>2048||s.attachment&&!/^https:\/\//.test(s.attachment)||!Number.isInteger(s.delay)||s.delay<0||s.delay>43200)return fail('Kiểm tra nội dung, link ảnh và số phút.');
    steps.push({message:s.message.trim(),attachment:s.attachment,delay:s.delay});
   }
   const spacing=body.spacing??10;
   const invalid=timingError(steps,spacing);
   if(invalid)return fail(invalid);
   await saveRecord('template',page,crypto.randomUUID(),{name:name.trim(),message:steps[0].message,steps,spacing});
   return Response.json({ok:true});
  }
  if(action==='seen'){
   if(!Array.isArray(body.posts)||body.posts.length>250||!body.posts.every((v:string)=>typeof v==='string'&&postOwned(page,v)))return fail('Kiểm tra danh sách bài.');
   const r=await pool.query("select distinct data->>'post' post from public.ops_records where scope=$1 and kind='comment' and data->>'state'<>'cancelled' and data->>'post'=any($2::text[])",[page,body.posts]);
   return Response.json({posts:r.rows.map(x=>x.post)});
  }
  if(action==='records'&&!body.view){
   // Older clients can still see prior posts and avoid duplicate submissions.
   const r=await pool.query("select ref,kind,data,updated_at from public.ops_records where scope=$1 and kind in ('template','comment','tag') order by updated_at desc limit 500",[page]);
   return Response.json({items:r.rows,cron:true,info:await limits(page)});
  }
  if(action==='records'){
   const offset=Number.isSafeInteger(body.offset)&&body.offset>=0?body.offset:0;
   const history=body.view==='history';
   const r=history?await pool.query(`select ref,kind,data-'detail'-'batch' as data,updated_at
    from public.ops_records where scope=$1 and kind='comment' order by updated_at desc,ref limit 26 offset $2`,[page,offset])
    :await pool.query("select ref,kind,data,updated_at from public.ops_records where scope=$1 and kind='template' order by updated_at desc limit 500",[page]);
   return Response.json({items:history?r.rows.slice(0,25):r.rows,more:history&&r.rows.length>25,cron:true,info:await limits(page)});
  }
  if(action==='template'&&typeof name==='string'&&name.trim()&&name.length<=100&&typeof message==='string'&&message.trim()&&message.length<=3000){
   await saveRecord('template',page,crypto.randomUUID(),{name,message});return Response.json({ok:true})
  }
  if(action==='cancel'&&confirmed===true){
   const r=await pool.query(`update public.ops_records set data=data||'{"state":"cancelled"}'::jsonb where kind='comment' and scope=$1 and ref=$2 and data->>'state'='queued'`,[page,id]);
   return r.rowCount?Response.json({ok:true}):fail('Lịch đã thay đổi. Kiểm tra lịch sử.');
  }
  const cursor:Record<string,string>={limit:action==='list'?'50':'25'};
  if(after){if(typeof after!=='string'||after.length>1500||after.includes('access_token'))throw Error();cursor.after=after}
  if(action==='posts'||action==='ads'){
   const ads=action==='ads';
   if(ads&&!validId(account))return fail('Nhập ID tài khoản quảng cáo.');
   const token=ads?readToken():(await pageAccess(page)).token;
   const items=new Map<string,{id:string;title:string;ads:string[]}>();
   let next='';
   for(let i=0;i<(ads?2:1);i++){
    const res=await graph(token,ads?'act_'+account+'/ads':page+'/posts',{...cursor,fields:ads?'id,name,effective_status,creative{effective_object_story_id}':'id,message,created_time'});
    for(const row of res.data){
     const pid=ads?row.creative?.effective_object_story_id:row.id;if(!postOwned(page,pid))continue;
     const item=items.get(pid)||{id:pid,title:ads?row.name:row.message||row.created_time,ads:[] as string[]};
     if(ads)item.ads.push(row.name+' · '+row.id+' · '+row.effective_status);
     items.set(pid,item);
    }
    next=res.paging?.next?res.paging.cursors?.after||'':'';
    if(!next||next===cursor.after||items.size>=25)break;cursor.after=next;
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
  if(when&&(operation!=='send'||!Number.isFinite(Date.parse(when))||Date.parse(when)<=Date.now()))return fail('Kiểm tra thời gian lên lịch.');
  if(attachment){
   const image=new URL(attachment);
   if(image.protocol!=='https:'||image.username||image.password||attachment.length>2048||operation!=='send')return fail('Chọn ảnh công khai dùng HTTPS.');
  }
  if(!when&&operation==='send'&&blocked(await limits(page)))return fail('Đã tạm dừng hoặc hết hạn mức hôm nay. Chưa gửi.');
  const job:Job={channel:body.channel==='seed2'?'seed2':undefined,post,attachment:attachment||undefined,comment:comment||'',operation,message:operation==='send'?message.trim():'',state:'queued',when:when||new Date().toISOString()};
  if(body.batch!==undefined){
   const {batch,position,gap}=body;
   if(typeof batch!=='string'||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.test(batch)||
      job.channel!=='seed2'||operation!=='send'||!Number.isInteger(position)||position<0||position>=100||
      !Number.isInteger(gap)||gap>43200||(position===0?gap!==0:gap<1||!when))return fail('Khoảng chờ Seeding không hợp lệ.');
   Object.assign(job,{batch,position,gap});
  }
  const ref=createHash('sha256').update(JSON.stringify([post,job.comment,operation,job.message,job.attachment,operation==='send'?'':id])).digest('hex');
  if(when&&job.channel==='seed2'){
   job.batch??=crypto.randomUUID();
   try{await wake({page,ref,batch:job.batch},(Date.parse(when)-Date.now())/1000)}
   catch{ return fail('Vercel chưa nhận lịch nền. Chưa lưu lượt này.'); }
  }
  const r=await pool.query(`insert into public.ops_records(kind,scope,ref,data) values('comment',$1,$2,$3) on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now() where ops_records.data->>'state'='cancelled' returning ref`,[page,ref,JSON.stringify(job)]);
  if(!r.rowCount)return fail('Nội dung đã gửi hoặc chờ xử lý. Kiểm tra lịch sử để tránh trùng.');
  if(!when&&!await deliver(page,ref)){
   await pool.query("update public.ops_records set data=data||jsonb_build_object('state','cancelled') where scope=$1 and kind='comment' and ref=$2 and data->>'state'='queued'",[page,ref]);
   const row=(await pool.query("select data from ops_records where kind='comment' and scope=$1 and ref=$2",[page,ref])).rows[0]?.data;
   return fail(row?.error||'Chưa xác nhận được kết quả. Đối chiếu trước khi thử lại.');
  }
  return Response.json({ok:true});
 }catch(e){if(e instanceof Error&&/^Meta #/.test(e.message))return fail(e.message);return fail('Không thể hoàn tất. Kiểm tra quyền Trang, token và lịch sử trước khi thử lại.')}
}

