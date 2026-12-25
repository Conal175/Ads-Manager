import {addPageFeedOptions,validatePageFeedOptions,type PageFeedOptions} from './page-feed-options';
/** Meta Page feed publishing primitives. Used only after durable confirmation.
 * Callers must enforce admin authorization, review, explicit confirmation and durable
 * idempotency before calling. Never retry an uncertain result automatically.
 */
export type PublishTiming = {kind:'now'} | {kind:'scheduled';at:string};
export type TextPostPlan = {pageId:string;message:string;timing:PublishTiming;options?:PageFeedOptions};
export type PublishResult =
 | {status:'accepted';id:string}
 | {status:'rejected';code?:number;subcode?:number}
 | {status:'unknown'};
export function validateTextPost(plan:TextPostPlan, now=Date.now()):string|null {
 if(!/^\d{1,30}$/.test(plan.pageId))return 'ID Trang không hợp lệ.';
 if(typeof plan.message!=='string'||!plan.message.trim()||Array.from(plan.message).length>20000||plan.message.includes('\0'))return 'Nội dung không hợp lệ.';
 const optionsError=validatePageFeedOptions(plan.options);if(optionsError)return optionsError;
 if(plan.timing?.kind==='now')return null;
 if(plan.timing?.kind!=='scheduled'||typeof plan.timing.at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(plan.timing.at))return 'Thời gian hẹn không hợp lệ.';
 const when=Date.parse(plan.timing.at);
 // Pages API posts documentation specifies a 10 minute to 30 day window.
 if(!Number.isFinite(when)||when<now+10*60_000||when>now+30*24*60*60_000)return 'Thời gian hẹn phải từ 10 phút đến 30 ngày tính từ hiện tại.';
 return null;
}
export async function publishTextPost(plan:TextPostPlan,pageToken:string,version:string,fetcher:typeof fetch=fetch,now=Date.now()):Promise<PublishResult> {
 const error=validateTextPost(plan,now);
 if(error)throw new Error(error);
 if(!pageToken.trim()||!/^v\d{2}\.0$/.test(version))throw new Error('Thiếu cấu hình Meta.');
 const params=new URLSearchParams({message:plan.message});
 addPageFeedOptions(params,plan.options);
 if(plan.timing.kind==='scheduled'){
  params.set('published','false');
  params.set('scheduled_publish_time',String(Math.floor(Date.parse(plan.timing.at)/1000)));
 }
 let response:Response;
 try {
  response=await fetcher(`https://graph.facebook.com/${version}/${plan.pageId}/feed`,{method:'POST',headers:{Authorization:`Bearer ${pageToken}`,'Content-Type':'application/x-www-form-urlencoded'},body:params,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
 } catch {return {status:'unknown'};}
 let body:{id?:unknown;error?:{code?:unknown;error_subcode?:unknown}};
 try {body=await response.json();}catch{return {status:'unknown'};}
 if(response.ok&&typeof body.id==='string'&&/^\d+(?:_\d+)?$/.test(body.id))return {status:'accepted',id:body.id};
 // A server error, malformed success or ambiguous response can have created a post.
 if(response.status>=400&&response.status<500&&body.error && typeof body.error.code==='number' && ![1,2,4,17,32,341,613].includes(body.error.code)){
  const code=body.error.code,subcode=body.error.error_subcode;
  return {status:'rejected',...(typeof code==='number'?{code}:{}),...(typeof subcode==='number'?{subcode}:{})};
 }
 return {status:'unknown'};
}
