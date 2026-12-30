import {purchaseValue,secondaryMetrics,type EvaluationRule} from './meta-evaluation';
import {identify,labels,metaGoal,type Goal} from './report-identity';
export type Raw=Record<string,unknown>;
export type Rules=Record<string,Partial<Record<Goal,EvaluationRule>>>;
export type Mapping={product:string;objective:Goal};
const count=(v:unknown)=>typeof v==='string'&&/^\d+(\.\d+)?$/.test(v)?Number(v):null;
function event(ad:Raw,type:string,key='actions'){
 const events=ad[key];
 if(!Array.isArray(events))return null;
 const matches=events.filter(x=>x?.action_type===type);
 return matches.length===1?count(matches[0].value):null;
}
export function score(spend:number|null,results:number|null,rule:EvaluationRule|undefined,reach=false){
 const missing={grade:'Thiếu dữ liệu',status:'chưa đủ dữ liệu',value:null};
 if(!rule||!(rule.target>0))return {...missing,reason:'Chưa đặt ngưỡng KPI.'};
 if(spend===null||results===null)return {...missing,reason:'Thiếu chi tiêu hoặc sự kiện. Không quy thành 0.'};
 const value=reach?results:results?spend/results:null;
 if(value===null){
  const ratio=spend/rule.target;
  return {...missing,grade:ratio<1?'Đang thử nghiệm':ratio<2?'Theo dõi':ratio<3?'Kém':'Rất kém',
   status:ratio<1?'chưa đủ dữ liệu':ratio<2?'cần theo dõi':'chưa đạt',
   reason:'0 kết quả · đã chi '+ratio.toFixed(2)+' lần KPI. Kiểm tra theo dõi chuyển đổi trước khi dừng.'};
 }
 if(spend<(rule.minSpend??0)||results<(rule.minResults??0))return {...missing,value,grade:'Đang thử nghiệm',reason:'Chưa đủ chi tiêu hoặc kết quả tối thiểu.'};
 const warn=rule.warningMarginPct??20;
 const grade=reach?(value>=rule.target?'Tốt':value>=rule.target*(1-warn/100)?'Theo dõi':'Kém'):
 value<=rule.target*.8?'Rất tốt':value<=rule.target?'Tốt':value<=rule.target*(1+warn/100)?'Theo dõi':value<=rule.target*1.5?'Kém':'Rất kém';
 return {value,grade,status:['Tốt','Rất tốt'].includes(grade)?'đạt':grade==='Theo dõi'?'cần theo dõi':'chưa đạt',reason:reach?'So sánh số người tiếp cận.':'Chi phí bằng '+(value*100/rule.target).toFixed(1)+'% KPI.'};
}
export function readMetrics(ad:Raw,rules:Rules,mapping?:Mapping){
 const campaign=String(ad.campaign_name??''),name=String(ad.ad_name??''),parsed=identify(campaign);
 const words=campaign.toUpperCase().split(/[^A-Z0-9.-]+/);
 const products=Object.keys(rules).filter(p=>words.includes(p));
 const product=mapping?.product||parsed.product||(products.length===1?products[0]:'');
 const meta=metaGoal(ad);
 const objective=mapping?.objective||meta||(ad.custom_event_type?undefined:parsed.objective);
 const source=mapping?'Gán tay':meta?'Meta':objective?'Tên chiến dịch':'Chưa xác định';
 const currency=String(ad.account_currency||'');

 const spend=count(ad.spend),reach=count(ad.reach),metrics=secondaryMetrics([ad]);
 const views=event(ad,'video_view'),landing=event(ad,'landing_page_view'),purchases=purchaseValue(ad.actions);
 const messages=event(ad,'onsite_conversion.messaging_conversation_started_7d'),registrations=event(ad,'complete_registration')??event(ad,'omni_complete_registration')??event(ad,'offsite_conversion.fb_pixel_complete_registration');
 const counts={MESS:messages,PURCHASES:purchases,CONVERSION:registrations,TRAFFIC:reach,LPV:landing,LEAD:event(ad,'lead'),ENGAGE:event(ad,'post_engagement'),VIDEO:views,CPM:metrics.impressions===null?null:metrics.impressions/1000};
 const results=objective?counts[objective]:null;
 const codes=name.toUpperCase().split('_').filter(x=>/^M\d+$/.test(x));
 const code=typeof ad.mediaCode==='string'?ad.mediaCode:codes.length===1?codes[0]:undefined;
 return {campaign,name,product,objective:objective||'',currency,spend,reach,results,source,purchases,registrations,messages,
  engagement:counts.ENGAGE,leads:counts.LEAD,thruplay:event(ad,'video_view','video_thruplay_watched_actions'),code,views,landing,videoId:String(ad.videoId||''),creativeId:String(ad.creativeId||''),postId:String(ad.postId||''),
  watched:[25,50,75,95].map(n=>event(ad,'video_view','video_p'+n+'_watched_actions')),
  id:String(ad.ad_id||''),campaignId:String(ad.campaign_id||''),set:String(ad.adset_name||''),...metrics};
}
export function analyze(ad:Raw,rules:Rules,mapping?:Mapping){
 const row=readMetrics(ad,rules,mapping);
 const {product,objective,currency,spend,results}=row;
 const rule=objective&&currency==='VND'?rules[product]?.[objective as Goal]:undefined;
 const evaluation=score(spend,results,rule,objective==='TRAFFIC');
 const status=!objective||!product?'cần kiểm tra':evaluation.status;
 const reason=!objective||!product?'Gán sản phẩm và mục tiêu cho chiến dịch.':currency!=='VND'?'Chưa có KPI theo đơn vị tiền này.':evaluation.reason;
 return {...row,status,reason,grade:evaluation.grade,target:rule?.target??null,value:evaluation.value,min:rule?.minSpend??null};
}
export type Line=ReturnType<typeof analyze>&{account:string;file?:string};
export function sum(rows:Line[],field:keyof Line){
 if(!rows.length||rows.some(r=>typeof r[field]!=='number'))return null;
 return rows.reduce((n,r)=>n+Number(r[field]),0);
}
export function advice(r:Line,previous?:Line){
 if(!r.objective||!r.product)return 'Gán KPI';
 if(!r.target)return 'Kiểm tra KPI';
 if(r.grade==='Thiếu dữ liệu')return 'Kiểm tra dữ liệu';
 if(r.grade==='Đang thử nghiệm')return 'Theo dõi';
 if(r.results===0&&r.objective!=='TRAFFIC')return r.grade==='Rất kém'?'Kiểm tra sự kiện trước khi dừng':r.grade==='Kém'?'Kiểm tra chi tiêu':'Theo dõi';
 if(previous&&(previous.objective!==r.objective||previous.product!==r.product||previous.currency!==r.currency))previous=undefined;
 if(r.grade==='Rất kém')return 'Xem xét tạm dừng';
 if(previous&&r.frequency!==null&&previous.frequency!==null&&r.frequency>previous.frequency&&r.linkCtr!==null&&previous.linkCtr!==null&&r.linkCtr<previous.linkCtr&&r.value!==null&&previous.value!==null&&r.value>previous.value&&r.objective!=='TRAFFIC')return 'Thử nội dung mới';
 if(r.status==='chưa đạt')return 'Cân nhắc giảm ngân sách';
 if(r.grade==='Rất tốt'&&previous?.status==='đạt'&&(r.results??0)>=5&&(previous.results??0)>=5)return 'Thử tăng ngân sách';
 if(r.status==='đạt')return 'Giữ ổn định';
 return 'Theo dõi';
}
export function validMap(x:Mapping){return !!x&&typeof x.product==='string'&&/^[\w.-]{1,50}$/.test(x.product)&&Object.hasOwn(labels,x.objective)}

// Compare matched ads only. Do not compare two different creative mixes.
export function videoAdvice(current:Line[],prior:Map<string,Line>){
 const previous=current.map(r=>prior.get(r.account+':'+r.id));
 if(!current.length||previous.some((p,i)=>!p||p.product!==current[i].product||p.objective!==current[i].objective||p.currency!==current[i].currency||p.code!==current[i].code||p.videoId!==current[i].videoId))return 'Chưa đủ dữ liệu cùng quảng cáo ở kỳ trước.';
 function rates(rows:Line[]){
  const views=sum(rows,'views'),shown=sum(rows,'impressions'),clicks=sum(rows,'linkClicks'),results=sum(rows,'results'),spend=sum(rows,'spend');
  const deep=rows.every(r=>r.watched[2]!==null)?rows.reduce((v,r)=>v+r.watched[2]!,0):null;
  const ratio=(a:number|null,b:number|null)=>a!==null&&b?a/b:null;
  return {hook:ratio(views,shown),retention:ratio(deep,views),ctr:ratio(clicks,shown),cpa:ratio(spend,results)};
 }
 const now=rates(current),last=rates(previous as Line[]);
 if(now.hook!==null&&last.hook!==null&&now.hook<last.hook)return 'Tỷ lệ xem 3 giây giảm. Thử thay cảnh mở đầu.';
 if(now.retention!==null&&last.retention!==null&&now.retention<last.retention)return 'Tỷ lệ xem đến 75% giảm. Thử rút ngắn phần thân.';
 if(now.ctr!==null&&last.ctr!==null&&now.ctr<last.ctr)return 'CTR giảm. Kiểm tra lời kêu gọi hành động.';
 if(now.cpa!==null&&last.cpa!==null&&now.cpa>last.cpa)return 'Chi phí tăng. Kiểm tra trang đích, ưu đãi và sự kiện.';
 return 'Xem mức KPI từng quảng cáo trước khi thay ngân sách.';
}
