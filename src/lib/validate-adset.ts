import {metaDetail} from './launcher-diagnostics';
import type {AdCreateStep} from './meta-post-ad-plan';

// Isolated from create/claim/retry. The caller supplies only a server-rebuilt step.
export async function validateAdset(token:string,version:string,account:string,campaign:string,step:AdCreateStep,fetcher:typeof fetch=fetch){
 if(!/^v\d{2}\.0$/.test(version)||!/^\d+$/.test(account)||!/^\d+$/.test(campaign)||
    step.stage!=='adset'||step.path!=='act_'+account+'/adsets'||step.params.campaign_id!==campaign||
    step.params.status!=='PAUSED')throw Error('Invalid validation scope');
 const body=new URLSearchParams(step.params);
 body.set('status','ACTIVE'); // Match sendUnderPausedCampaign exactly.
 body.set('execution_options','["validate_only"]');
 const at=new Date().toISOString();
 try{
  const res=await fetcher('https://graph.facebook.com/'+version+'/act_'+account+'/adsets',{
   method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/x-www-form-urlencoded'},body:body.toString()
  });
  const data=await res.json();
  if(res.ok&&data?.success===true&&!data.error&&!data.id)return {at,status:'valid',api_version:version};
  const error=data?.error&&typeof data.error==='object'?data.error:null;
  return {at,status:error&&res.status>=400&&res.status<500&&res.status!==429&&!error.is_transient?'rejected':'unknown',
   detail:metaDetail(error,res.status,version,token.trim())};
 }catch{return {at,status:'unknown',api_version:version}}
}
