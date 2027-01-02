/** Fields for optional, read-only inspection. Missing fields are not defaults. */
export const COPY_INSPECTION_FIELDS = {
 campaign: ['id','account_id','name','objective','status','effective_status','daily_budget','lifetime_budget','budget_remaining','bid_strategy','special_ad_categories'],
 adset: ['id','campaign_id','name','status','effective_status','daily_budget','lifetime_budget','start_time','end_time','optimization_goal','billing_event','bid_amount','targeting'],
 ad: ['id','campaign_id','adset_id','name','status','effective_status','creative{id,name,object_story_id,effective_object_story_id}'],
} as const;
export type InspectionKind = keyof typeof COPY_INSPECTION_FIELDS;
const FIELDS:Record<InspectionKind,readonly string[]> = {
 campaign: COPY_INSPECTION_FIELDS.campaign,
 adset: COPY_INSPECTION_FIELDS.adset,
 ad: ['id','campaign_id','adset_id','name','status','effective_status','creative'],
};
/** Bound nested output, discard properties not requested, and retain missing versus null. */
export function cleanCopyInspection(kind:InspectionKind,source:Record<string,unknown>) {
 const out:Record<string,unknown>={}; const omitted:string[]=[];
 for(const key of FIELDS[kind]) {
  if(!(key in source))continue;
  let value=source[key];
  if(key==='creative' && value!==null) {
   if(!value||typeof value!=='object'||Array.isArray(value)){omitted.push(key);continue;}
   const c=value as Record<string,unknown>;value=Object.fromEntries(['id','name','object_story_id','effective_object_story_id'].filter(k=>typeof c[k]==='string').map(k=>[k,c[k]]));
  }
  if(value===null||typeof value==='string'||typeof value==='number'||typeof value==='boolean'||Array.isArray(value)||(key==='targeting' && typeof value==='object')||key==='creative') {
   const serialized=JSON.stringify(value);
   if(serialized && serialized.length<=20000)out[key]=value;else omitted.push(key);
  } else omitted.push(key);
 }
 return {fields:out,omitted};
}
