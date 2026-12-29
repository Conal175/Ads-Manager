import {campaignProduct,campaignObjective,evaluateInsightAd,secondaryMetrics,OBJECTIVES,type Objective,type EvaluationRule} from './meta-evaluation';
export type Raw=Record<string,unknown>;
export type Rules=Record<string,Partial<Record<Objective,EvaluationRule>>>;
export type Mapping={product:string;objective:Objective};
const count=(v:unknown)=>typeof v==='string'&&/^\d+(\.\d+)?$/.test(v)?Number(v):null;
function event(ad:Raw,type:string,key='actions'){
 const events=ad[key];
 if(!Array.isArray(events))return null;
 return count(events.find(x=>x?.action_type===type)?.value);
}
export function analyze(ad:Raw,rules:Rules,mapping?:Mapping){
 const campaign=String(ad.campaign_name??''),name=String(ad.ad_name??'');
 const product=mapping?.product||campaignProduct(campaign)||'';
 const objective=mapping?.objective||campaignObjective(campaign);
 const currency=String(ad.account_currency||'');
 const rule=objective&&currency==='VND'?rules[product]?.[objective]:undefined;
 const {spend,reach,results,evaluation}=evaluateInsightAd(ad,objective||'MESS',true,rule??null);
 const metrics=secondaryMetrics([ad]);
 const views=event(ad,'video_view'),landing=event(ad,'landing_page_view');
 const code=name.match(/(?:^|_)(M\d+)(?:_|$)/i)?.[1]?.toUpperCase();
 const status=!objective||!product?'cần kiểm tra':evaluation.status;
 const reason=!objective||!product?'Gán sản phẩm và mục tiêu cho chiến dịch.':currency!=='VND'?'Chưa có KPI theo đơn vị tiền này.':evaluation.reason;
 return {campaign,name,product,objective:objective||'',currency,spend,reach,results:objective?results:null,status,reason,
  target:rule?.target??null,value:evaluation.value,min:rule?.minSpend??null,code,views,landing,
  watched:[25,50,75,95].map(n=>event(ad,'video_view','video_p'+n+'_watched_actions')),
  id:String(ad.ad_id||''),campaignId:String(ad.campaign_id||''),set:String(ad.adset_name||''),...metrics};
}
export type Line=ReturnType<typeof analyze>&{account:string;file?:string};
export function sum(rows:Line[],field:keyof Line){
 if(!rows.length||rows.some(r=>typeof r[field]!=='number'))return null;
 return rows.reduce((n,r)=>n+Number(r[field]),0);
}
export function advice(r:Line,previous?:Line){
 if(!r.objective||!r.product)return 'Gán KPI';
 if(!r.target)return 'Kiểm tra KPI';
 if(r.spend===null||r.spend<(r.min??0))return 'Theo dõi';
 if(r.results===0&&r.objective!=='TRAFFIC'&&r.spend>0)return 'Kiểm tra chi tiêu';
 if(previous&&(previous.objective!==r.objective||previous.product!==r.product||previous.currency!==r.currency))previous=undefined;
 if(previous&&r.frequency!==null&&previous.frequency!==null&&r.frequency>previous.frequency&&r.linkCtr!==null&&previous.linkCtr!==null&&r.linkCtr<previous.linkCtr&&r.value!==null&&previous.value!==null&&r.value>previous.value&&r.objective!=='TRAFFIC')return 'Thử nội dung mới';
 if(r.status==='chưa đạt')return previous?.status==='chưa đạt'?'Cân nhắc giảm ngân sách':'Xem xét tạm dừng';
 if(r.status==='đạt'&&previous?.status==='đạt'&&(r.results??0)>=5&&(previous.results??0)>=5)return 'Thử tăng ngân sách';
 if(r.status==='đạt')return 'Giữ ổn định';
 return r.status==='cần theo dõi'?'Theo dõi':'Kiểm tra dữ liệu';
}
export function validMap(x:Mapping){return !!x&&typeof x.product==='string'&&/^[\w.-]{1,50}$/.test(x.product)&&OBJECTIVES.includes(x.objective)}
