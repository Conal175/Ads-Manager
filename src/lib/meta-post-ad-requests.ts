import {pausedStep,type Plan} from './paused-plan';
import {validatePostAdPlan,postAdStep,type PostAdPlan,type AdCreateStep} from './meta-post-ad-plan';
import type {CreateResult} from './meta-ad-create-transport';
type Db={query:(sql:string,params:unknown[])=>Promise<{rows:Record<string,unknown>[]}>};
const stages=['campaign','adset','creative','ad'] as const;
type Stage=typeof stages[number];
const columns:Record<Stage,string>={campaign:'campaign_id',adset:'adset_id',creative:'creative_id',ad:'ad_id'};
/** No Meta calls. The review is bound to an actor, account and immutable plan. */
export async function createAdReview(db:Db,actor:string,id:string,plan:PostAdPlan){
 const invalid=validatePostAdPlan(plan);if(invalid)throw Error(invalid);
 const r=await db.query(`insert into public.meta_post_ad_requests(id,actor_id,account_id,plan,expires_at) values($1,$2,$3,$4::jsonb,now()+interval '10 minutes') returning id::text,account_id,plan,status,expires_at`,[id,actor,plan.accountId,JSON.stringify(plan)]);return r.rows[0];
}
/** A single update is the one-time claim. Account-level index prevents concurrent dispatches. */
export async function claimAdReview(db:Db,actor:string,id:string,previousCount=0){
 const r=await db.query(`update public.meta_post_ad_requests as current_request set status='sending',updated_at=now() where id=$1 and actor_id=$2 and status='review' and expires_at>now()
 and (plan->'batch' is null or $3::int=(select count(*) from public.meta_post_ad_requests old
 where old.actor_id=current_request.actor_id and old.account_id=current_request.account_id and (old.status='completed' or (old.status='rejected' and old.campaign_id is not null and old.error_code is not null and old.plan->>'v3'='true'))
 and (old.plan->'batch'->>'campaign'=current_request.plan->'batch'->>'campaign' or old.plan->'batch'->>'item'=current_request.plan->'batch'->>'item')))
 returning id::text,account_id,plan`,[id,actor,previousCount]);return r.rows[0]??null;
}
async function beginStage(db:Db,actor:string,id:string,stage:Stage,previous:Stage|null){
 const result=await db.query(`update public.meta_post_ad_requests set stage=$3,updated_at=now() where id=$1 and actor_id=$2 and status='sending' and stage is not distinct from $4 and ${columns[stage]} is null ${previous?`and ${columns[previous]} is not null`:''} returning id`,[id,actor,stage,previous]);
 return result.rows.length===1;
}
async function acceptStage(db:Db,actor:string,id:string,stage:Stage,metaId:string){
 if(!/^\d{1,30}$/.test(metaId))throw Error('ID Meta không hợp lệ.');
 const result=await db.query(`update public.meta_post_ad_requests set ${columns[stage]}=$4, status=${stage==='ad'?"'completed'":"status"},updated_at=now() where id=$1 and actor_id=$2 and status='sending' and stage=$3 and ${columns[stage]} is null returning id`,[id,actor,stage,metaId]);
 return result.rows.length===1;
}
async function failStage(db:Db,actor:string,id:string,stage:Stage,result:Exclude<CreateResult,{status:'accepted'}>){
 const status=result.status==='rejected'&&stage==='campaign'?'rejected':'needs_attention';
 const saved=await db.query(`update public.meta_post_ad_requests set status=case when $5::integer is not null and plan->'batch' is not null and plan->>'v3'='true' then 'rejected' else $4 end,error_code=$5,meta_error=$6::jsonb,updated_at=now() where id=$1 and actor_id=$2 and status='sending' and stage=$3 returning id`,[id,actor,stage,status,result.status==='rejected'?result.code??null:null,result.detail?JSON.stringify(result.detail):null]);return saved.rows.length===1;
}
/**
 * Only call with a just-claimed review after checking actor and manage permission.
 * Each step is journaled before dispatch and its ID is persisted before the next.
 * A crash/DB failure leaves the row sending; no recovery path retries it.
 */
export async function runClaimedAdReview(db:Db,actor:string,id:string,send:(step:AdCreateStep,campaign?:string)=>Promise<CreateResult>,reused:{campaign?:string;adset?:string}={}){
 const saved=await db.query("select plan,account_id from public.meta_post_ad_requests where id=$1 and actor_id=$2 and status='sending' and stage is null",[id,actor]);
 if(!saved.rows[0])return {status:'unknown' as const,stage:'campaign' as const};
 const plan=saved.rows[0].plan as PostAdPlan;
 if(validatePostAdPlan(plan)||plan.accountId!==saved.rows[0].account_id)throw Error('Bản xem lại không hợp lệ.');
 const created:{campaign?:string;adset?:string;creative?:string}={};
 for(let i=0;i<stages.length;i++){
  const stage=stages[i];const step='mode' in plan?pausedStep(plan as Plan,stage,created):postAdStep(plan,stage,created);
  if(!await beginStage(db,actor,id,stage,i?stages[i-1]:null))return {status:'unknown' as const,stage};
  let result:CreateResult;try{
   const existing=stage==='campaign'||stage==='adset'?reused[stage]:undefined;
   result=existing?{status:'accepted',id:existing}:await send(step,created.campaign);
  }catch{result={status:'unknown'};}
  if(result.status!=='accepted'){if(!await failStage(db,actor,id,stage,result))return {status:'unknown' as const,stage};return {status:result.status,stage,...(result.detail?{detail:result.detail}:{}),...(result.status==='rejected'&&result.field?{field:result.field}:{}),...(result.status==='rejected'&&result.subcode?{subcode:result.subcode}:{})};}
  if(!await acceptStage(db,actor,id,stage,result.id))return {status:'unknown' as const,stage};
  if(stage!=='ad')created[stage]=result.id;
 }
 return {status:'completed' as const};
}

// Only release a definite creative rejection. Keep the full journal and both parent IDs.
export async function closeCreativeFailure(db:Db,actor:string,account:string,id:string){
 const r=await db.query(`update public.meta_post_ad_requests set status='rejected',updated_at=now()
 where actor_id=$1 and account_id=$2 and id=$3 and status='needs_attention'
 and stage='creative' and error_code in (10,100,190,200) and campaign_id is not null and adset_id is not null
 and creative_id is null and ad_id is null and plan->'batch' is null returning id`,[actor,account,id]);
 return r.rows.length===1;
}

export async function reserveRecovery(db:Db,actor:string,account:string,id:string){
 const r=await db.query(`update public.meta_post_ad_requests set status='rejected',updated_at=now(),
 plan=plan||'{"recoveryUsed":true}'::jsonb
 where actor_id=$1 and account_id=$2 and id=$3 and status in ('needs_attention','rejected')
 and stage='creative' and error_code in (10,100,190,200) and campaign_id is not null and adset_id is not null
 and creative_id is null and ad_id is null and plan->'batch' is null and plan->'recoveryUsed' is null returning id`,[actor,account,id]);
 return r.rows.length===1;
}
