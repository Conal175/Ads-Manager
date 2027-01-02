import type {Row} from './meta-report';
import {groupRows} from './report-tree';
import {stats,fmt} from './report-stats';

export type Rule={name?:string;enabled?:boolean;cpc?:number;cpm?:number;reachCost?:number;frequency?:number;zero?:number;days?:number;price:number;spend:number;min:number;margin:number;ctr:number;roas:number};
export const defaults:Rule={price:0,spend:0,min:3,margin:30,ctr:0,roas:0};
export function validRule(input:unknown):input is Rule{
 if(!input||typeof input!=='object')return false;
 const r=input as Rule;
 return Object.keys(input).every(k=>Object.hasOwn(defaults,k)||['cpc','cpm','reachCost','frequency','zero','days'].includes(k)&&Number.isFinite((r as any)[k])&&(r as any)[k]>=0&&(r as any)[k]<=1e12||k==='enabled'&&typeof r.enabled==='boolean'||k==='name'&&typeof r.name==='string'&&r.name.length<=80)&&(Object.keys(defaults) as (keyof Rule)[]).every(k=>typeof r[k]==="number"&&Number.isFinite(r[k])&&Number(r[k])>=0&&Number(r[k])<=1e12)&&r.min>=1&&Number.isInteger(r.min)&&r.margin<=1000&&r.ctr<=100;
}
export type State={status:string;effectiveStatus:string;name:string;canManage:boolean};
export type Group=ReturnType<typeof groupRows>[number];
export function ruleId(g:Group){return JSON.stringify([g.objective,g.currency])}
export function campaignKey(g:Group){const a=g.items[0];return a.account+':'+a.campaignId}
export function resolveRule(g:Group,rules:Record<string,Rule>){
 const a=g.items[0],sku=g.items.every(x=>x.product===a.product)?a.product:'';
 for(const [account,product] of [[a.account,sku],[a.account,''],['',sku],['','']]){
  const k=account||product?JSON.stringify([g.objective,g.currency,account,product]):ruleId(g);
  if(rules[k]?.enabled!==false&&rules[k])return rules[k];
 }
 return defaults;
}
export const grades=['Hiệu quả','Bình thường','Kém hiệu quả','Đang theo dõi','Chưa đặt quy tắc','Chưa có kết quả','Cần xác minh'];
export function testGroup(g:Group,all:Group[],rule:Rule,state?:State,until=""){
 const m=stats(g.items,g);
 const peers=rule.price?[]:all.filter(p=>!p.partial&&p.items.every(x=>!x.conflict&&x.objective===p.objective&&x.indicator===p.items[0].indicator)&&p.id!==g.id&&p.items[0].account===g.items[0].account&&ruleId(p)===ruleId(g)&&p.items[0].indicator===g.items[0].indicator&&p.value!==null&&p.value>0&&(p.results??0)>=rule.min)
 .map(p=>p.value!).sort((a,b)=>a-b);
 const mid=Math.floor(peers.length/2);
 const target=rule.price||(rule.reachCost?0:peers.length<2?0:(peers[mid]+peers[Math.floor((peers.length-1)/2)])/2);
 const parent=[g.items[0].campaignTotal,g.items[0].setTotal].find(x=>x?.size===g.items.length&&x.spend===g.spend);
 const frequency=g.items.length===1?g.items[0].frequency:parent?.frequency;
 const checks=([['Giá/KQ',g.value,target],['CTR (%)',m.ctr,rule.ctr],['CPC',m.cpc,rule.cpc],['CPM',m.cpm,rule.cpm],['Giá/1.000 người',g.objective==='Tiếp cận'&&g.value!=null?g.value*1000:null,rule.reachCost],['Tần suất',frequency,rule.frequency],['ROAS',m.roas,rule.roas]] as const).filter(x=>x[2]).map(([title,value,limit])=>{
 const lower=title==='CTR (%)'||title==='ROAS';
 return {title,value,limit:limit!,lower,bad:value==null?null:lower?value<limit!:value>limit!,severe:value!=null&&(lower?value<limit!*(1-rule.margin/100):value>limit!*(1+rule.margin/100))};
 });
 const explain=(label:string,why:string,grade=label==='Kiểm tra'?6:3)=>{
  const action=g.partial&&['Cân nhắc bật','Cân nhắc tắt'].includes(label);
  return {label:action?'Kiểm tra':label,why:(g.partial?'Số liệu tạm tính. Kiểm tra các bài thiếu kết quả. ':'')+why,target,m,checks,grade:grades[action?6:grade]};
 };
 if(g.items.some(x=>x.conflict))return explain('Kiểm tra','Kết quả Meta khác sự kiện tối ưu. Kiểm tra cấu hình nhóm.');
 if(g.items.some(x=>x.objective!==g.objective||x.indicator!==g.items[0].indicator)||!g.objective||g.objective==='Nhiều loại')return explain('Kiểm tra','Thiếu mục tiêu hoặc có nhiều loại kết quả. Mở từng bài để kiểm tra.');
 if(!g.currency||g.spend===null)return explain('Kiểm tra','Thiếu tiền tệ hoặc số tiền đã chi.');
 const reported=[g.items[0].campaignTotal,g.items[0].setTotal].find(t=>t&&t.size===g.items.length&&t.objective===g.objective);
 if(g.partial&&reported&&Math.abs(reported.spend-g.spend)>=0.01)return explain('Kiểm tra','Meta báo '+fmt(reported.spend)+' '+g.currency+', tổng các bài là '+fmt(g.spend)+' '+g.currency+'. Chênh '+fmt(Math.abs(reported.spend-g.spend))+' '+g.currency+'.');
 if(g.items.some(x=>x.needsPeriod))return explain('Kiểm tra','Chỉ số này cần số liệu Meta đúng kỳ để tránh đếm trùng người.');
 if(g.results===null){
  if(g.items.some(x=>x.results!=null))return explain('Kiểm tra','Không thể cộng trực tiếp kết quả của các bài. Kiểm tra số liệu Meta đúng kỳ.');
  return explain('Kiểm tra',g.spend?'Chưa có số liệu kết quả từ Meta. Chưa thể xác nhận là 0.':'Chưa phát sinh chi tiêu và chưa ghi nhận kết quả.',5);
 }
 if(rule.days){
 const start=Date.parse((g.items[0].campStart||"").slice(0,10)),end=Date.parse(until);
 if(!Number.isFinite(start+end)||end-start<(rule.days-1)*86400000)return explain('Theo dõi','Chưa xác minh đủ thời gian từ ngày bắt đầu chiến dịch.');
 }
 const active=state?.status==='ACTIVE'&&state.effectiveStatus==='ACTIVE';

 if(!g.spend||g.spend<rule.spend)return explain('Theo dõi','Đã chi '+fmt(g.spend)+' '+g.currency+'. '+(rule.spend?'Tối thiểu '+fmt(rule.spend)+' '+g.currency+'.':'Chưa phát sinh chi tiêu.'));
 if(!g.partial&&g.results===0&&rule.zero&&g.spend>=rule.zero)return explain(active?'Cân nhắc tắt':'Cải thiện','Chi tiêu đã đến giới hạn không có kết quả.',2);
 if(!g.results)return explain('Kiểm tra','Meta ghi nhận 0 kết quả. Đã chi '+fmt(g.spend)+' '+g.currency+'.',5);
 if(g.results<rule.min)return explain('Theo dõi','Mới có '+fmt(g.results)+' / '+fmt(rule.min)+' kết quả tối thiểu.');
 if(!checks.length)return explain('Theo dõi','Chưa có ngưỡng cho '+g.objective+'. Có '+peers.length+'/2 mẫu đối chiếu đủ điều kiện trong cùng tài khoản. Thêm ngưỡng trong Quản lý quy tắc.',4);
 if(checks.some(x=>x.bad===null))return explain('Kiểm tra','Thiếu chỉ số '+checks.filter(x=>x.bad===null).map(x=>x.title).join(', ')+' để đối chiếu quy tắc.');
 const bad=checks.filter(x=>x.bad),severe=bad.some(x=>x.severe);
 const reason=(target?'Giá/KQ so với '+(rule.price?'mục tiêu':'trung vị')+' '+fmt(target)+' '+g.currency+'. ':'')+bad.map(x=>x.title+(x.lower?' thấp':' cao')).join(', ');
 if(severe)return explain(active?'Cân nhắc tắt':'Cải thiện',reason+' · Kiểm tra chi phí phân phối và chuyển đổi.',2);
 if(bad.length)return explain('Cải thiện',reason+' · Thử nội dung mới và kiểm tra trang đích.',1);
 return explain(state?.status==='PAUSED'&&state.effectiveStatus==='PAUSED'?'Cân nhắc bật':active?'Giữ chạy':'Hiệu quả',reason+' Đạt các ngưỡng đã kiểm tra.',0);
}
export function campaignsFor(rows:Row[]){return groupRows(rows,0).filter(g=>g.items[0].campaignId)}
