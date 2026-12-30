import {identify} from './report-identity';
/** Pure, conservative helpers for a future server-side Meta evaluation pipeline.
 * No network calls, storage, or Meta mutations are performed here.
 */
export const OBJECTIVES = ['MESS', 'PURCHASES', 'CONVERSION', 'TRAFFIC'] as const;
export type Objective = typeof OBJECTIVES[number];
export type SheetMedia = {code:string; adName:string; link:string; product?:string};
export type Match = {ok:true; objective:Objective; code:string; link:string} | {ok:false; reason:string};
const norm=(v:unknown)=>typeof v==='string'?v.trim().toUpperCase():'';

/** The current Sheet naming convention consists of five non-empty underscore-separated fields. */
export function campaignObjective(name:unknown):Objective|null {
 if(typeof name!=='string')return null;
 const resolved=identify(name).objective;
 if(resolved&&OBJECTIVES.includes(resolved as Objective))return resolved as Objective;
 const parts=name.trim().split('_');
 if(parts.length!==5 || parts.some(x=>!x.trim()))return null;
 const objective=norm(parts[1]);
 return OBJECTIVES.includes(objective as Objective)?objective as Objective:null;
}

/** Match only a unique Sheet row. Accept the exact current name or its legacy
 * PRODUCT_CODE_TYPE equivalent, so changing the Sheet does not orphan older ads. */
export function matchMedia(campaignName:unknown,adName:unknown,sheet:SheetMedia[]):Match {
 const objective=campaignObjective(campaignName);
 if(!objective)return {ok:false,reason:'Tên chiến dịch hoặc mục tiêu không hợp lệ.'};
 if(typeof adName!== 'string'||!adName.trim())return {ok:false,reason:'Thiếu tên quảng cáo.'};
 const parts=norm(adName).split('_');
 const codes=parts.filter(p=>/^M\d+$/.test(p));
 if(parts.length<3 || parts.some(p=>!p.trim()) || codes.length!==1 || codes[0]!==parts[1] || !['VID','IMG'].includes(parts[parts.length-1]))return {ok:false,reason:'Tên quảng cáo không đúng cấu trúc hoặc mã media không rõ.'};
 const matches=sheet.filter(row=>norm(row.code)===codes[0]);
 if(matches.length!==1)return {ok:false,reason:'Mã media không có hoặc bị trùng trong Sheet.'};
 const expected=norm(matches[0].adName), expectedParts=expected.split('_');
 const expectedCodes=expectedParts.filter(p=>/^M\d+$/.test(p));
 if(expectedParts.length<3 || expectedParts.some(p=>!p.trim()) || expectedCodes.length!==1 || expectedCodes[0]!==codes[0] || expectedParts[1]!==codes[0] || !['VID','IMG'].includes(expectedParts[expectedParts.length-1]))return {ok:false,reason:'Tên trong Sheet không hợp lệ hoặc mã media không rõ.'};
 if(matches[0].product && norm(matches[0].product)!==expectedParts[0])return {ok:false,reason:'Sản phẩm trong Sheet và tên quảng cáo không khớp.'};
 const legacy=[expectedParts[0],expectedParts[1],expectedParts[expectedParts.length-1]].join('_');
 if(norm(adName)!==expected && norm(adName)!==legacy)return {ok:false,reason:'Tên quảng cáo không khớp tên trong Sheet hoặc tên cũ.'};
 if(!matches[0].link.trim())return {ok:false,reason:'Dòng media chưa có link Media / Post ID.'};
 return {ok:true,objective,code:codes[0],link:matches[0].link.trim()};
}

export type EvaluationRule={minSpend:number|null; minResults:number|null; target:number; warningMarginPct:number|null};
export type EvaluationInput={objective:Objective; spend:number|null; results:number|null; reach:number|null; complete:boolean; matched:boolean; rule:EvaluationRule|null};
export type Evaluation={status:'đạt'|'cần theo dõi'|'chưa đạt'|'chưa đủ dữ liệu'|'cần kiểm tra'; recommendation:string; reason:string; formula:string; value:number|null};
const out=(status:Evaluation['status'],recommendation:string,reason:string,formula='',value:number|null=null):Evaluation=>({status,recommendation,reason,formula,value});
const valid=(v:number|null):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
/** Rules are explicit inputs; no default threshold is invented. Reach must already be deduplicated for the exact group and period. */
export function evaluateMedia(input:EvaluationInput):Evaluation {
 if(!input.matched)return out('cần kiểm tra','Kiểm tra ghép mã','Không thể xác định chắc chắn media hoặc mục tiêu.');
 if(!input.complete)return out('chưa đủ dữ liệu','Kiểm tra đồng bộ','Dữ liệu kỳ đánh giá chưa đầy đủ hoặc đồng bộ lỗi.');
 const r=input.rule;
 if(!r || (r.minSpend!==null&&!valid(r.minSpend))||(r.minResults!==null&&!valid(r.minResults))||!valid(r.target)||r.target===0||(r.warningMarginPct!==null&&(!valid(r.warningMarginPct)||r.warningMarginPct>100)))return out('chưa đủ dữ liệu','Thiết lập quy tắc','Chưa có quy tắc hợp lệ cho mục tiêu này.');
 if(!valid(input.spend))return out('chưa đủ dữ liệu','Kiểm tra dữ liệu','Thiếu chi tiêu.');
 if(r.minSpend!==null && input.spend<r.minSpend)return out('chưa đủ dữ liệu','Theo dõi','Chi tiêu chưa đạt mức tối thiểu.');
 const isReach=input.objective==='TRAFFIC';
 const count=isReach?input.reach:input.results;
 const formula=isReach?'Số người tiếp cận không trùng của media trong chiến dịch, theo kỳ':'Tổng chi tiêu / tổng số kết quả';
 if(!valid(count))return out('chưa đủ dữ liệu','Kiểm tra dữ liệu',isReach?'Chưa có số tiếp cận không trùng cho nhóm này.':'Meta không trả về số kết quả.',formula);
 if((r.minResults!==null && count<r.minResults) || (!isReach && count===0))return out('chưa đủ dữ liệu','Theo dõi','Chưa đủ số kết quả tối thiểu để đánh giá.',formula);
 const value=isReach?count:input.spend/count;
 const achieved=isReach?value>=r.target:value<=r.target;
 const near=r.warningMarginPct!==null&&(isReach?value>=r.target*(1-r.warningMarginPct/100):value<=r.target*(1+r.warningMarginPct/100));
 if(achieved)return out('đạt','Tiếp tục','Chỉ số đạt ngưỡng đã thiết lập.',formula,value);
 if(near)return out('cần theo dõi','Theo dõi','Chỉ số nằm trong khoảng theo dõi đã thiết lập.',formula,value);
 return out('chưa đạt','Cân nhắc kiểm tra hoặc tạm dừng','Chỉ số không đạt ngưỡng đã thiết lập.',formula,value);
}

export function campaignProduct(name:unknown):string|null {
 if(!campaignObjective(name)||typeof name!=='string')return null;
 return identify(name).product||null;
}

export type InsightRow=Record<string,unknown>;
export type EvaluationGroup={campaignId:string;campaignName:string;mediaCode:string;objective:Objective;link:string;ads:InsightRow[];spend:number|null;results:number|null;reach:number|null};
const nonnegative=(v:unknown):number|null=>{
 if(typeof v!=='string'||!/^\d+(?:\.\d+)?$/.test(v))return null;
 const n=Number(v);return Number.isFinite(n)?n:null;
};
const actionTypes:Record<Exclude<Objective,'TRAFFIC'>,string>={MESS:'onsite_conversion.messaging_conversation_started_7d',PURCHASES:'purchase',CONVERSION:'complete_registration'};
function findAction(row:InsightRow,objective:Exclude<Objective,'TRAFFIC'>):number|null {
 if(!Array.isArray(row.actions))return null;
 if(objective==='PURCHASES')return purchaseValue(row.actions);
 const matches=row.actions.filter((x:unknown)=>x&&typeof x==='object'&&(x as {action_type?:unknown}).action_type===actionTypes[objective]);
 return matches.length===1?nonnegative(matches[0].value):null;
}
/** Evaluate one ad from the same Meta period without distributing group totals. */
export function evaluateInsightAd(row:InsightRow, objective:Objective, complete:boolean, rule:EvaluationRule|null) {
 const spend=nonnegative(row.spend),reach=nonnegative(row.reach);
 const results=objective==='TRAFFIC'?null:findAction(row,objective);
 return {spend,reach,results,evaluation:evaluateMedia({objective,spend,reach,results,complete,matched:true,rule})};
}
export function groupInsights(rows:InsightRow[],sheet:SheetMedia[]):{groups:EvaluationGroup[];review:{campaign:string;ad:string;reason:string}[]} {
 const map=new Map<string,EvaluationGroup>(),review:{campaign:string;ad:string;reason:string}[]=[];
 const seen=new Set<string>();
 for(const row of rows){
  const campaign=typeof row.campaign_name==='string'?row.campaign_name:'',ad=typeof row.ad_name==='string'?row.ad_name:'';
  const campaignId=typeof row.campaign_id==='string'?row.campaign_id:'',adId=typeof row.ad_id==='string'?row.ad_id:'';
  const match=matchMedia(campaign,ad,sheet);
  if(!/^\d+$/.test(campaignId)||!/^\d+$/.test(adId)||!match.ok){review.push({campaign,ad,reason:!match.ok?match.reason:'Thiếu ID chiến dịch hoặc quảng cáo.'});continue;}
  if(seen.has(adId)){review.push({campaign,ad,reason:'ID quảng cáo xuất hiện nhiều lần; không đánh giá dữ liệu này.'});continue;}seen.add(adId);
  const product=campaignProduct(campaign);
  if(!product||norm(ad).split('_')[0]!==product){review.push({campaign,ad,reason:'Sản phẩm trong tên chiến dịch và quảng cáo không khớp.'});continue;}
  const key=`${campaignId}:${match.code}`;
  const group=map.get(key)??{campaignId,campaignName:campaign,mediaCode:match.code,objective:match.objective,link:match.link,ads:[],spend:null,results:null,reach:null};
  group.ads.push(row);map.set(key,group);
 }
 for(const group of map.values()){
  const spend=group.ads.map(r=>nonnegative(r.spend));
  group.spend=spend.every(x=>x!==null)?spend.reduce<number>((a,b)=>a+b!,0):null;
  if(group.objective!=='TRAFFIC'){
   const objective=group.objective;const results=group.ads.map(r=>findAction(r,objective));
   group.results=results.every(x=>x!==null)?results.reduce<number>((a,b)=>a+b!,0):null;
  }
  // A single ad's period-level reach is deduplicated by Meta; sums across ads are not.
  group.reach=group.ads.length===1?nonnegative(group.ads[0].reach):null;
 }
 return {groups:[...map.values()],review};
}

/** Aggregate additive counts, then calculate ratios. Reach is never summed across ads. */
export function secondaryMetrics(ads:InsightRow[]) {
 const sum=(key:string):number|null=>{const values=ads.map(a=>nonnegative(a[key]));return values.length&&values.every(v=>v!==null)?values.reduce<number>((a,b)=>a+b!,0):null;};
 const spend=sum('spend'), impressions=sum('impressions'), clicks=sum('inline_link_clicks');
 const reach=ads.length===1?nonnegative(ads[0].reach):null;
 return {impressions,linkClicks:clicks,cpm:spend!==null&&impressions?spend/impressions*1000:null,linkCtr:clicks!==null&&impressions?clicks/impressions*100:null,linkCpc:spend!==null&&clicks?spend/clicks:null,frequency:impressions!==null&&reach?impressions/reach:null};
}

export function purchaseValue(actions:unknown){
 if(!Array.isArray(actions))return null;
 for(const type of ['omni_purchase','purchase','offsite_conversion.fb_pixel_purchase']){
  const matches=actions.filter(x=>x?.action_type===type);
  if(matches.length)return matches.length===1?nonnegative(matches[0].value):null;
 }
 return null;
}
