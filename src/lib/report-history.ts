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
