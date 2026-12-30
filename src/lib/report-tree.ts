import type {Row} from './meta-report';
export function observedResults(values:(number|null)[]){
 const known=values.filter((n):n is number=>n!=null&&Number.isFinite(n));
 return known.length?known.reduce((a,b)=>a+b,0):null;
}
export const nonAdditive=(objective:string)=>['Tiếp cận','Ghi nhớ ước tính','estimated_ad_recallers'].includes(objective);

type Rollup={id:string;items:Row[];partial:boolean;name:string;objective:string;currency:string;spend:number|null;results:number|null;value:number|null;views:number|null;thruplay:number|null;linkCtr:number|null};
export function groupRows(rows:Row[],level:0|1):Rollup[]{
 const buckets=new Map<string,Row[]>();
 for(const r of rows){
  const id=JSON.stringify([r.account,r.currency,r.campaignId||'ad:'+r.id,level?r.setId||'ad:'+r.id:'']);
  if(!buckets.has(id))buckets.set(id,[]);
  buckets.get(id)!.push(r);
 }
 return Array.from(buckets,([id,items])=>{
  const first=items[0];
  const sum=(k:keyof Row)=>items.every(x=>typeof x[k]==='number')?items.reduce((v,x)=>v+Number(x[k]),0):null;
  const spend=sum('spend'),clicks=sum('linkClicks'),impressions=sum('impressions');
  const same=items.every(x=>x.objective===first.objective&&x.indicator===first.indicator);
  const parent=level?first.setTotal:first.campaignTotal;
  const exact=parent&&parent.objective===first.objective&&same&&parent.size===items.length&&spend!==null&&Math.abs(parent.spend-spend)<0.01?parent:null;
  const additive=same&&!!first.objective&&first.objective!=='Nhiều loại'&&!nonAdditive(first.objective);
  let results:number|null=exact?exact.results:additive?observedResults(items.map(x=>x.results)):items.length===1?first.results:null;
  let partial=!exact&&items.some(x=>x.partialResults||x.results===null);
  if(level===0&&!exact&&additive&&items.some(x=>x.setTotal)){
   const sets=groupRows(items,1);
   results=observedResults(sets.map(g=>g.results));
   partial=sets.some(g=>g.partial||g.results===null);
  }
  return {id,items,partial:partial&&results!==null,name:level?first.set:first.campaign,objective:exact?exact.objective:same?first.objective:'Nhiều loại',currency:first.currency,
   spend,results,value:spend!==null&&results?spend/results:null,views:sum('views'),thruplay:sum('thruplay'),
   linkCtr:clicks!==null&&impressions?clicks*100/impressions:null};
 });
}

export function resultTotals(rows:Row[]){
 const buckets=new Map<string,Row[]>();
 for(const r of rows){
  const key=JSON.stringify([r.currency,r.objective,r.indicator]);
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key)!.push(r);
 }
 return Array.from(buckets,([key,items])=>{
  const {objective,currency,indicator}=items[0];
  const groups=groupRows(items,0);
  const spend=groups.every(g=>g.spend!==null)?groups.reduce((s,g)=>s+g.spend!,0):null;
  const results=groups.length>1&&nonAdditive(objective)?null:observedResults(groups.map(g=>g.results));
  const partial=results!==null&&groups.some(g=>g.partial||g.results===null);
  return {key,objective,currency,indicator,spend,results,partial,value:spend!==null&&results?spend/results:null};
 });
}
