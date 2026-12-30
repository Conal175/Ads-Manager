import type {Day} from './report-stats';
export const historyDays=61;
export function historyWindow(now=Date.now()){
 const local=now+7*3600000;
 return {since:new Date(local-(historyDays-1)*86400000).toISOString().slice(0,10),until:new Date(local).toISOString().slice(0,10)};
}
export function datesIn(since:string,until:string){
 const dates:string[]=[];
 for(let t=Date.parse(since);t<=Date.parse(until);t+=86400000)dates.push(new Date(t).toISOString().slice(0,10));
 return dates;
}
export type SavedDay={started:string;currency:string;rows:Day[]};
export function splitHistory(part:{since:string;until:string;started:string;daily:Day[]|null;lines:{currency:string}[]},now=Date.now()){
 const range=historyWindow(now),out:Record<string,SavedDay>={};
 if(!part.started||!Array.isArray(part.daily))return out;
 for(const date of datesIn(part.since>range.since?part.since:range.since,part.until<range.until?part.until:range.until)){
  out[date]={started:part.started,currency:part.lines[0]?.currency||'',rows:[]};
 }
 for(const row of part.daily)out[row.date]?.rows.push(row);
 return out;
}
export function summarizeDays(days:SavedDay[]){
 const rows=days.flatMap(day=>day.rows);
 const total=(key:'spend'|'impressions'|'clicks')=>rows.every(row=>typeof row[key]==='number')?rows.reduce((n,row)=>n+row[key]!,0):null;
 const spend=total('spend'),clicks=total('clicks'),impressions=total('impressions');
 return {spend,clicks,impressions,ctr:impressions&&clicks!=null?100*clicks/impressions:null,cpc:clicks&&spend!=null?spend/clicks:null};
}

import {normalizeResult,type Row} from './meta-report';
export function localLines(account:string,lines:Row[],days:SavedDay[]):Row[]{
 const indexed=new Map(lines.map(r=>[r.id,r]));
 const groups=new Map<string,Day[]>();
 for(const day of days)for(const d of day.rows){
  const base=indexed.get(d.id);
  if(!base||base.account!==account||d.account!==account||(day.currency&&day.currency!==base.currency))
   throw Error('Thiếu thông tin quảng cáo hoặc khác tiền tệ. Hãy tải báo cáo đúng kỳ.');
  const items=groups.get(d.id)||[];
  items.push(d);groups.set(d.id,items);
 }
 return Array.from(groups,([id,rows])=>{
  const r=normalizeResult(indexed.get(id)!);
  const {spend,impressions,clicks,ctr,cpc}=summarizeDays([{started:'',currency:r.currency,rows}]);
  const unique=['Tiếp cận','estimated_ad_recallers','Ghi nhớ ước tính'].includes(r.objective);
  const needsPeriod=unique&&days.length>1;
  const observed=rows.filter(d=>d.results!=null&&(!d.indicator||d.indicator===r.indicator));
  const results=needsPeriod||!observed.length?null:observed.reduce((n,d)=>n+d.results!,0);
  const partialResults=results!==null&&observed.length!==rows.length;
  return {...r,partialResults,needsPeriod,spend,impressions,linkClicks:clicks,linkCtr:ctr,linkCpc:cpc,results,
   value:results&&spend!=null?spend/results:null,cpm:spend!=null&&impressions?spend*1000/impressions:null,
   campaignTotal:undefined,setTotal:undefined,reach:r.objective==='Tiếp cận'?results:null,frequency:null,
   messages:r.objective==='Hội thoại'?results:null,registrations:r.objective==='Đăng ký'?results:null,
   purchases:r.objective==='Mua hàng'?results:null,leads:r.objective==='Khách tiềm năng'?results:null,
   landing:r.objective==='Xem trang đích'?results:null,engagement:null,revenue:null,views:null,
   thruplay:null,p25:null,p50:null,p95:null,watched:[null,null,null,null],source:'Tổng hợp theo ngày trên máy'};
 });
}

export function historyWarning(from:string,to:string,compare:boolean,now=Date.now()){
 if(!from||!to||from>to)return '';
 const range=historyWindow(now);
 const length=(Date.parse(to)-Date.parse(from))/86400000+1;
 const first=range.since.split('-').reverse().join('/');
 if(length>historyDays||from<range.since)
  return 'Máy chỉ lưu '+historyDays+' ngày gần nhất, từ '+first+'. Chọn Đồng bộ Meta để xem kỳ này.';
 if(to>range.until)return 'Ngày kết thúc vượt quá hôm nay.';
 if(compare&&Date.parse(from)-length*86400000<Date.parse(range.since))
  return 'Kỳ so sánh vượt lịch sử '+historyDays+' ngày. Tắt So kỳ trước hoặc chọn Đồng bộ Meta.';
 return '';
}
