import {readMetrics,type Raw} from './ops-analysis';
export const campaigns:Record<string,string>={OUTCOME_SALES:'Doanh số',OUTCOME_LEADS:'Khách tiềm năng',OUTCOME_ENGAGEMENT:'Tương tác',OUTCOME_AWARENESS:'Nhận biết',OUTCOME_TRAFFIC:'Lưu lượng',OUTCOME_APP_PROMOTION:'Ứng dụng',CONVERSIONS:'Chuyển đổi',MESSAGES:'Tin nhắn',LINK_CLICKS:'Lượt nhấp',REACH:'Tiếp cận'};
export function reportLine(ad:Raw,product?:string){
 const r=readMetrics(ad,{},undefined);
 const opt=String(ad.optimization_goal||''),event=String(ad.custom_event_type||''),campaignGoal=String(ad.objective||'');
 const metrics:Record<string,[string,number|null]>={
 CONVERSATIONS:['Hội thoại',r.messages],LINK_CLICKS:['Nhấp liên kết',r.linkClicks],LANDING_PAGE_VIEWS:['Xem trang đích',r.landing],
 POST_ENGAGEMENT:['Tương tác bài viết',r.engagement],LEAD_GENERATION:['Khách tiềm năng',r.leads],REACH:['Tiếp cận',r.reach],IMPRESSIONS:['Hiển thị',r.impressions],THRUPLAY:['ThruPlay',r.thruplay],VIDEO_VIEWS:['Xem 3 giây',r.views]};
 const events:typeof metrics={PURCHASE:['Mua hàng',r.purchases],LEAD:metrics.LEAD_GENERATION,COMPLETE_REGISTRATION:['Đăng ký',r.registrations]};
 const selected=Object.hasOwn(metrics,opt)?metrics[opt]:['','OFFSITE_CONVERSIONS','VALUE','QUALITY_LEAD','CONVERSIONS'].includes(opt)&&Object.hasOwn(events,event)?events[event]:undefined;
 const [objective,results]=selected??['',null];
 const value=r.spend!=null&&results?r.spend/results: null;
 return {...r,source:selected?'Meta':'Chưa xác định',product:product||r.product,objective,results,value,opt,event,campaignGoal,accountName:String(ad.account_name||''),account:String(ad.account_id||''),file:undefined as string|undefined};
}
export type Row=ReturnType<typeof reportLine>;
export function suggestion(r:Row,p?:Row){
 if(!r.objective)return 'Đồng bộ lại và kiểm tra sự kiện tối ưu của nhóm quảng cáo.';
 if(r.results===null)return 'Kiểm tra sự kiện trong Meta. Kỳ này thiếu số liệu kết quả.';
 if(!r.results&&r.spend)return 'Đã chi nhưng có 0 kết quả. Kiểm tra đường dẫn và sự kiện.';
 if(!p||!r.currency||r.currency!==p.currency||r.objective!==p.objective||r.campaignGoal!==p.campaignGoal||p.value===null||r.value===null)return '';
 if(r.value>p.value){
 if(r.linkCtr!==null&&p.linkCtr!==null&&r.linkCtr<p.linkCtr)return 'Giá mỗi kết quả tăng và CTR giảm. Thử nội dung mở đầu khác.';
 return 'Giá mỗi kết quả tăng. Kiểm tra chi phí phân phối và tỷ lệ chuyển đổi.';
 }
 return '';
}
