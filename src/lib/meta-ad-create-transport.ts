import type {AdCreateStep} from './meta-post-ad-plan';
export type CreateResult={status:'accepted';id:string}|{status:'rejected';code?:number;subcode?:number;field?:string}|{status:'unknown'};
/** One request only. The caller is responsible for a durable single-use claim and recording before and after. */
export async function sendPausedAdStep(token:string,version:string,step:AdCreateStep,fetcher:typeof fetch=fetch):Promise<CreateResult>{
 return dispatch(token,version,step,fetcher,false);
}
async function dispatch(token:string,version:string,step:AdCreateStep,fetcher:typeof fetch,verified:boolean):Promise<CreateResult>{
 if(!token.trim()||!/^v\d{2}\.0$/.test(version)||!/^act_\d{1,30}\/(campaigns|adsets|adcreatives|ads)$/.test(step.path))throw Error('Cấu hình Meta không hợp lệ.');
 const edge=step.path.split('/')[1];
 if((step.stage==='campaign'&&edge!=='campaigns')||(step.stage==='adset'&&edge!=='adsets')||(step.stage==='creative'&&edge!=='adcreatives')||(step.stage==='ad'&&edge!=='ads'))throw Error('Bước không hợp lệ.');
 if(step.stage!=='creative'&&step.params.status!==(verified&&['adset','ad'].includes(step.stage)?'ACTIVE':'PAUSED'))throw Error('Chỉ hỗ trợ tạo ở trạng thái tạm dừng.');
 const url=new URL(`https://graph.facebook.com/${version}/${step.path}`);
 let response:Response;try{response=await fetcher(url,{method:'POST',headers:{Authorization:`Bearer ${token.trim()}`,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(step.params).toString(),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});}catch{return {status:'unknown'};}
 let body:unknown;try{body=await response.json();}catch{return {status:'unknown'};}
 if(!body||typeof body!=='object'||Array.isArray(body))return {status:'unknown'};
 const data=body as Record<string,unknown>;
 if(response.ok&&typeof data.id==='string'&&/^\d{1,30}$/.test(data.id)&&!data.error)return {status:'accepted',id:data.id};
 // Only a well-formed Meta client-error rejection is definite. Timeouts, rate limits,
 // server failures and unexpected replies remain unknown and must never be retried automatically.
 const error=data.error && typeof data.error==='object'&&!Array.isArray(data.error)?data.error as Record<string,unknown>:null;
 // Return only known field names, never the raw Graph error or submitted values.
 const blame=(error?.error_data as {blame_field_specs?:unknown})?.blame_field_specs;
 const fields=['object_story_spec','video_data','link_data','video_id','image_url','image_hash','call_to_action','page_id','asset_feed_spec','degrees_of_freedom_spec','message','title','targeting','facebook_positions'];
 const field=Array.isArray(blame)&&Array.isArray(blame[0])?blame[0].filter(k=>fields.includes(k)).join('.'):'';
 if(response.status>=400&&response.status<500&&response.status!==429&&error&&typeof error.code==='number'&&[10,100,190,200].includes(error.code)&&error.is_transient!==true)return {status:'rejected',code:error.code,...(field?{field}:{}),...(typeof error.error_subcode==='number'&&Number.isSafeInteger(error.error_subcode)?{subcode:error.error_subcode}:{})};
 return {status:'unknown'};
}

// The server controls status. Never accept ACTIVE from the client or enable a campaign.
export async function sendUnderPausedCampaign(token:string,version:string,step:AdCreateStep,account:string,expected:string|undefined,
 read:(id:string,fields:string)=>Promise<Record<string,unknown>>,fetcher:typeof fetch=fetch):Promise<CreateResult>{
 if(step.stage!=='adset'&&step.stage!=='ad')return sendPausedAdStep(token,version,step,fetcher);
 if(step.params.status!=='PAUSED'||step.path!=='act_'+account+'/'+(step.stage==='ad'?'ads':'adsets'))throw Error('Sai tài khoản hoặc trạng thái');
 let parent=step.params.campaign_id;
 if(step.stage==='ad'){
  const group=await read(step.params.adset_id,'account_id,campaign_id,status');
  if(group.account_id!==account||group.status!=='ACTIVE'||typeof group.campaign_id!=='string')throw Error('Nhóm chưa bật hoặc sai tài khoản');
  parent=group.campaign_id;
 }
 if(!expected||parent!==expected||!/^\d+$/.test(parent))throw Error('Thiếu chiến dịch');
 const campaign=await read(parent,'account_id,status');
 if(campaign.account_id!==account||campaign.status!=='PAUSED')throw Error('Chưa xác minh chiến dịch tắt');
 return dispatch(token,version,{...step,params:{...step.params,status:'ACTIVE'}},fetcher,true);
}
