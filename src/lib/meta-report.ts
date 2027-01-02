import {purchaseValue} from './meta-evaluation';
import {readMetrics,type Raw} from './ops-analysis';
export const campaigns:Record<string,string>={OUTCOME_SALES:'Doanh số',OUTCOME_LEADS:'Khách tiềm năng',OUTCOME_ENGAGEMENT:'Tương tác',OUTCOME_AWARENESS:'Nhận biết',OUTCOME_TRAFFIC:'Lưu lượng',OUTCOME_APP_PROMOTION:'Ứng dụng',CONVERSIONS:'Chuyển đổi',MESSAGES:'Tin nhắn',LINK_CLICKS:'Lượt nhấp',REACH:'Tiếp cận'};
function nativeResult(ad:Raw){
 if(!Array.isArray(ad.results)||!ad.results.length)return;
 if(ad.results.length!==1)return {objective:'Nhiều loại',results:null,indicator:'mixed'};
 const {indicator,values}=ad.results[0]??{};
 if(!indicator||!Array.isArray(values))return;
 const code=String(indicator).replace(/^actions?:/,'');
 const labels:Record<string,string>={mobile_app_install:'Cài đặt ứng dụng',omni_app_install:'Cài đặt ứng dụng',app_install:'Cài đặt ứng dụng','onsite_conversion.lead_grouped':'Khách tiềm năng',estimated_ad_recallers:'Ghi nhớ ước tính','onsite_conversion.messaging_conversation_started_7d':'Hội thoại','onsite_conversion.messaging_first_reply':'Phản hồi đầu tiên',link_click:'Nhấp liên kết',landing_page_view:'Xem trang đích',lead:'Khách tiềm năng',post_engagement:'Tương tác bài viết',reach:'Tiếp cận',impressions:'Hiển thị',video_view:'Xem 3 giây',video_thruplay_watched_actions:'ThruPlay'};
 const objective=labels[code]||(/initiate[d]?_checkout$/.test(code)?'Bắt đầu thanh toán':/view_content$/.test(code)?'Xem nội dung':'')||(/add_to_cart$/.test(code)?'Thêm vào giỏ':/\.lead$/.test(code)?'Khách tiềm năng':/(^|[._])purchase$/.test(code)?'Mua hàng':/complete_registration$/.test(code)?'Đăng ký':code);
 const chosen=values.length===1?values:values.filter(x=>x.attribution_windows?.includes('default'));
 const v=chosen.length===1?chosen[0]?.value:null;
 return {objective,indicator:String(indicator),results:v!=null&&/^\d+(\.\d+)?$/.test(String(v))?Number(v):null};
}
export function reportLine(ad:Raw,product?:string){
 const r=readMetrics(ad,{},undefined);
 const opt=String(ad.optimization_goal||''),event=String(ad.custom_event_type||''),campaignGoal=String(ad.objective||'');
 const action=(...keys:string[])=>{
  if(!Array.isArray(ad.actions))return null;
  for(const key of keys){
   const v=ad.actions.find(x=>x?.action_type===key)?.value;
   if(v!=null&&v!==''&&Number.isFinite(+v))return +v;
  }
  return null;
 };
 const metrics:Record<string,[string,number|null]>={
 APP_INSTALLS:['Cài đặt ứng dụng',action('omni_app_install','mobile_app_install','app_install')],
 REPLIES:['Hội thoại',r.messages],CONVERSATIONS:['Hội thoại',r.messages],LINK_CLICKS:['Nhấp liên kết',r.linkClicks],LANDING_PAGE_VIEWS:['Xem trang đích',r.landing],
 POST_ENGAGEMENT:['Tương tác bài viết',r.engagement],LEAD_GENERATION:['Khách tiềm năng',r.leads],REACH:['Tiếp cận',r.reach],IMPRESSIONS:['Hiển thị',r.impressions],THRUPLAY:['ThruPlay',r.thruplay],VIDEO_VIEWS:['Xem 3 giây',r.views]};
 const cart=Array.isArray(ad.actions)?['offsite_conversion.fb_pixel_add_to_cart','add_to_cart','omni_add_to_cart'].map(k=>(ad.actions as any[]).find(a=>a.action_type===k)?.value).find(v=>v!=null):null;
 const events:typeof metrics={INITIATED_CHECKOUT:['Bắt đầu thanh toán',action('offsite_conversion.fb_pixel_initiate_checkout','initiate_checkout','omni_initiated_checkout')],CONTENT_VIEW:['Xem nội dung',action('offsite_conversion.fb_pixel_view_content','view_content','omni_view_content')],ADD_TO_CART:['Thêm vào giỏ',cart!=null&&Number.isFinite(+cart)?+cart:null],PURCHASE:['Mua hàng',r.purchases],LEAD:metrics.LEAD_GENERATION,COMPLETE_REGISTRATION:['Đăng ký',r.registrations]};
 const selected=Object.hasOwn(metrics,opt)?metrics[opt]:['','OFFSITE_CONVERSIONS','VALUE','QUALITY_LEAD','CONVERSIONS'].includes(opt)&&Object.hasOwn(events,event)?events[event]:undefined;
 const native=nativeResult(ad);
 const incompatible=ad.destination_type==='WEBSITE'&&opt==='CONVERSATIONS';
 const [objective,results]=native?[native.objective,native.results]:selected??['',null];

 const value=r.spend!=null&&results?r.spend/results: null;
 return {...r,thumbnail:String(ad.thumbnail||''),mediaType:String(ad.mediaType||''),adStatus:String(ad.adStatus||''),adDelivery:String(ad.adDelivery||''),setStatus:String(ad.setStatus||''),setDelivery:String(ad.setDelivery||''),conflict:incompatible||!!(native&&selected&&selected[0]!==native.objective),delivery:String(ad.delivery||''),configured:String(ad.configured||''),campStart:String(ad.campStart||''),destination:String(ad.destination||''),p25:r.watched[0],p50:r.watched[1],p95:r.watched[3],revenue:purchaseValue(ad.action_values),setId:String(ad.adset_id||''),indicator:native?.indicator||'',source:native?'Meta Results':selected?'Theo sự kiện':'Chưa xác định',product:product||r.product,objective,results,value,opt,event,campaignGoal,accountName:String(ad.account_name||''),account:String(ad.account_id||''),file:undefined as string|undefined};
}
export type ParentResult={frequency?:number|null;size:number;spend:number;objective:string;results:number};
export type Row=ReturnType<typeof reportLine>&{partialResults?:boolean;needsPeriod?:boolean;campaignTotal?:ParentResult;setTotal?:ParentResult};
export function suggestion(r:Row,p?:Row){
 if(!r.objective)return 'Đồng bộ lại và kiểm tra sự kiện tối ưu của nhóm quảng cáo.';
 if(r.results===null)return 'Kiểm tra sự kiện trong Meta. Kỳ này thiếu số liệu kết quả.';
 if(!r.results&&r.spend)return 'Đã chi nhưng có 0 kết quả. Kiểm tra đường dẫn và sự kiện.';
 if(!p||p.indicator!==r.indicator||!r.currency||r.currency!==p.currency||r.objective!==p.objective||r.campaignGoal!==p.campaignGoal||p.value===null||r.value===null)return '';
 if(r.value>p.value){
 if(r.linkCtr!==null&&p.linkCtr!==null&&r.linkCtr<p.linkCtr)return 'Giá mỗi kết quả tăng và CTR giảm. Thử nội dung mở đầu khác.';
 return 'Giá mỗi kết quả tăng. Kiểm tra chi phí phân phối và tỷ lệ chuyển đổi.';
 }
 return '';
}

// Normalize rows already stored before native lead indicators were localized.
export function normalizeResult(r:Row):Row{
 if(r.objective==='onsite_conversion.lead_grouped'&&r.opt==='LEAD_GENERATION'&&r.indicator.replace(/^actions?:/,'')==='onsite_conversion.lead_grouped')
  return {...r,objective:'Khách tiềm năng',conflict:false,leads:r.results};
 if(r.objective==='estimated_ad_recallers')return {...r,objective:'Ghi nhớ ước tính'};
 return r;
}
