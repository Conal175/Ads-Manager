import {enrich} from '@/lib/ops-enrich';
import {saveRecord} from '@/lib/ops-server';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {savePreviewVersion,MAX_SAVE_CONFLICTS} from '@/lib/evaluation-save-preview';
import {findSaveConflicts,mediaSaveKeys,saveEvaluationInTransaction,SaveConflictError} from '@/lib/evaluation-save-storage';
import {GoogleAuth} from 'google-auth-library';
import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';
import {pool} from '@/db';
import {graphAds,validId,MetaAdsError} from '@/lib/meta-ad-management';
import {INSIGHT_FIELDS,cleanInsightRows,validInsightRequest} from '@/lib/meta-insights';
import {OBJECTIVES,groupInsights,evaluateMedia,campaignProduct,secondaryMetrics,type Objective,type EvaluationRule,type SheetMedia} from '@/lib/meta-evaluation';
export const dynamic='force-dynamic';
export const maxDuration=60;
const sheetId='1fJHNeYryZq-L5rSp3Ek3eXOiVTIDdsbXq3iua4Nm7Ns';
const sheetTitle='Quản Lý Media & Tạo Tên';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});

async function readSheet():Promise<SheetMedia[]> {
 const settings=await pool.query<{google_service_account_json:string|null}>('SELECT google_service_account_json FROM public.system_settings ORDER BY id LIMIT 1');
 const raw=settings.rows[0]?.google_service_account_json?.trim()||process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
 if(!raw)throw new Error('Chưa cấu hình kết nối Sheet.');
 const credentials=JSON.parse(raw) as {client_email?:string;private_key?:string};
 if(!credentials.client_email||!credentials.private_key)throw new Error('Cấu hình kết nối Sheet không hợp lệ.');
 const client=await new GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/spreadsheets.readonly']}).getClient();
 const base=`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}`;
 const meta=await client.request<{sheets?:{properties?:{title?:string;gridProperties?:{rowCount?:number}}}[]}>({url:`${base}?fields=sheets.properties(title,gridProperties.rowCount)`,timeout:10000});
 const n=meta.data.sheets?.find(s=>s.properties?.title===sheetTitle)?.properties?.gridProperties?.rowCount;
 if(!n||n>10000)throw new Error('Không thể đọc toàn bộ Sheet media hoặc Sheet vượt giới hạn 10.000 dòng.');
 const range=`'${sheetTitle}'!A1:O${n}`;
 const data=await client.request<{values?:unknown[][]}>({url:`${base}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`,timeout:12000});
 const values=data.data.values??[]; const h=values[0]??[];
 if(h[0]!=='Mã Media'||h[12]!=='Tên ADS (Tự động)'||h[14]!=='Link Media / Post ID')throw new Error('Tiêu đề Sheet media không khớp; cần kiểm tra.');
 const text=(v:unknown)=>typeof v==='string'?v.trim():'';
 return values.slice(1).map(r=>({code:text(r[0]),product:text(r[3]),adName:text(r[12]),link:text(r[14])})).filter(r=>r.code);
}
function validRule(x:unknown):x is EvaluationRule {
 if(!x||typeof x!=='object')return false;
 const r=x as EvaluationRule;
 return [r.minSpend,r.minResults,r.warningMarginPct].every(v=>v===null||(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e12)) && typeof r.target==='number'&&Number.isFinite(r.target)&&r.target>0&&r.target<=1e12&&(r.warningMarginPct===null||r.warningMarginPct<=100);
}
export async function POST(req:Request){
 if(!(await sameOrigin()))return reply({error:'Nguồn yêu cầu không hợp lệ.'},403);
 try {
  const client=await authClient(),identity=await resolveIdentity(client);
  if(!identity.authenticated)return reply({error:'Vui lòng đăng nhập.'},401);
  if(!['admin','operator'].includes(identity.role||''))return reply({error:'Bạn không có quyền.'},403);
  const {data:{user}}=await client.auth.getUser();if(!user)return reply({error:'Vui lòng đăng nhập.'},401);
  const body=await req.json();
  if(body.action==='storedAccounts'){
   const result=identity.role==='admin'
    ? await pool.query(`select account_id,max(pulled_at) as latest from public.meta_media_periods group by account_id order by latest desc,account_id limit 501`)
    : await pool.query(`select p.account_id,max(p.pulled_at) as latest from public.meta_media_periods p where exists (select 1 from public.meta_ad_account_grants g where g.user_id=$1 and g.account_id=p.account_id) group by p.account_id order by latest desc,p.account_id limit 501`,[user.id]);
   return reply({accounts:result.rows.slice(0,500),more:result.rows.length>500});
  }
  if(body.action==='rules')return reply({run:null,groups:[],review:[],rules:await readProductRules(),admin:identity.role==='admin'});
  if(body.action==='oldGlobalRules')return reply({rules:await readGlobalRules(),admin:identity.role==='admin'});
  if(body.action==='productRules'){
   const sheet=await readSheet();
   const products=[...new Set(sheet.map(r=>r.product?.trim().toUpperCase()).filter(Boolean))].sort();
   return reply({products,rules:await readProductRules(),admin:identity.role==='admin'});
  }
  if(body.action==='saveProductRules'){
   if(identity.role!=='admin')return reply({error:'Chỉ quản trị viên có thể thiết lập quy tắc.'},403);
   const product=typeof body.product==='string'?body.product.trim().toUpperCase():'';
   const sheet=await readSheet();
   if(!product||!sheet.some(r=>r.product?.trim().toUpperCase()===product))return reply({error:'Sản phẩm không có trong Sheet hoặc chưa có tên ADS hợp lệ.'},400);
   if(!body.rules||typeof body.rules!=='object'||Array.isArray(body.rules)||Object.keys(body.rules).some(k=>!OBJECTIVES.includes(k as Objective))||OBJECTIVES.some(o=>body.rules[o]!==null&&!validRule(body.rules[o])))return reply({error:'Quy tắc không hợp lệ.'},400);
   const db=await pool.connect();try{
    await db.query('BEGIN');await db.query("select pg_advisory_xact_lock(hashtext('meta-product-rule:' || $1))",[product]);
    for(const objective of OBJECTIVES){const rule:EvaluationRule|null=body.rules[objective];
     if(rule===null)await db.query('delete from public.meta_evaluation_product_rules where product=$1 and objective=$2',[product,objective]);
     else await db.query(`insert into public.meta_evaluation_product_rules(product,objective,target,min_spend,min_results,warning_margin_pct) values($1,$2,$3,$4,$5,$6) on conflict(product,objective) do update set target=excluded.target,min_spend=excluded.min_spend,min_results=excluded.min_results,warning_margin_pct=excluded.warning_margin_pct,updated_at=now()`,[product,objective,rule.target,rule.minSpend,rule.minResults,rule.warningMarginPct]);
    }
    await db.query('COMMIT');return reply({ok:true});
   }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
  }
  if(body.action==='legacyRules'){
   const result=identity.role==='admin'
    ? await pool.query(`select account_id,objective,min_spend::text,min_results::text,target::text,warning_margin_pct::text,updated_at::text from public.meta_evaluation_rules order by updated_at desc,account_id,objective limit 501`)
    : await pool.query(`select r.account_id,r.objective,r.min_spend::text,r.min_results::text,r.target::text,r.warning_margin_pct::text,r.updated_at::text from public.meta_evaluation_rules r where exists (select 1 from public.meta_ad_account_grants g where g.user_id=$1 and g.account_id=r.account_id) order by r.updated_at desc,r.account_id,r.objective limit 501`,[user.id]);
   return reply({rules:result.rows.slice(0,500),more:result.rows.length>500});
  }
  if(body.action==='deleteLegacyRule'){
   if(identity.role!=='admin')return reply({error:'Chỉ quản trị viên có thể xóa quy tắc cũ.'},403);
   if(!validId(body.accountId)||!OBJECTIVES.includes(body.objective)||typeof body.updatedAt!=='string'||body.updatedAt.length>100)return reply({error:'Quy tắc cũ không hợp lệ.'},400);
   const result=await pool.query(`delete from public.meta_evaluation_rules where account_id=$1 and objective=$2 and updated_at::text=$3 returning objective`,[body.accountId,body.objective,body.updatedAt]);
   if(!result.rowCount)return reply({error:'Quy tắc đã thay đổi hoặc không còn tồn tại. Hãy tải lại.'},409);
   return reply({ok:true});
  }
  if(body.action==='saveRules'){
   if(identity.role!=='admin')return reply({error:'Chỉ quản trị viên có thể thiết lập quy tắc.'},403);
   if(!body.rules||typeof body.rules!=='object'||Array.isArray(body.rules)||Object.keys(body.rules).some(key=>!OBJECTIVES.includes(key as Objective))||OBJECTIVES.some(objective=>body.rules[objective]!==null&&!validRule(body.rules[objective])))return reply({error:'Quy tắc không hợp lệ; hãy kiểm tra đầy đủ các ngưỡng.'},400);
   const db=await pool.connect();
   try{
    await db.query('BEGIN');
    await db.query("select pg_advisory_xact_lock(hashtext('meta-global-rules'))");
    for(const objective of OBJECTIVES){
     const rule:EvaluationRule|null=body.rules[objective];
     if(rule===null){await db.query('delete from public.meta_evaluation_global_rules where objective=$1',[objective]);continue;}
     await db.query(`insert into public.meta_evaluation_global_rules(objective,min_spend,min_results,target,warning_margin_pct) values($1,$2,$3,$4,$5) on conflict(objective) do update set min_spend=excluded.min_spend,min_results=excluded.min_results,target=excluded.target,warning_margin_pct=excluded.warning_margin_pct,updated_at=now()`,[objective,rule.minSpend,rule.minResults,rule.target,rule.warningMarginPct]);
    }
    await db.query('COMMIT');return reply({ok:true});
   }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
  }
  if(!validId(body.accountId))return reply({error:'ID tài khoản không hợp lệ.'},400);
  if(identity.role!=='admin'){
   const grant=await pool.query('select 1 from public.meta_ad_account_grants where user_id=$1 and account_id=$2',[user.id,body.accountId]);
   if(!grant.rowCount)return reply({error:'Bạn chưa được cấp quyền với tài khoản này.'},403);
  }
  if(body.action==='mediaHistory'||body.action==='latestMediaHistory'){
   const result=body.action==='latestMediaHistory'
    ? await pool.query(`select campaign_id,media_code,since_date::text as since,until_date::text as until,pulled_at,data from public.meta_media_periods where account_id=$1 and pulled_at=(select max(pulled_at) from public.meta_media_periods where account_id=$1) order by campaign_id,media_code limit 501`,[body.accountId])
    : await pool.query(`select campaign_id,media_code,since_date::text as since,until_date::text as until,pulled_at,data from public.meta_media_periods where account_id=$1 order by until_date desc,pulled_at desc,id desc limit 501`,[body.accountId]);
   const rules=await readProductRules();
   return reply({periods:result.rows.slice(0,500).map(r=>({...r,evaluation:evaluateMedia({objective:r.data.objective,spend:r.data.spend,results:r.data.results,reach:r.data.reach,complete:true,matched:true,rule:rules[campaignProduct(r.data.campaignName)??'']?.[r.data.objective as Objective]??null})})),more:result.rows.length>500});
  }
  if(body.action==='history'){
   const history=await pool.query(`select id::text,since_date::text as since,until_date::text as until,status,started_at,finished_at from public.meta_evaluation_runs where account_id=$1 order by id desc limit 100`,[body.accountId]);
   return reply({history:history.rows});
  }
  if(body.action==='savedReport'){
   if(typeof body.id!=='string'||!/^\d{1,20}$/.test(body.id))return reply({error:'Bản lưu không hợp lệ.'},400);
   const result=await pool.query(`select id::text,status,started_at,finished_at,error_message,rows,sheet,since_date::text as since,until_date::text as until from public.meta_evaluation_runs where account_id=$1 and id=$2`,[body.accountId,body.id]);
   if(!result.rows[0])return reply({error:'Không tìm thấy bản lưu.'},404);
   return reply(await buildReport(result.rows[0],identity.role==='admin'));
  }
  if(!validInsightRequest('ad',body.since,body.until))return reply({error:'Khoảng ngày không hợp lệ (tối đa 366 ngày, không chọn ngày tương lai).'},400);
  if(['previewSave','save'].includes(body.action)){
   const secret=process.env.META_READ_ACCESS_TOKEN?.trim();
   if(!secret||typeof body.snapshot!=='string'||body.snapshot.length>5000000||typeof body.signature!=='string'||!/^[a-f0-9]{64}$/.test(body.signature))return reply({error:'Dữ liệu tạm không hợp lệ; hãy kéo lại.'},400);
   const signature=createHmac('sha256',secret).update(body.snapshot).digest();
   if(!timingSafeEqual(signature,Buffer.from(body.signature,'hex')))return reply({error:'Dữ liệu tạm không hợp lệ; hãy kéo lại.'},400);
   let snap;try{snap=JSON.parse(body.snapshot);}catch{return reply({error:'Dữ liệu tạm không hợp lệ; hãy kéo lại.'},400);}
   if(snap.user!==user.id||snap.accountId!==body.accountId||snap.since!==body.since||snap.until!==body.until||!Number.isFinite(snap.expires)||snap.expires<Date.now()||!Array.isArray(snap.rows)||!Array.isArray(snap.sheet)||snap.status!=='complete')return reply({error:'Dữ liệu tạm hết hạn hoặc không khớp; hãy kéo lại.'},400);
   if(!['media','detail'].includes(body.kind))return reply({error:'Loại lưu không hợp lệ.'},400);
   const matched=groupInsights(snap.rows,snap.sheet);
   if(body.kind==='media' && (matched.review.length>0||!matched.groups.length))return reply({error:'Chưa thể lưu media: lượt kéo không có media hoặc còn dòng cần kiểm tra.'},400);
   const keys=mediaSaveKeys(matched.groups);
   if(body.action==='previewSave'){
    const conflicts=await findSaveConflicts(pool,body.kind,body.accountId,body.since,body.until,keys);
    if(conflicts.length>MAX_SAVE_CONFLICTS)return reply({error:'Có hơn 500 bản giao kỳ; chưa thể hiển thị đầy đủ. Không thực hiện thay thế.'},409);
    return reply({conflicts,version:savePreviewVersion(body.kind,body.signature,conflicts),kind:body.kind,groupCount:keys.length});
   }
   if(body.confirm!==true||typeof body.version!=='string'||!/^[a-f0-9]{64}$/.test(body.version))return reply({error:'Hãy xem trước và xác nhận trước khi lưu.'},400);
   const db=await pool.connect();
   try{
    await db.query('BEGIN');
    await db.query(body.kind==='media'?"select pg_advisory_xact_lock(hashtext('meta-media:' || $1))":"select pg_advisory_xact_lock(hashtext('meta-eval:' || $1))",[body.accountId]);
    const result=await saveEvaluationInTransaction(db,{kind:body.kind,accountId:body.accountId,since:body.since,until:body.until,userId:user.id,signature:body.signature,snapshot:snap,groups:matched.groups},body.version);
    await db.query('COMMIT');return reply({ok:true,...result});
   }catch(e){await db.query('ROLLBACK');if(e instanceof SaveConflictError)return reply({error:e.message},409);throw e;}finally{db.release();}
  }
  if(body.action==='sync'){
   try {
    const startedAt=new Date().toISOString();
    const token=process.env.META_READ_ACCESS_TOKEN?.trim(),version=process.env.META_GRAPH_API_VERSION?.trim()||'v24.0';
    if(!token||!/^v\d{2}\.0$/.test(version))throw new Error('Kết nối Meta chưa được cấu hình.');
    const sheet=await readSheet();const rows:Record<string,unknown>[]=[];let after:string|null=null,more=false;const cursors=new Set<string>();
    for(let i=0;i<4;i++){
     const params:Record<string,string>={fields:INSIGHT_FIELDS,level:'ad',time_range:JSON.stringify({since:body.since,until:body.until}),limit:'100'};
     if(after)params.after=after;
     const rawPage=await graphAds(token,version,`act_${body.accountId}/insights`,params);const page=cleanInsightRows(rawPage);
     if(!Array.isArray(rawPage.data)||rawPage.data.length!==page.rows.length||page.rows.some(r=>r.account_id!==body.accountId||r.date_start!==body.since||r.date_stop!==body.until))throw new Error('Dữ liệu Meta không đầy đủ hoặc sai kỳ.');
     rows.push(...page.rows);more=page.more;
     if(!more)break;
     if(!page.nextCursor||cursors.has(page.nextCursor))break;
     cursors.add(page.nextCursor);after=page.nextCursor;
    }
    const status=more?'partial':'complete',finishedAt=new Date().toISOString();
    const error=more?'Còn trang chưa tải hoặc không có cursor hợp lệ; chưa đủ dữ liệu để đánh giá.':null;
    const snap={user:user.id,accountId:body.accountId,since:body.since,until:body.until,startedAt,finishedAt,status,error,rows,sheet,expires:Date.now()+24*60*60*1000};
    const snapshot=JSON.stringify(snap),signature=createHmac('sha256',token).update(snapshot).digest('hex');
    const report=await buildReport({status,started_at:startedAt,finished_at:finishedAt,error_message:error,rows,sheet},identity.role==='admin');
    const message=more?'Chưa tải hết dữ liệu; không thể lưu hoặc đưa ra kết luận. Giới hạn 400 dòng/lần.':report.review.length?'Có dòng cần kiểm tra; chỉ có thể xem trước lưu bản chi tiết.':'Dữ liệu chỉ ở tạm thời; xem trước và xác nhận nếu muốn lưu lịch sử.';
    let cached=false;
    if(!more)try{await enrich(rows,body.accountId);await saveRecord('snapshot',body.accountId,body.since+'_'+body.until,{rows,since:body.since,until:body.until});cached=true}catch{}
    return reply({report,snapshot,signature,message:cached?'Đã cập nhật Tổng quan và Đề xuất. Lưu lịch sử riêng nếu cần.':more?message:'Không lưu được dữ liệu chung.'});
   } catch (error) {
    if(error instanceof MetaAdsError && error.code===190)return reply({error:error.message,code:190},502);
    return reply({error:'Không thể kéo dữ liệu Meta hoặc đọc Sheet. Kiểm tra kết nối và quyền; chưa đánh giá.'},502);
   }
  }
  return reply({error:'Thao tác không hợp lệ.'},400);
 }catch{return reply({error:'Không thể xử lý yêu cầu. Kiểm tra cấu hình và quyền hệ thống.'},500);}
}
async function buildReport(run:{id?:string;status:string;started_at:string;finished_at:string|null;error_message:string|null;rows:Record<string,unknown>[];sheet:SheetMedia[];since?:string;until?:string},admin:boolean){
 const ruleMap=await readProductRules();
 const {groups,review}=groupInsights(run.rows,run.sheet);
 const evaluated=groups.map(g=>({...g,ads:g.ads.map(a=>({ad_id:a.ad_id,ad_name:a.ad_name,account_currency:a.account_currency,spend:a.spend,reach:a.reach,actions:a.actions})),secondary:secondaryMetrics(g.ads),evaluation:evaluateMedia({objective:g.objective,spend:g.spend,results:g.results,reach:g.reach,complete:run.status==='complete',matched:true,rule:ruleMap[campaignProduct(g.campaignName)??'']?.[g.objective]??null})}));
 return {run:{id:run.id,status:run.status,startedAt:run.started_at,finishedAt:run.finished_at,error:run.error_message,count:run.rows.length,since:run.since,until:run.until},groups:evaluated,review,rules:ruleMap,admin};
}

async function readProductRules(){
 const rows=await pool.query(`select product,objective,min_spend,min_results,target,warning_margin_pct from public.meta_evaluation_product_rules`);
 const rules:Record<string,Partial<Record<Objective,EvaluationRule>>>={};
 for(const r of rows.rows){rules[r.product]??={};rules[r.product][r.objective as Objective]={target:Number(r.target),minSpend:r.min_spend===null?null:Number(r.min_spend),minResults:r.min_results===null?null:Number(r.min_results),warningMarginPct:r.warning_margin_pct===null?null:Number(r.warning_margin_pct)};}
 return rules;
}

async function readGlobalRules(){
 const rules=await pool.query(`select objective,min_spend,min_results,target,warning_margin_pct from public.meta_evaluation_global_rules`);
 const ruleMap:Partial<Record<Objective,EvaluationRule>>={};for(const r of rules.rows)ruleMap[r.objective as Objective]={minSpend:Number(r.min_spend),minResults:Number(r.min_results),target:Number(r.target),warningMarginPct:Number(r.warning_margin_pct)};
 return ruleMap;
}
