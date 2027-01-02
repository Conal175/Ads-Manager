import {keyOf,levels,type States} from './live-delivery';
import {creativeMedia,mediaUrl} from './report-media';
import {NextRequest,NextResponse} from 'next/server';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {AppRole} from '@/lib/auth/policy';
import {graphAds, MetaAdsError, parseCampaigns, parseAdAccounts, parseCampaignChildren, validId} from '@/lib/meta-ad-management';
import {COPY_INSPECTION_FIELDS, cleanCopyInspection, type InspectionKind} from '@/lib/campaign-copy-inspection';
import {INSIGHT_FIELDS, validInsightRequest, cleanInsightRows, validCursor} from '@/lib/meta-insights';
type Dependencies = {sameOrigin:()=>Promise<boolean>; authClient:()=>Promise<SupabaseClient>; resolveIdentity:(client:SupabaseClient)=>Promise<{authenticated:boolean;role:AppRole|null}>; pool:{query:(sql:string, params?:any[])=>Promise<{rows:any[];rowCount:number|null}>}; graphAds:typeof graphAds};
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export function createAdManagementHandler(deps:Dependencies) {
 const {sameOrigin,authClient,resolveIdentity,pool}=deps;
 const graphAds=deps.graphAds;
 return async function POST(req:NextRequest) {
 if (!(await sameOrigin())) return reply({error:'Nguồn yêu cầu không hợp lệ.'},403);
 try {
  const client=await authClient(); const identity=await resolveIdentity(client);
  if(!identity.authenticated) return reply({error:'Vui lòng đăng nhập.'},401);
  if(identity.role!=='admin' && identity.role!=='operator') return reply({error:'Bạn không có quyền sử dụng chức năng này.'},403);
  const {data:{user},error:authError}=await client.auth.getUser(); if(authError||!user) return reply({error:'Vui lòng đăng nhập.'},401);
  const body=await req.json();
  if(body.action==='grants') {
   if(identity.role==='admin') {
    const {rows}=await pool.query(`select g.user_id, g.account_id, g.can_manage, u.email from public.meta_ad_account_grants g join auth.users u on u.id=g.user_id order by u.email, g.account_id limit 500`);
    return reply({grants:rows, admin:true});
   }
   const {rows}=await pool.query('select account_id, can_manage from public.meta_ad_account_grants where user_id=$1 order by account_id',[user.id]);
   return reply({grants:rows,admin:false});
  }
  if(body.action==='grant' || body.action==='revoke') {
   if(identity.role!=='admin') return reply({error:'Chỉ quản trị viên có thể cấp quyền.'},403);
   if(typeof body.userId!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.userId) || !validId(body.accountId) || (body.action==='grant' && typeof body.canManage!=='boolean')) return reply({error:'Thông tin cấp quyền không hợp lệ.'},400);
   if(body.action==='grant') { const result=await pool.query(`insert into public.meta_ad_account_grants (user_id,account_id,can_manage) select u.id,$2,$3 from auth.users u join public.app_user_roles r on r.user_id=u.id where u.id=$1 and u.email_confirmed_at is not null and r.role in ('operator','admin') on conflict (user_id,account_id) do update set can_manage=excluded.can_manage`,[body.userId,body.accountId,body.canManage]); if(!result.rowCount)return reply({error:'Người dùng phải xác nhận email và có vai trò operator hoặc admin.'},400); }
   else await pool.query('delete from public.meta_ad_account_grants where user_id=$1 and account_id=$2',[body.userId,body.accountId]);
   return reply({ok:true});
  }
  if(body.action==='accounts') {
   if(identity.role!=='admin') return reply({error:'Chỉ quản trị viên có thể liệt kê tài khoản Meta.'},403);
   const token=process.env.META_READ_ACCESS_TOKEN?.trim(),version=process.env.META_GRAPH_API_VERSION?.trim()||'v24.0';
   if(!token || !/^v\d{2}\.0$/.test(version)) return reply({error:'Kết nối Meta chưa được cấu hình hợp lệ trên máy chủ.'},503);
   return reply(parseAdAccounts(await graphAds(token,version,'me/adaccounts',{fields:'id,account_id,name',limit:'100'})));
  }
  if(!validId(body.accountId)) return reply({error:'ID tài khoản quảng cáo không hợp lệ.'},400);
  let canEdit=identity.role==='admin';
  if(!canEdit) {const {rows}=await pool.query('select can_manage from public.meta_ad_account_grants where user_id=$1 and account_id=$2',[user.id,body.accountId]); canEdit=rows[0]?.can_manage===true;if(!rows.length || (['setStatus','pauseAd','changeDelivery'].includes(body.action) && !rows[0].can_manage)) return reply({error:'Bạn chưa được cấp quyền với tài khoản này.'},403);}
  const token=(body.action==='changeDelivery'?process.env.META_SYSTEM_USER_TOKEN?.trim():'')||process.env.META_READ_ACCESS_TOKEN?.trim()||process.env.META_SYSTEM_USER_TOKEN?.trim(),version=process.env.META_GRAPH_API_VERSION?.trim()||'v24.0';
  if(!token || !/^v\d{2}\.0$/.test(version)) return reply({error:'Kết nối Meta chưa được cấu hình hợp lệ trên máy chủ.'},503);
  const persist=async(states:States)=>{
   if(!Object.keys(states).length)return true;
   try{
    await pool.query(`insert into public.ops_records(kind,scope,ref,data)
     select 'delivery_state',$1,key,value from jsonb_each($2::jsonb) order by key
     on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now()
     where (ops_records.data->>'at')::bigint < (excluded.data->>'at')::bigint`,[body.accountId,JSON.stringify(states)]);
    return true
   }catch{return false}
  };
  if(body.action==='deliveryBatch'){
   const ids=body.ids;
   if(!Array.isArray(ids)||!ids.length||ids.length>100||!ids.every(validId))return reply({error:'Danh sách không hợp lệ.'},400);
   const states:States={},at=Date.now();
   const result=await graphAds(token,version,'act_'+body.accountId+'/ads',{fields:'id,account_id,status,effective_status,campaign_id,adset_id,campaign{id,status,effective_status},adset{id,status,effective_status}',limit:'100',filtering:JSON.stringify([{field:'ad.id',operator:'IN',value:ids}])});
   if(!Array.isArray(result.data))throw Error();
   for(const item of result.data){
    if(item.account_id!==body.accountId||!ids.includes(item.id))continue;
    [item.campaign,item.adset,item].forEach((node,level)=>{
     if(!node||!validId(node.id)||node.id!==[item.campaign_id,item.adset_id,item.id][level]||typeof node.status!=='string'||typeof node.effective_status!=='string')return;
     states[keyOf(body.accountId,level,node.id)]={status:node.status,effective:node.effective_status,at};
    });
   }
   return reply({states,canEdit,saved:await persist(states)});
  }
  if(body.action==='changeDelivery'){
   const {level,id,campaignId,setId,adId,accountId,status,expectedStatus}=body;
   if(![0,1,2].includes(level)||!validId(id)||!validId(campaignId)||level>0&&!validId(setId)||id!==[campaignId,setId,adId][level]||!['ACTIVE','PAUSED'].includes(status)||expectedStatus!==(status==='ACTIVE'?'PAUSED':'ACTIVE'))return reply({error:'Yêu cầu không hợp lệ.'},400);
   const key=keyOf(accountId,level,id);
   const fields='id,name,account_id,status,effective_status,'+['objective','campaign_id,optimization_goal','campaign_id,adset_id'][level];
   const inspect=async()=>{
    const at=Date.now(),v=await graphAds(token,version,id,{fields});
    if(v.id!==id||v.account_id!==accountId||typeof v.status!=='string'||typeof v.effective_status!=='string'||(level===0?!v.objective:v.campaign_id!==campaignId)||(level===1&&!v.optimization_goal)||(level===2&&v.adset_id!==setId))return null;
    return {state:{at,status:v.status,effective:v.effective_status},name:String(v.name||id)};
   };
   const live=await inspect();
   if(!live)return reply({error:'Không xác minh được tài khoản hoặc cấp quảng cáo.'},403);
   if(live.state.status!==expectedStatus){
    const states={[key]:live.state};await persist(states);
    return reply({states,error:'Trạng thái đã thay đổi. Đã cập nhật, chưa gửi lệnh.'},409)
   }
   const audit=await pool.query(`insert into public.meta_ad_change_log (actor_id,account_id,campaign_id,campaign_name,from_status,to_status,outcome) values ($1,$2,$3,$4,$5,$6,'pending') returning id::text`,[user.id,accountId,campaignId,('['+levels[level]+' '+id+'] '+live.name).slice(0,500),expectedStatus,status]);
   const logId=audit.rows[0]?.id;if(!logId)throw Error();
   let outcome='unknown';
   try{
    const result=await graphAds(token,version,id,{status},'POST').catch(error=>{if(error instanceof MetaAdsError)outcome='rejected';throw error});
    if(result.success!==true)return reply({error:'Meta chưa xác nhận. Kiểm tra lại trạng thái.'},502);
    const verified=await inspect();
    if(!verified||verified.state.status!==status)return reply({error:'Chưa xác minh được thay đổi. Kiểm tra lại trạng thái.'},502);
    outcome='confirmed';
    const states={[key]:verified.state};
    return reply({states,saved:await persist(states)});
   }finally{await pool.query('update public.meta_ad_change_log set outcome=$2,updated_at=now() where id=$1',[logId,outcome]).catch(()=>{})}
  }
  if(body.action==='previewAd'){
   if(!validId(body.adId))return reply({error:'ID quảng cáo không hợp lệ.'},400);
   const ad=await graphAds(token,version,body.adId,{fields:'id,account_id,adset_id,creative{id,body,thumbnail_url,image_url,object_type,video_id,effective_object_story_id,object_story_spec,asset_feed_spec}'});
   if(ad.id!==body.adId||!validId(ad.adset_id)||String(ad.account_id).replace(/^act_/,'')!==body.accountId)return reply({error:'Quảng cáo không thuộc tài khoản đã chọn.'},403);
   const media=creativeMedia(ad.creative);
   const post=String((ad.creative as {effective_object_story_id?:string})?.effective_object_story_id||'');
   let source='';
   if(media.videoId)try{source=mediaUrl((await graphAds(token,version,media.videoId,{fields:'source'})).source)}catch{}
   return reply({...media,source,postId:/^\d+_\d+$/.test(post)?post:''});
  }
  if(body.action==='campaignStates'){
   const ids=body.ids;
   if(!Array.isArray(ids)||!ids.length||ids.length>100||!ids.every(validId))return reply({error:'Kiểm tra chiến dịch.'},400);
   const result=await graphAds(token,version,'act_'+body.accountId+'/campaigns',{fields:'id,name,status,effective_status',limit:'100',filtering:JSON.stringify([{field:'campaign.id',operator:'IN',value:ids}])});
   const canManage=identity.role==='admin'||!!(await pool.query('select can_manage from public.meta_ad_account_grants where user_id=$1 and account_id=$2',[user.id,body.accountId])).rows[0]?.can_manage;
   return reply({campaigns:parseCampaigns(result).campaigns.filter(c=>typeof c.id==='string'&&ids.includes(c.id)),canManage});
  }
  if(body.action==='history') {
   const {rows}=await pool.query(`select l.id::text,l.campaign_id,l.campaign_name,l.from_status,l.to_status,l.outcome,l.created_at,
    case when $3::boolean then coalesce(u.email,'Người dùng đã xóa') when l.actor_id=$2 then 'Bạn' else 'Người dùng khác' end as actor
    from public.meta_ad_change_log l left join auth.users u on u.id=l.actor_id
    where l.account_id=$1 order by l.created_at desc,l.id desc limit 100`,[body.accountId,user.id,identity.role==='admin']);
   return reply({history:rows});
  }
  if(body.action==='insights') {
   if(!validInsightRequest(body.level,body.since,body.until)) return reply({error:'Khoảng ngày hoặc cấp báo cáo không hợp lệ (tối đa 366 ngày, không chọn ngày tương lai).'},400);
   if(body.after!==undefined && !validCursor(body.after)) return reply({error:'Trang báo cáo không hợp lệ.'},400);
   if(body.parent!==undefined && (!body.parent || !validId(body.parent.id) || !['campaign','adset'].includes(body.parent.level) || (body.parent.level==='campaign' && !['adset','ad'].includes(body.level)) || (body.parent.level==='adset' && body.level!=='ad'))) return reply({error:'Bộ lọc báo cáo không hợp lệ.'},400);
   if(body.demographics!==undefined && typeof body.demographics!=='boolean')return reply({error:'Phân tích nhân khẩu học không hợp lệ.'},400);
   const params:Record<string,string>={fields:INSIGHT_FIELDS,level:body.level,time_range:JSON.stringify({since:body.since,until:body.until}),limit:'100'};
   if(body.demographics)params.breakdowns='age,gender';
   if(body.after)params.after=body.after;
   if(body.parent)params.filtering=JSON.stringify([{field:`${body.parent.level}.id`,operator:'IN',value:[body.parent.id]}]);
   const report=await graphAds(token,version,`act_${body.accountId}/insights`,params);
   return reply(cleanInsightRows(report));
  }
  if(body.action==='campaignCopySource' || body.action==='campaignCopyTree') {
   if(!validId(body.campaignId))return reply({error:'ID chiến dịch không hợp lệ.'},400);
   const c=await graphAds(token,version,body.campaignId,{fields:'id,account_id,name,objective,status,effective_status'});
   if(c.id!==body.campaignId || String(c.account_id).replace(/^act_/,'')!==body.accountId)return reply({error:'Chiến dịch không thuộc tài khoản đã chọn.'},403);
   const campaign={id:c.id,accountId:body.accountId,name:typeof c.name==='string'?c.name:'',objective:typeof c.objective==='string'?c.objective:null,status:typeof c.status==='string'?c.status:null,effectiveStatus:typeof c.effective_status==='string'?c.effective_status:null};
   if(body.action==='campaignCopySource')return reply({campaign});
   const [rawSets,rawAds]=await Promise.all([
    graphAds(token,version,`${body.campaignId}/adsets`,{fields:'id,name,campaign_id,status,effective_status',limit:'100'}),
    graphAds(token,version,`${body.campaignId}/ads`,{fields:'id,name,campaign_id,adset_id,status,effective_status',limit:'100'})
   ]);
   return reply({campaign,adsets:parseCampaignChildren(rawSets,body.campaignId,'adsets'),ads:parseCampaignChildren(rawAds,body.campaignId,'ads')});
  }
  if(body.action==='campaignCopyInspect') {
   if(!validId(body.campaignId)||!validId(body.objectId)||!['campaign','adset','ad'].includes(body.kind)||(body.kind==='campaign'&&body.objectId!==body.campaignId))return reply({error:'Đối tượng kiểm tra không hợp lệ.'},400);
   const c=await graphAds(token,version,body.campaignId,{fields:'id,account_id'});
   if(c.id!==body.campaignId||String(c.account_id).replace(/^act_/,'')!==body.accountId)return reply({error:'Chiến dịch không thuộc tài khoản đã chọn.'},403);
   const kind=body.kind as InspectionKind;
   const item=await graphAds(token,version,body.objectId,{fields:COPY_INSPECTION_FIELDS[kind].join(',')});
   if(item.id!==body.objectId||(kind==='campaign'?String(item.account_id).replace(/^act_/,'')!==body.accountId:item.campaign_id!==body.campaignId))return reply({error:'Đối tượng không thuộc chiến dịch đã chọn.'},403);
   return reply({kind,objectId:body.objectId,...cleanCopyInspection(kind,item)});
  }
  if(body.action==='campaigns') {
   const data=await graphAds(token,version,`act_${body.accountId}/campaigns`,{fields:'id,name,status,effective_status',limit:'100'});
   return reply(parseCampaigns(data));
  }
  if(body.action==='load') {
   const [account,campaigns]=await Promise.all([
    graphAds(token,version,`act_${body.accountId}`,{fields:'id,name,account_status,currency'}),
    graphAds(token,version,`act_${body.accountId}/campaigns`,{fields:'id,name,status,effective_status',limit:'100'}),
   ]);
   return reply({account:{id:account.id,name:account.name,status:account.account_status,currency:account.currency},...parseCampaigns(campaigns),canManage:identity.role==='admin'||(await pool.query('select can_manage from public.meta_ad_account_grants where user_id=$1 and account_id=$2',[user.id,body.accountId])).rows[0]?.can_manage===true});
  }
  if(body.action==='setStatus'||body.action==='pauseAd') {
   const ad=body.action==='pauseAd';
   if(ad&&(!validId(body.adId)||!validId(body.setId)||body.status!=='PAUSED'||body.expectedStatus!=='ACTIVE'))return reply({error:'Chỉ hỗ trợ tạm dừng một quảng cáo đang bật.'},400);
   const target=ad?body.adId:body.campaignId;
   if(!validId(body.campaignId) || !['ACTIVE','PAUSED'].includes(body.status) || !['ACTIVE','PAUSED'].includes(body.expectedStatus) || body.status===body.expectedStatus) return reply({error:'Trạng thái hoặc chiến dịch không hợp lệ.'},400);
   const current=await graphAds(token,version,target,{fields:ad?'id,account_id,campaign_id,adset_id,status,name':'id,account_id,status,name'});
   if(current.id!==target || (ad&&(current.campaign_id!==body.campaignId||current.adset_id!==body.setId)) || String(current.account_id).replace(/^act_/,'')!==body.accountId) return reply({error:'Chiến dịch không thuộc tài khoản được cấp quyền.'},403);
   if(current.status!==body.expectedStatus) return reply({error:'Trạng thái đã thay đổi hoặc không hỗ trợ. Hãy tải lại trước khi thao tác.'},409);
   const audit=await pool.query(`insert into public.meta_ad_change_log (actor_id,account_id,campaign_id,campaign_name,from_status,to_status,outcome) values ($1,$2,$3,$4,$5,$6,'pending') returning id::text`,[user.id,body.accountId,body.campaignId,((ad?'[Quảng cáo '+target+'] ':'')+(typeof current.name==='string'?current.name:'')).slice(0,500),body.expectedStatus,body.status]);
   const auditId=audit.rows[0]?.id; if(!auditId)throw new Error('Không thể ghi lịch sử.');
   let outcome='unknown';
   try {
    const result=await graphAds(token,version,target,{status:body.status},'POST');
    if(result.success!==true) return reply({error:'Meta không xác nhận thành công. Hãy tải lại trạng thái.'},502);
    if(ad){
     const verified=await graphAds(token,version,target,{fields:'id,status'});
     if(verified.id!==target||verified.status!=='PAUSED')return reply({error:'Đã gửi yêu cầu nhưng chưa xác nhận tạm dừng. Hãy đồng bộ lại.'},502);
    }
    outcome='confirmed';
   } catch(e) { if(e instanceof MetaAdsError)outcome='rejected'; throw e; }
   finally { try {await pool.query('update public.meta_ad_change_log set outcome=$2,updated_at=now() where id=$1',[auditId,outcome]);}catch{/* Pending means outcome could not be recorded. */} }
   return reply({ok:true});
  }
  return reply({error:'Thao tác không hợp lệ.'},400);
 } catch(e) { if(e instanceof MetaAdsError)return reply({error:e.message,code:e.code},502); return reply({error:e instanceof Error && (e.message.startsWith('Không nhận')||e.message.startsWith('Không xác định')||e.message.startsWith('Không thể kết nối')||e.message.startsWith('Danh sách')||e.message.startsWith('Phản hồi'))?e.message:'Không thể xử lý yêu cầu. Kiểm tra cấu hình và quyền hệ thống.'},500); }
}

}
