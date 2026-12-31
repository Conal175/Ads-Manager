import {parseResources} from './launcher-resources';
import {NextRequest,NextResponse} from 'next/server';
import {graphAds,MetaAdsError,parseAdAccounts,parseCampaigns,validId} from '@/lib/meta-ad-management';
import {parseLauncherAccountSnapshot} from '@/lib/launcher-account-snapshot';
import {createPageReader,MetaPagesError} from '@/lib/meta-pages';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {AppRole} from '@/lib/auth/policy';
type Deps={sameOrigin:()=>Promise<boolean>;authClient:()=>Promise<SupabaseClient>;resolveIdentity:(c:SupabaseClient)=>Promise<{authenticated:boolean;role:AppRole|null}>;pool:{query:(sql:string,params?:any[])=>Promise<{rows:any[];rowCount:number|null}>};graphAds:typeof graphAds;createPageReader:typeof createPageReader;env:NodeJS.ProcessEnv};
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export function createLauncherSnapshotsHandler(deps:Deps){
 const {sameOrigin,authClient,resolveIdentity,pool,graphAds,createPageReader,env}=deps;
 return async function POST(req:NextRequest){
 if(!await sameOrigin())return reply({error:'Nguồn yêu cầu không hợp lệ.'},403);
 try{
  const client=await authClient(),identity=await resolveIdentity(client);
  if(!identity.authenticated)return reply({error:'Vui lòng đăng nhập.'},401);
  if(identity.role!=='admin'&&identity.role!=='operator')return reply({error:'Không có quyền.'},403);
  const {data:{user},error}=await client.auth.getUser();if(error||!user)return reply({error:'Vui lòng đăng nhập.'},401);
  const body=await req.json(),kind=body.kind,refresh=body.refresh===true;
  const resource=['forms','images','audiences','flows','videos','pixels'].includes(kind);
  if(!['accounts','pages','campaigns','posts','forms','images','audiences','flows','videos','pixels'].includes(kind)||typeof body.refresh!=='boolean')return reply({error:'Yêu cầu không hợp lệ.'},400);
  const scoped=resource||kind==='campaigns'||kind==='posts',scope=scoped?body.scopeId:'';
  if(scoped&&!validId(scope))return reply({error:'ID không hợp lệ.'},400);
  const accountAccess=['campaigns','images','audiences','videos','pixels'].includes(kind);
  if(!accountAccess&&identity.role!=='admin')return reply({error:'Chỉ quản trị viên có thể xem danh sách này.'},403);
  if(accountAccess&&identity.role!=='admin'){
   const allowed=await pool.query('select 1 from public.meta_ad_account_grants where user_id=$1 and account_id=$2',[user.id,scope]);
   if(!allowed.rowCount)return reply({error:'Bạn chưa được cấp quyền với tài khoản này.'},403);
  }
  if(resource&&!refresh)return reply({error:'Hãy chọn Tải từ Meta.'},400);
  const existing=async()=>{const {rows}=await pool.query('select data,refreshed_at from public.launcher_meta_snapshots where kind=$1 and scope_id=$2',[kind,scope]);return rows[0]?{items:rows[0].data,refreshedAt:rows[0].refreshed_at}:null;};
  if(!refresh)return reply({snapshot:await existing()});
  if(resource){

   const version=env.META_GRAPH_API_VERSION?.trim()||'v24.0';
   const pageResource=kind==='flows'||kind==='forms';
   const pageToken=pageResource&&(!env.META_PAGE_ID||env.META_PAGE_ID===scope)?env.META_PAGE_ACCESS_TOKEN?.trim():undefined;
   const token=pageToken||env.META_READ_ACCESS_TOKEN?.trim()||env.META_SYSTEM_USER_TOKEN?.trim();
   if(!token)return reply({error:'Chưa cấu hình kết nối đọc Meta.'},503);
   let after=body.after;
   if(after!==undefined&&(typeof after!=='string'||!after||after.length>1500))return reply({error:'Con trỏ trang không hợp lệ.'},400);
   if(kind==='images'){
    const raw=await graphAds(token,version,'act_'+scope+'/adimages',{fields:'hash,name,url_128',limit:'50',...(after?{after}:{})});
    const items=Array.isArray(raw.data)?raw.data.filter(x=>typeof x?.hash==='string'&&/^[a-f0-9]{32}$/i.test(x.hash)).map(x=>({
     hash:x.hash,name:typeof x.name==='string'?x.name.slice(0,120):x.hash,
     url:typeof x.url_128==='string'&&/^https:\/\/[a-z0-9.-]+\.fbcdn\.net\//i.test(x.url_128)?x.url_128:''
    })):[];
    const paging=raw.paging as {next?:string;cursors?:{after?:string}};
    const cursor=paging?.next&&paging?.cursors?.after;
    return reply({items,after:cursor&&cursor!==after&&!cursor.includes('access_token')?cursor:undefined});
   }
   const pageId=pageResource?scope:'';
   const reader=pageResource?await createPageReader(token,version,fetch,pageToken?(env.META_PAGE_ID?.trim()||scope):undefined):null;
   const found=new Map();
   let truncated=false;
   for(let i=0;i<4;i++){
    const params:Record<string,string>={limit:'50',fields:kind==='videos'?'id,title':'id,name'};
    if(after)params.after=after;
    const data=reader?(kind==='forms'?await reader.leadForms(scope,after):await reader.welcomeFlows(scope,after)):await graphAds(token,version,`act_${scope}/${kind==='audiences'?'saved_audiences':kind==='videos'?'advideos':'adspixels'}`,params);
    if(!Array.isArray(data.data))return reply({error:'Meta trả dữ liệu không hợp lệ.'},502);
    for(const item of parseResources(data.data,kind,reader?'':scope,pageId))found.set(item.id,item);
    const paging=data.paging as {next?:unknown;cursors?:{after?:unknown}}|undefined;
    const next=paging?.cursors?.after;
    if(!paging?.next){after=undefined;break;}
    if(typeof next!=='string'||!next||next===after||next.length>1500||next.includes('access_token')){after=undefined;truncated=true;break;}
    after=next;
    if(found.size>=50)break;
   }
   return reply({items:Array.from(found.values()),after,truncated});
  }
  const started=new Date().toISOString();let items:unknown[]=[],incomplete=false;
  const pageToken=env.META_PAGE_ACCESS_TOKEN?.trim(),token=(kind==='posts'||kind==='pages'?pageToken:undefined)||env.META_READ_ACCESS_TOKEN?.trim(),version=env.META_GRAPH_API_VERSION?.trim()||'v24.0';
  if(!token)throw Error('Chưa cấu hình kết nối Meta trên máy chủ.');
  if(kind==='accounts'||kind==='campaigns'){
   let after:string|undefined;incomplete=true;
   for(let i=0;i<10;i++){
    const params:Record<string,string>={fields:kind==='accounts'?'id,account_id,name,currency,timezone_name,account_status':'id,name,status,effective_status',limit:'100'};if(after)params.after=after;
    const raw=await graphAds(token,version,kind==='accounts'?'me/adaccounts':`act_${scope}/campaigns`,params);
    const parsed=kind==='accounts'?parseAdAccounts(raw):parseCampaigns(raw);const batch=kind==='accounts'?(Array.isArray(raw.data)?raw.data.map(parseLauncherAccountSnapshot).filter((v):v is NonNullable<typeof v>=>v!==null):[]):(parsed as ReturnType<typeof parseCampaigns>).campaigns;
    if(!Array.isArray(raw.data)||raw.data.length!==batch.length){incomplete=true;break;}items.push(...batch);
    if(!parsed.more){incomplete=false;break;}
    const next=(raw.paging as {cursors?:{after?:unknown}}|undefined)?.cursors?.after;
    if(typeof next!=='string'||!next||next===after||next.length>1000){incomplete=true;break;}after=next;
   }
  }else{
   const reader=await createPageReader(token,version,fetch,pageToken?(env.META_PAGE_ID?.trim()||'1021477151048015'):undefined);
   if(kind==='pages'){const data=await reader.listPages();items=data.pages;incomplete=data.more||data.unavailable>0;}
   else {const data=await reader.listPostSummaries(scope);items=data.posts;incomplete=data.more||data.skipped>0;}
  }
  if(incomplete)return reply({snapshot:await existing(),warning:'Meta trả danh sách hoặc thông tin tài khoản chưa đầy đủ. Bản đã lưu không bị thay thế; hãy kiểm tra giới hạn, quyền, tiền tệ và múi giờ.'});
  const updated=await pool.query(`insert into public.launcher_meta_snapshots(kind,scope_id,data,refreshed_at,refresh_started_at) values($1,$2,$3::jsonb,now(),$4::timestamptz) on conflict (kind,scope_id) do update set data=excluded.data,refreshed_at=excluded.refreshed_at,refresh_started_at=excluded.refresh_started_at where public.launcher_meta_snapshots.refresh_started_at <= excluded.refresh_started_at returning data,refreshed_at`,[kind,scope,JSON.stringify(items),started]);
  const row=updated.rows[0];return reply({snapshot:row?{items:row.data,refreshedAt:row.refreshed_at}:await existing()});
 }catch(e){
  if(e instanceof MetaPagesError&&e.code)return reply({error:(e.code===190?'Kết nối Meta đã hết hạn.':e.code===10||e.code===200?'Ứng dụng thiếu quyền đọc dữ liệu của Trang.':e.message)+' (Meta '+e.code+')'},502);
  return reply({error:e instanceof MetaAdsError||e instanceof MetaPagesError?e.message:'Không thể tải hoặc lưu danh sách. Dữ liệu đã lưu không thay đổi.'},502);}
}

}
