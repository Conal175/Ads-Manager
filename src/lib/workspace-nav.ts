import {canViewPage,type AppRole} from './auth/policy';

export const destinations = [
 {href:'/',label:'Tổng quan',group:'Theo dõi'},
 {href:'/actions',label:'Đề xuất',group:'Theo dõi'},
 {href:'/ad-accounts/evaluation',label:'Báo cáo',group:'Theo dõi'},
 {href:'/launcher',label:'Tạo quảng cáo',group:'Quảng cáo'},
 {href:'/ad-accounts',label:'Quản lý quảng cáo',group:'Quảng cáo'},
 {href:'/ad-accounts/rules',label:'Quy tắc mục tiêu',group:'Quảng cáo'},
 {href:'/creatives',label:'Thư viện nội dung',group:'Tài nguyên'},
 {href:'/pages',label:'Fanpage',group:'Tài nguyên'},
 {href:'/comments',label:'Bình luận & Seeding',group:'Tài nguyên'},
 {href:'/products',label:'Sản phẩm & KPI',group:'Tài nguyên'},
 {href:'/assets',label:'Cài đặt & kết nối',group:'Hệ thống'},
] as const;
export function workspaceFor(path:string){
 const aliases:Record<string,string>={'/reports':'/ad-accounts/evaluation','/reports/import':'/ad-accounts/evaluation','/ad-accounts/overview':'/ad-accounts/evaluation','/creatives/sheet-preview':'/creatives','/system':'/assets','/users':'/assets'};
 const normalized=path.replace(/\/+$/,'')||'/';
 return destinations.find(item=>item.href===(aliases[normalized]??normalized));
}
export function visibleGroups(role:AppRole|null){
 const items=destinations.filter(item=>canViewPage(role,item.href));
 return [...new Set(items.map(item=>item.group))].map(group=>({group,items:items.filter(item=>item.group===group)}));
}
