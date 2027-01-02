import type {Row} from './meta-report';
export type Status={status:string;effective:string;at:number;start?:string};
export type States=Record<string,Status>;
export type Target={campaignName:string;accountId:string;campaignId:string;setId:string;adId:string;level:number;id:string;name:string;key:string;expectedStatus:string};
export const levels=['Chiến dịch','Nhóm','Quảng cáo'];
export const keyOf=(account:string,level:number,id:string)=>account+':'+level+':'+id;
export function target(r:Row,level:number):Target{
 const id=[r.campaignId,r.setId,r.id][level];
 return {campaignName:r.campaign,accountId:r.account,campaignId:r.campaignId,setId:r.setId,adId:r.id,id,level,name:[r.campaign,r.set,r.name][level]||id,key:keyOf(r.account,level,id),expectedStatus:[r.configured,r.setStatus,r.adStatus][level]||''};
}
export function applyStates(r:Row,states:States):Row{
 const get=(level:number,id:string)=>states[keyOf(r.account,level,id)];
 const c=get(0,r.campaignId),s=get(1,r.setId),a=get(2,r.id);
 const configured=c?.status||r.configured,setStatus=s?.status||r.setStatus||(['ACTIVE','PAUSED'].includes(r.setDelivery)?r.setDelivery:''),adStatus=a?.status||r.adStatus;
 const delivery=c?.effective||r.delivery;
 const parent= configured==='PAUSED'?'CAMPAIGN_PAUSED':'';
 const setDelivery=setStatus==='PAUSED'?'PAUSED':parent||s?.effective||r.setDelivery;
 const adDelivery=adStatus==='PAUSED'?'PAUSED':parent||(setStatus==='PAUSED'?'ADSET_PAUSED':a?.effective||r.adDelivery);
 return {...r,configured,setStatus,adStatus,delivery,setDelivery,adDelivery};
}
export function deliveryLabel(r:Row,level:number){
 const state=[r.delivery,r.setDelivery,r.adDelivery][level];
 if(state==='ACTIVE'&&Date.parse(r.campStart)>Date.now())return 'Chưa đến lịch';
 return ({ACTIVE:'Đang bật',PAUSED:'Tạm dừng',CAMPAIGN_PAUSED:'Dừng theo chiến dịch',ADSET_PAUSED:'Dừng theo nhóm',PENDING_REVIEW:'Đang xét duyệt',DISAPPROVED:'Bị từ chối',WITH_ISSUES:'Có vấn đề',ARCHIVED:'Đã lưu trữ',DELETED:'Đã xóa',IN_PROCESS:'Đang xử lý'} as Record<string,string>)[state]||state||'Chưa xác minh';
}
