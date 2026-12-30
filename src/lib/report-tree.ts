import type {Row} from './meta-report';
export function groupRows(rows:Row[],level:0|1){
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
  const exact=parent&&parent.size===items.length&&spend!==null&&Math.abs(parent.spend-spend)<0.01?parent:null;
  const results=exact?exact.results:same&&first.objective&&!(first.objective==='Tiếp cận'&&items.length>1)?sum('results'):null;
  return {id,items,name:level?first.set:first.campaign,objective:exact?exact.objective:same?first.objective:'Nhiều loại',currency:first.currency,
   spend,results,value:spend!==null&&results?spend/results:null,views:sum('views'),thruplay:sum('thruplay'),
   linkCtr:clicks!==null&&impressions?clicks*100/impressions:null};
 });
}
