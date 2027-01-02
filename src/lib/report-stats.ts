import type {Row} from './meta-report';
import {groupRows,resultTotals} from './report-tree';
export type Day={indicator?:string;account:string;id:string;date:string;spend:number|null;results:number|null;impressions:number|null;clicks:number|null};
export const adKey=(r:{account:string;id:string})=>r.account+':'+r.id;
export const videoAd=(r:Row)=>!!(r.videoId||r.file||r.views!=null||r.thruplay!=null||/_VID$/i.test(r.name));
export const ratio=(a:number|null,b:number|null,factor=1)=>a!=null&&b?a*factor/b:null;
export const fmt=(v:number|string|null)=>v==null?'—':v.toLocaleString('vi-VN',{maximumFractionDigits:2});
export function stats(items:Row[],parent?:ReturnType<typeof groupRows>[number]){
 const first=items[0];
 const same=items.every(x=>x.objective===first.objective&&x.indicator===first.indicator);
 const unit=items.every(x=>x.currency===first.currency)?first?.currency:'';
 const sum=(k:keyof Row)=>items.length&&items.every(x=>typeof x[k]==='number')?items.reduce((s,x)=>s+Number(x[k]),0):null;
 const spend=unit?sum('spend'):null,impressions=sum('impressions'),clicks=sum('linkClicks'),views=sum('views');
 const results=parent?parent.results:items.length===1?first.results:same&&unit?resultTotals(items)[0]?.results??null:null;
 const deep=items.every(x=>x.watched[2]!=null)?items.reduce((t,x)=>t+x.watched[2]!,0):null;
 const messages=sum('messages'),registrations=sum('registrations'),purchases=sum('purchases');
 return {objective:parent?.objective||(same?first?.objective:'Nhiều loại')||'—',spend,results,value:ratio(spend,results),impressions,clicks,
 ctr:ratio(clicks,impressions,100),cpm:ratio(spend,impressions,1000),cpc:ratio(spend,clicks),cr:ratio(results,clicks,100),
 views,hook:ratio(views,impressions,100),retention:ratio(deep,views,100),thruplay:sum('thruplay'),
 p25:sum('p25'),p50:sum('p50'),p75:deep,p95:sum('p95'),
 messages,registrations,purchases,messCost:ratio(spend,messages),regCost:ratio(spend,registrations),buyCost:ratio(spend,purchases),
 reach:items.length===1?first.reach:null,frequency:items.length===1?first.frequency:null,landing:sum('landing'),roas:ratio(sum('revenue'),spend)};
}
export const scores={value:'Giá / KQ',results:'Kết quả',messCost:'Giá hội thoại',buyCost:'Giá mua hàng',regCost:'Giá đăng ký',ctr:'CTR %',cpc:'CPC',cr:'CR %',retention:'Giữ chân 75% / 3s',roas:'ROAS'};
export type Metric=keyof typeof scores;
export function rank(rows:Row[],level:string,metric:Metric,min:number,old:Map<string,Row>,mode:string){
 const groups=level==='ad'?rows.map(r=>({name:r.name,items:[r],id:adKey(r)})):groupRows(rows,level==='campaign'?0:1);
 const ascending=mode!=='drop'&&['value','messCost','regCost','buyCost','cpc'].includes(metric);
 return groups.flatMap(g=>{
  const m=stats(g.items,'spend' in g?g as ReturnType<typeof groupRows>[number]:undefined);
  let v=m[metric];
  if(m.results===null||m.results<min||!m.spend)return [];
  if(mode==='drop'){
   const prev=g.items.map(x=>old.get(adKey(x)));
   if(prev.some((p,i)=>!p||p.objective!==g.items[i].objective||p.indicator!==g.items[i].indicator||p.currency!==g.items[i].currency))return [];
   const before=stats(prev as Row[]).value;
   if(!before||!m.value||m.value<=before)return [];
   v=(m.value/before-1)*100;
  }
  return v==null?[]:[{...g,v,m}];
 }).sort((a,b)=>(ascending?a.v-b.v:b.v-a.v)||(b.m.results??0)-(a.m.results??0));
}
