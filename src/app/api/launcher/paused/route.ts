import {launcherAccess} from '@/lib/meta-launcher-access';
import {validateAdset} from '@/lib/validate-adset';
import {pausedStep} from '@/lib/paused-plan';
import {isImage,setupProblem,strategy} from '@/lib/launcher-options';
import {chainKeys,parents} from '@/lib/launcher-chain';
import {createPageReader,MetaPagesError} from '@/lib/meta-pages';
import {prepareDriveVideo} from '@/services/launcher-drive';
import {NextResponse} from 'next/server';
import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';
import {pool,db} from '@/db';
import {systemSettings,adPresets} from '@/db/schema';
import {eq} from 'drizzle-orm';
import {validId,graphAds,MetaAdsError} from '@/lib/meta-ad-management';
import {sendUnderPausedCampaign} from '@/lib/meta-ad-create-transport';
import {reserveRecovery,closeCreativeFailure,claimAdReview,createAdReview,runClaimedAdReview} from '@/lib/meta-post-ad-requests';
import {makePlan,PlanError,requirePlan} from '@/lib/paused-plan';
import {restoreLauncherSettings} from '@/lib/launcher-settings';
import {parseResources,scopedResources} from '@/lib/launcher-resources';
export const maxDuration=240;
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 let sending=false;
 try{
  if(!await sameOrigin())return reply({error:'Nguồn không hợp lệ.'},403);
  const client=await authClient(),identity=await resolveIdentity(client);
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user||!identity.authenticated||identity.role!=='admin')return reply({error:'Cần quản trị viên để tạo quảng cáo trên Meta.'},403);
  const actor=user.id,b=await req.json(),account=String(b.account||'').replace(/^act_/,'');
  requirePlan(validId(account),'Chọn đúng một TKQC để tạo trên Meta.');
  const history=async()=> (await pool.query("select id,status,stage,(plan->'recoveryUsed' is null) as available,plan->>'mode' as mode,plan->>'campaignName' as name,(plan->'batch' is null) as single,campaign_id,adset_id,creative_id,ad_id,error_code,meta_error,last_validation,plan->>'adsetName' as group_name,created_at from public.meta_post_ad_requests where actor_id=$1 and account_id=$2 and status<>'review' order by created_at desc limit 5",[actor,account])).rows;
  if(b.action==='history')return reply({history:await history()});
  if(b.action==='closeFailure'){
   requirePlan(b.confirm==='KEEP_PARENTS'&&typeof b.id==='string'&&/^[a-f0-9-]{36}$/.test(b.id)&&await closeCreativeFailure(pool,actor,account,b.id),'Không thể đóng lần gửi này. Kiểm tra lịch sử.');
   return reply({history:await history()});
  }
  const token=process.env.META_SYSTEM_USER_TOKEN?.trim()||process.env.META_READ_ACCESS_TOKEN?.trim(),version=process.env.META_GRAPH_API_VERSION?.trim()||'v24.0';
  requirePlan(token&&/^v\d{2}\.0$/.test(version),'Thiếu token máy chủ Meta hoặc phiên bản API.');
  const read=(path:string,fields:string,params:Record<string,string>={})=>graphAds(token,version,path,{fields,...params});
  if(b.action==='validateAdset'){
   requirePlan(typeof b.id==='string'&&/^[a-f0-9-]{36}$/.test(b.id),'Thiếu mã lần gửi.');
   const x=(await pool.query(`select plan,campaign_id from public.meta_post_ad_requests
    where actor_id=$1 and account_id=$2 and id=$3 and status='rejected' and stage='adset'
    and adset_id is null and plan->>'v3'='true'`,[actor,account,b.id])).rows[0];
   requirePlan(x?.campaign_id&&validId(x.campaign_id)&&x.plan.accountId===account,'Không tìm thấy nhóm lỗi phù hợp.');
   const c=await read(x.campaign_id,'account_id,status');
   requirePlan(c.account_id===account&&c.status==='PAUSED','Cần đúng tài khoản và chiến dịch đang tắt.');
   const step=pausedStep(x.plan,'adset',{campaign:x.campaign_id});
   const validation=await validateAdset(token,version,account,x.campaign_id,step);
   await pool.query('update public.meta_post_ad_requests set last_validation=$4::jsonb where actor_id=$1 and account_id=$2 and id=$3',
    [actor,account,b.id,JSON.stringify(validation)]);
   return reply({validation,history:await history()});
  }
  if(b.action==='verify'){
   const x=(await pool.query('select plan,campaign_id,adset_id,creative_id,ad_id from public.meta_post_ad_requests where actor_id=$1 and account_id=$2 and id=$3',[actor,account,b.id])).rows[0];
   requirePlan(x?.campaign_id,'Chưa có ID chiến dịch để kiểm tra.');
   const flags:string[]=[];
   const check=(name:string,v:unknown,w:unknown)=>flags.push(name+' · '+(v==null?'Chưa xác minh':JSON.stringify(v)===JSON.stringify(w)?'Khớp':'Khác thiết lập'));
   const c=await read(x.campaign_id,'account_id,status,daily_budget');
   check('Tài khoản',c.account_id,account);check('Chiến dịch tắt',c.status,'PAUSED');
   if(x.adset_id){
    const g=await read(x.adset_id,'campaign_id,status,targeting,daily_budget');
    check('Thuộc chiến dịch',g.campaign_id,x.campaign_id);check('Trạng thái nhóm',g.status,x.plan.v3?'ACTIVE':'PAUSED');
    check('Ngân sách',x.plan.cbo?c.daily_budget:g.daily_budget,String(x.plan.dailyBudgetMinor));
    for(const k of Object.keys(x.plan.target||{}).filter(k=>k.endsWith('_positions')||k.endsWith('_platforms'))){
     const actual=(g.targeting as Record<string,string[]>)?.[k];
     check(k,actual?.slice().sort(),x.plan.target[k].slice().sort());
    }
   }else flags.push('Chưa có ID nhóm');
   if(x.ad_id){
    const ad=await read(x.ad_id,'adset_id,status,creative{id,object_story_spec,object_story_id,url_tags}');
    check('Thuộc nhóm',ad.adset_id,x.adset_id);check('Trạng thái bài',ad.status,x.plan.v3?'ACTIVE':'PAUSED');
    const cr=ad.creative as {id?:string;object_story_id?:string;object_story_spec?:Record<string,Record<string,unknown>>;url_tags?:string};
    check('ID nội dung',cr?.id,x.creative_id);
    if(!x.plan.story)check('Bài viết',cr?.object_story_id,x.plan.pageId+'_'+x.plan.postId);
    else{
     const type=x.plan.story.video_data?'video_data':'link_data';
     for(const k of ['video_id','image_hash','title','name','message','description','link_description','call_to_action','child_attachments','link']){
      if(x.plan.story[type]?.[k]!=null)check(k,cr?.object_story_spec?.[type]?.[k],x.plan.story[type][k]);
     }
    }
    if(x.plan.tags)check('UTM',cr?.url_tags,x.plan.tags);
   }else flags.push('Chưa có ID quảng cáo');
   flags.push(...await launcherAccess(token,version));
   return reply({verification:flags.join(' • ')});
  }
  const acc=await read('act_'+account,'account_id,name,currency,account_status');
  requirePlan(acc.account_id===account&&acc.account_status===1&&acc.currency==='VND','Chỉ hỗ trợ TKQC hoạt động dùng VNĐ. Kiểm tra quyền và tiền tệ.');
  const [settings]=await db.select().from(systemSettings).limit(1);
  const cap=settings?.dailyBudgetSafetyCap??10000000;
  if(b.action==='confirm'){
   requirePlan(b.confirm==='CAMPAIGN_OFF'&&typeof b.id==='string'&&/^[a-f0-9-]{36}$/.test(b.id),'Thiếu xác nhận tạm dừng.');
   const check=await pool.query("select plan from public.meta_post_ad_requests where id=$1 and actor_id=$2 and account_id=$3 and status='review' and expires_at>now()",[b.id,actor,account]);
   const plan=check.rows[0]?.plan;
   requirePlan(plan&&plan.accountId===account&&['sales','messages','social','form','app'].includes(plan.mode)&&plan.dailyBudgetMinor<=cap,'Phiên đã dùng, hết hạn hoặc vượt hạn mức. Xem lại lịch sử.');
   const prior=plan.batch?(await pool.query(`select plan,campaign_id,adset_id,status from public.meta_post_ad_requests where actor_id=$1 and account_id=$2 and (status='completed' or (status='rejected' and campaign_id is not null and error_code is not null and plan->>'v3'='true')) and (plan->'batch'->>'campaign'=$3 or plan->'batch'->>'item'=$4)`,[actor,account,plan.batch.campaign,plan.batch.item])).rows:[];
   requirePlan(!plan.target?.facebook_positions?.includes('video_feeds'),'Bảng tin video đã ngừng hoạt động. Kiểm tra lại vị trí.');
   requirePlan(!plan.target?.instagram_positions?.includes('explore')&&!plan.target?.threads_positions?.includes('stream'),'Cập nhật vị trí Instagram hoặc Threads trước khi gửi.');
   const reused=plan.recovery?{campaign:plan.recovery.campaign,adset:plan.recovery.adset}:plan.batch?parents(plan,prior):{};
   if(reused.campaign){
    const c=await read(reused.campaign,'account_id,status');
    requirePlan(c.account_id===account&&c.status==='PAUSED','Chiến dịch gốc không còn tạm dừng hoặc sai tài khoản.');
    if(reused.adset){
     const g=await read(reused.adset,'campaign_id,status');
     if(plan.recovery){
      const ads=await read(reused.adset+'/ads','id',{limit:'1'});
      requirePlan(Array.isArray(ads.data)&&ads.data.length===0&&!(ads.paging as {next?:string})?.next,'Nhóm đã có quảng cáo hoặc chưa xác minh được. Không tạo thêm.');
     }
     requirePlan(g.campaign_id===reused.campaign&&(plan.recovery?.newGroup||g.status==='ACTIVE'),'Kiểm tra lại trạng thái và chiến dịch của nhóm.');
    }
   }
   if(plan.recovery?.newGroup)delete reused.adset;
   const conn=await pool.connect();
   try{
    await conn.query('begin');
    if(plan.recovery)requirePlan(b.resume===plan.recovery.id&&await reserveRecovery(conn,actor,account,plan.recovery.id),'Lần gửi đã thay đổi. Kiểm tra lại lịch sử.');
    requirePlan(await claimAdReview(conn,actor,b.id,prior.length),'Phiên không còn hiệu lực. Kiểm tra lại lô.');
    await conn.query('commit');
   }catch(e){await conn.query('rollback');throw e}finally{conn.release()}
   sending=true;
   const result=await runClaimedAdReview(pool,actor,b.id,(step,campaign)=>sendUnderPausedCampaign(token,version,step,account,campaign,read),reused);
   return reply({result,history:await history()});
  }
  requirePlan((b.action==='review'||b.action==='upload')&&Array.isArray(b.adAccountIds)&&b.adAccountIds.length===1&&String(b.adAccountIds[0]).replace(/^act_/,'')===account,'Chỉ gửi một TKQC mỗi lần.');
  let pending=(await pool.query("select id,actor_id,status,stage,error_code,campaign_id,adset_id,plan from public.meta_post_ad_requests where account_id=$1 and status in ('sending','needs_attention')",[account])).rows[0];
  if(!pending&&typeof b.resume==='string'&&/^[a-f0-9-]{36}$/.test(b.resume)){
   pending=(await pool.query("select id,actor_id,status,stage,error_code,campaign_id,adset_id,plan from public.meta_post_ad_requests where account_id=$1 and actor_id=$2 and id=$3 and status='rejected' and plan->'recoveryUsed' is null",[account,actor,b.resume])).rows[0];
  }
  if(pending&&!(pending.actor_id===actor&&['rejected','needs_attention'].includes(pending.status)&&pending.stage==='creative'&&pending.error_code&&pending.id===b.resume&&!pending.plan.batch&&!b.batch&&pending.campaign_id&&pending.adset_id)){
   return reply({error:'Chưa gửi yêu cầu mới. Tài khoản có lần gửi chưa hoàn tất. Đối chiếu trên Meta trước khi xử lý.',history:await history()},409);
  }
  requirePlan(!b.resume||pending,'Lần gửi đã thay đổi. Mở lại lịch sử.');
  requirePlan(typeof b.productCode==='string'&&b.productCode.trim(),'Chọn sản phẩm trước khi tạo.');
  const s=restoreLauncherSettings(b.advancedSettings),page=String(b.pageMetaId||'');
  const resources=scopedResources(b.metaResources,[account],page,s.destinationType==='messaging');
  requirePlan(resources.length===(b.metaResources||[]).length,'Chọn lại tài nguyên đúng TKQC và Trang.');
  async function find(edge:string,fields:string,id:string){
   requirePlan(validId(id),'ID tài nguyên không hợp lệ.');
   let after='';
   for(let i=0;i<10;i++){
    const r=await read('act_'+account+'/'+edge,fields,{limit:'100',...(after?{after}:{})});
    const item=Array.isArray(r.data)&&r.data.find(x=>x.id===id);
    if(item)return item;
    const paging=r.paging as {next?:string;cursors?:{after?:string}};
    if(!paging?.next||!paging.cursors?.after)break;
    after=paging.cursors.after;
   }
   throw new PlanError('Không tìm thấy '+edge+' trong 1.000 mục đầu của TKQC. Chọn lại tài nguyên.');
  }
  async function preset(code:string,type:string){
   const [item]=await db.select().from(adPresets).where(eq(adPresets.code,code)).limit(1);
   requirePlan(item?.presetType===type,'Mẫu đã thay đổi. Chọn lại mẫu.');
   return item.configJson;
  }
  const a=resources.find(x=>x.kind==='audiences'),m=resources.find(x=>x.kind!=='audiences');
  requirePlan(!b.messagePresetCode&&(!m||m.kind==='flows'&&s.destinationType==='messaging'&&b.flowType!=='flow2_post_id'),'Chỉ hỗ trợ luồng chào Meta của Fanpage cho quảng cáo Messenger mới.');
  const codes=b.targetPresetCodes||[];
  requirePlan(Array.isArray(codes)&&codes.length<=1&&!(a&&codes.length),'Chọn một đối tượng duy nhất.');
  const target=a?(await find('saved_audiences','id,targeting',a.id)).targeting:codes.length?await preset(codes[0],'target'):null;
  requirePlan(!(codes.length||a)||target?.geo_locations,'Không đọc được nhắm chọn của mẫu. Chọn lại đối tượng.');
  const problem=setupProblem(b.objective,s);
  requirePlan(!problem,problem);
  const route=strategy(b.objective,s);
  if(route?.mode==='form'){
   requirePlan(validId(page),'Chọn Fanpage hợp lệ.');
   const dedicated=(!process.env.META_PAGE_ID||process.env.META_PAGE_ID===page)?process.env.META_PAGE_ACCESS_TOKEN?.trim():undefined;
   const reader=await createPageReader(dedicated||process.env.META_READ_ACCESS_TOKEN||token,version,fetch,dedicated?page:undefined);
   let cursor:string|undefined,active=false;
   for(let i=0;i<10;i++){
    const forms=await reader.leadForms(page,cursor);
    if(Array.isArray(forms.data)&&parseResources(forms.data,'forms','',page).some(x=>x.id===s.formId)){active=true;break}
    const next=forms.paging?.cursors?.after;
    if(!forms.paging?.next||typeof next!=='string'||next===cursor)break;
    cursor=next;
   }
   requirePlan(active,'Không tìm thấy mẫu đang hoạt động trên Trang trong 500 mẫu đầu.');
  }
  // Reject invalid settings before uploading any video.
  makePlan({...b,advancedSettings:{...s,metaVideoId:s.metaVideoId||'1'}},account,cap,target,'preflight','');
  if(route?.mode==='sales'&&route.goal==='OFFSITE_CONVERSIONS')await find('adspixels','id,name',s.pixelOrDatasetId);
  let thumbnail='';
  if(b.flowType!=='flow2_post_id'){
   const drive=b.flowType==='flow1_drive'||(b.flowType==='flow3_video_id'&&!s.metaVideoId&&b.creativeId);
   if(isImage(s)){
    const hashes=s.imageHashes.split(',');
    const raw=await read('act_'+account+'/adimages','hash',{hashes:JSON.stringify(hashes),limit:'50'});
    const known=new Set(Array.isArray(raw.data)?raw.data.map(x=>x.hash):[]);
    requirePlan(hashes.every(h=>known.has(h)),'Ảnh không thuộc tài khoản hoặc đã bị xóa.');
   }else if(drive){
    const prepared=await prepareDriveVideo({
     creativeId:b.creativeId,product:b.productCode,account,actor,token,version,
     raw:settings?.googleServiceAccountJson?.trim()||process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()||'',
     root:settings?.googleDriveRootFolderId?.trim()||process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim()||'',
     upload:b.action==='upload',selection:b.selection
    });
    if(prepared.drive)return reply({drive:prepared.drive,accountName:acc.name});
    s.videoAccount=account;s.metaVideoId=prepared.id;thumbnail=prepared.cover;
    b.advancedSettings=s;
   }else{
   requirePlan(b.flowType==='flow3_video_id'&&s.videoAccount===account&&validId(s.metaVideoId),'Chọn video từ Drive hoặc TKQC ở bước Nội dung.');
   const video=await find('advideos','id,picture,thumbnails{uri,is_preferred}',s.metaVideoId);
   thumbnail=video.thumbnails?.data?.find((t:{is_preferred:boolean})=>t.is_preferred)?.uri||video.thumbnails?.data?.[0]?.uri||video.picture;
   requirePlan(typeof thumbnail==='string'&&thumbnail.startsWith('https://'),'Video chưa có ảnh bìa.');
   }
   if(s.destinationType==='messaging'){

    if(m?.kind==='flows'){
     const dedicated=(!process.env.META_PAGE_ID||process.env.META_PAGE_ID===page)?process.env.META_PAGE_ACCESS_TOKEN?.trim():undefined;
     const reader=await createPageReader(dedicated||process.env.META_READ_ACCESS_TOKEN||token,version,fetch,dedicated?page:undefined);
     let after:string|undefined,verified=false;
     for(let i=0;i<10;i++){
      const res=await reader.welcomeFlows(page,after);
      if(Array.isArray(res.data)&&parseResources(res.data,'flows','',page).some(x=>x.id===m.id)){verified=true;break}
      const next=res.paging?.cursors?.after;
      if(!res.paging?.next||typeof next!=='string'||next===after)break;
      after=next;
     }
     requirePlan(verified,'Không xác minh được luồng trên Fanpage. Hãy tải lại mẫu.');
    }
   }
  }
  const plan=makePlan(b,account,cap,target,thumbnail,'');
  if(m?.kind==='flows'&&plan.story&&plan.mode==='messages')plan.flowId=m.id;
  if(b.batch)Object.assign(plan,{batch:chainKeys(b.batch)});

  if(pending){
   const old=pending.plan;
   requirePlan(old.mode==='messages'&&plan.mode==='messages'&&old.pageId===plan.pageId&&
    (old.objective||'OUTCOME_ENGAGEMENT')===plan.objective&&(old.goal||'CONVERSATIONS')===plan.goal&&
    old.dailyBudgetMinor===plan.dailyBudgetMinor&&old.cbo===plan.cbo,'Chọn đúng Trang, mục tiêu Messenger và ngân sách của nhóm cũ. Chỉ nội dung được thay đổi.');
   const placement=(target:Record<string,unknown>)=>JSON.stringify([target.publisher_platforms,target.device_platforms,Object.entries(target).filter(([k])=>k.endsWith('_positions')).sort()]);
   const newGroup=placement(old.target)!==placement(plan.target)||!old.v3;
   if(newGroup)requirePlan(s.placementMode==='manual','Chọn vị trí Facebook trên di động để tạo nhóm thay thế.');
   Object.assign(plan,{campaignName:old.campaignName,adsetName:newGroup?plan.adsetName:old.adsetName,target:newGroup?plan.target:old.target,
    recovery:{newGroup,id:pending.id,campaign:pending.campaign_id,adset:pending.adset_id}});
  }
  Object.assign(plan,{v3:true});
  let groupCheck='Chưa có ID chiến dịch · Chưa kiểm tra nhóm với Meta';
  if(b.batch){
   const checked={...plan,batch:chainKeys(b.batch)};
   const prior=checked.batch?(await pool.query(`select plan,campaign_id,adset_id,status from public.meta_post_ad_requests where actor_id=$1 and account_id=$2 and (status='completed' or (status='rejected' and campaign_id is not null and error_code is not null and plan->>'v3'='true')) and (plan->'batch'->>'campaign'=$3 or plan->'batch'->>'item'=$4)`,[actor,account,checked.batch.campaign,checked.batch.item])).rows:[];
   const existing=parents(checked,prior);
   if(existing.adset)groupCheck='Dùng lại nhóm đã tạo · Đối chiếu khi xác nhận';
   else if(existing.campaign){
    const campaign=existing.campaign;
    const parent=await read(campaign,'account_id,status,objective');
    requirePlan(parent.account_id===account&&parent.status==='PAUSED'&&parent.objective===plan.objective,'Cần chiến dịch tắt, đúng tài khoản và mục tiêu.');
    const validation=await validateAdset(token,version,account,campaign,pausedStep(plan,'adset',{campaign}));
    if(validation.status!=='valid')return reply({error:validation.status==='rejected'?'Meta từ chối nhóm':'Chưa xác minh được nhóm',validation},400);
    groupCheck='Meta đã kiểm tra nhóm · Hợp lệ';
   }
  }
  const id=crypto.randomUUID();
  await createAdReview(pool,actor,id,plan);
  return reply({id,plan,groupCheck,accountName:acc.name});
 }catch(e){
  if(e instanceof MetaPagesError||e instanceof PlanError||e instanceof MetaAdsError)return reply({error:e.message},400);
  return reply({error:sending?'Chưa xác định kết quả. Đối chiếu lịch sử và Meta, không gửi lại.':'Không thể chuẩn bị giao dịch. Kiểm tra quyền, lịch sử và cấu hình máy chủ.'},502);
 }
}
