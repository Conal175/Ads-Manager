import type {Row} from './meta-report';
import {groupRows} from './report-tree';
import {stats,fmt} from './report-stats';

export type Rule={price:number;spend:number;min:number;margin:number;ctr:number;roas:number};
export const defaults:Rule={price:0,spend:0,min:3,margin:30,ctr:0,roas:0};
export function validRule(input:unknown):input is Rule{
 if(!input||typeof input!=='object')return false;
 const r=input as Rule;
 return Object.keys(input).length===6&&(Object.keys(defaults) as (keyof Rule)[]).every(k=>Number.isFinite(r[k])&&r[k]>=0&&r[k]<=1e12)&&r.min>=1&&Number.isInteger(r.min)&&r.margin<=1000&&r.ctr<=100;
}
export type State={status:string;effectiveStatus:string;name:string;canManage:boolean};
export type Group=ReturnType<typeof groupRows>[number];
export function ruleId(g:Group){return JSON.stringify([g.objective,g.currency])}
export function campaignKey(g:Group){const a=g.items[0];return a.account+':'+a.campaignId}
export function testGroup(g:Group,all:Group[],rule:Rule,state?:State){
 const m=stats(g.items,g);
 const peers=all.filter(p=>p.items.every(x=>x.objective===p.objective&&x.indicator===p.items[0].indicator)&&p.id!==g.id&&p.items[0].account===g.items[0].account&&ruleId(p)===ruleId(g)&&p.items[0].indicator===g.items[0].indicator&&p.value!==null&&p.value>0&&(p.results??0)>=rule.min)
 .map(p=>p.value!).sort((a,b)=>a-b);
 const mid=Math.floor(peers.length/2);
 const target=rule.price||(peers.length<2?0:(peers[mid]+peers[Math.floor((peers.length-1)/2)])/2);
 const explain=(label:string,why:string)=>({label,why,target,m});
 if(g.items.some(x=>x.objective!==g.objective||x.indicator!==g.items[0].indicator)||!g.currency||!g.objective||g.objective==='Nhiều loại'||g.results===null||g.spend===null)return explain('Kiểm tra','Thiếu kết quả hoặc có nhiều loại. Mở từng bài để kiểm tra sự kiện.');
 if(!g.spend||g.spend<rule.spend)return explain('Theo dõi','Chi tiêu chưa đủ để đánh giá.');
 if(!g.results)return explain('Kiểm tra','Đã chi nhưng chưa có kết quả. Kiểm tra sự kiện và đường dẫn.');
 if(g.results<rule.min)return explain('Theo dõi','Mới có '+fmt(g.results)+' / '+fmt(rule.min)+' kết quả tối thiểu.');
 if(rule.ctr&&m.ctr===null||rule.roas&&m.roas===null)return explain('Kiểm tra','Thiếu CTR hoặc giá trị mua hàng để đối chiếu.');
 const gaps:string[]=[];
 if(rule.ctr&&m.ctr!<rule.ctr)gaps.push('CTR thấp, thử phần mở đầu hoặc lời kêu gọi mới.');
 if(rule.roas&&m.roas!<rule.roas)gaps.push('ROAS thấp, kiểm tra giá trị đơn và tỷ lệ chốt.');
 if(!target||g.value===null)return gaps.length?explain('Cải thiện',gaps.join(' ')):explain('Theo dõi','Đặt giá mục tiêu hoặc cần thêm 2 mẫu cùng loại đủ dữ liệu.');
 const delta=(g.value/target-1)*100;
 const reason='Giá/KQ '+(delta>0?'cao hơn ':delta<0?'thấp hơn ':'bằng ')+(delta?fmt(Math.abs(delta))+'% ':'')+(rule.price?'giá đặt':'trung vị cùng tài khoản')+' ('+fmt(target)+' '+g.currency+').';
 const active=state?.status==='ACTIVE'&&state.effectiveStatus==='ACTIVE';
 const paused=state?.status==='PAUSED'&&state.effectiveStatus==='PAUSED';
 if(g.value>target*(1+rule.margin/100)&&active)return explain('Cân nhắc tắt',reason+' '+gaps.join(' '));
 if(delta>0||gaps.length)return explain('Cải thiện',reason+' '+(gaps.join(' ')||'So sánh nội dung và chi phí phân phối từng bài.'));
 return explain(paused?'Cân nhắc bật':active?'Giữ chạy':'Hiệu quả',reason);
}
export function campaignsFor(rows:Row[]){return groupRows(rows,0).filter(g=>g.items[0].campaignId)}
