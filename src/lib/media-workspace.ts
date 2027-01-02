export type MediaLink = {
 media:number; account:string; ad:string; video:string; post:string; page:string; name:string; campaign:string; grp:string;
 state:string; message:string; source:'launcher'|'video'|'post'|'manual'|'candidate'|'conflict'; date?:string; objective?:string; currency?:string; indicator?:string; since?:string; until?:string; versionMismatch?:boolean;
};
export type MediaDay={id:string;account:string;date:string;currency:string;indicator:string;objective?:string;spend:number|null;clicks:number|null;impressions:number|null;results:number|null};
export type ReportAd={id:string;account:string;name:string;campaign?:string;campaignId?:string;set?:string;videoId?:string;postId?:string;product?:string;objective?:string;currency?:string;mediaType?:string;creativeId?:string;conflict?:boolean;indicator?:string;since?:string;until?:string;spend?:number|null;revenue?:number|null;results?:number|null};
type Catalog={id:number;creativeCode:string;productCode:string;mediaType:string};
export const adKey=(account:string,id:string)=>account.replace(/^act_/,'')+':'+id;
export const verified=(link:MediaLink)=>link.source!=='candidate'&&link.source!=='conflict';
export function resolveMediaLinks(ads:ReportAd[],catalog:Catalog[],evidence:MediaLink[],manual:{account:string;ad:string;code:string}[]){
 const video=new Map<string,Set<number>>(),post=new Map<string,Set<number>>(),byAd=new Map<string,Set<number>>();
 const add=(map:Map<string,Set<number>>,k:string,id:number)=>{const s=map.get(k)||new Set<number>();s.add(id);map.set(k,s)};
 for(const e of evidence.filter(verified)){
  if(e.video)add(video,adKey(e.account,e.video),e.media);
  if(e.post)add(post,e.post,e.media);
  if(e.ad)add(byAd,adKey(e.account,e.ad),e.media);
 }
 const byCode=new Map(catalog.map(c=>[c.creativeCode.toUpperCase(),c]));
 const manualByAd=new Map(manual.map(m=>[adKey(m.account,m.ad),byCode.get(m.code.toUpperCase())?.id]));
 const links:MediaLink[]=[];
 for(const a of ads){
  if(!a.id||!a.account)continue;
  const key=adKey(a.account,a.id),v=video.get(adKey(a.account,a.videoId||'')),p=post.get(a.postId||''),direct=byAd.get(key),m=manualByAd.get(key);
  const exact=new Set([...(v||[]),...(p||[]),...(direct||[]),...(m?[m]:[])]);
  const changed=!!a.videoId&&evidence.some(e=>e.ad===a.id&&e.account===a.account&&e.video&&e.video!==a.videoId);
  const codes=a.name.toUpperCase().match(/(?:^|[^A-Z0-9])M\d+(?=[^A-Z0-9]|$)/g)?.map(s=>s.replace(/^[^A-Z0-9]/,''))||[];
  const candidates=[...new Set(codes)].map(c=>byCode.get(c)).filter((c):c is Catalog=>!!c&&(!a.product||a.product.toUpperCase()===c.productCode.toUpperCase())&&(!a.mediaType||a.mediaType==='Video'&&c.mediaType==='video'||a.mediaType==='Ảnh'&&c.mediaType==='image'));
  const base={account:a.account,ad:a.id,video:a.videoId||'',post:a.postId||'',page:(a.postId||'').split('_')[0],name:a.name,campaign:a.campaignId||a.campaign||'',grp:a.set||'',state:'report',message:'',objective:a.conflict?undefined:a.objective,currency:a.currency,indicator:a.indicator,since:a.since,until:a.until};
  if(exact.size===1&&!changed){const media=[...exact][0];links.push({...base,media,versionMismatch:evidence.some(e=>e.media===media&&e.account===a.account&&e.versionMismatch&&(e.ad===a.id||!!a.videoId&&e.video===a.videoId)),source:direct?.has(media)?'launcher':v?.has(media)?'video':p?.has(media)?'post':'manual'});}
  else if(exact.size>1||changed){for(const media of exact)links.push({...base,media,source:'conflict'});}
  else if(candidates.length)for(const c of candidates)links.push({...base,media:c.id,source:candidates.length===1?'candidate':'conflict'});
 }
 // Conflicting report evidence suppresses even a previous Launcher association in performance.
 const conflicts=new Set([...byAd].filter(([,ids])=>ids.size>1).map(([key])=>key));
 for(const key of links.filter(l=>l.source==='conflict').map(l=>adKey(l.account,l.ad)))conflicts.add(key);
 const resolved=new Map<string,MediaLink>();
 for(const l of [...evidence,...links]){
  const x=conflicts.has(adKey(l.account,l.ad))&&l.ad?{...l,source:'conflict' as const}:l;
  const key=[x.media,x.account,x.ad||(x.video?'video:'+x.video:'post:'+x.post),x.source==='conflict'?'conflict':''].join(':');
  resolved.set(key,x);
 }
 return [...resolved.values()];
}
export function groupMediaDays(days:MediaDay[],links:MediaLink[],from:string,to:string,account=''){
 const keyLinks=new Map(links.filter(l=>verified(l)&&!l.versionMismatch&&l.ad&&(!account||l.account===account)).map(l=>[adKey(l.account,l.ad),l]));
 const map=new Map<string,MediaDay>();
 for(const d of days){const link=keyLinks.get(adKey(d.account,d.id));if(d.date>=from&&d.date<=to&&link&&(!link.since||d.date>=link.since)&&(!link.until||d.date<=link.until))map.set(adKey(d.account,d.id)+':'+d.date,d);}
 const groups=new Map<string,MediaDay[]>();
 for(const d of map.values()){
  const key=JSON.stringify([d.currency,d.objective||'',d.indicator||'']);
  groups.set(key,[...(groups.get(key)||[]),d]);
 }
 return [...groups.values()].map(rows=>{
  const sum=(key:'spend'|'clicks'|'impressions'|'results')=>rows.every(r=>typeof r[key]==='number'&&Number.isFinite(r[key]))?rows.reduce((n,r)=>n+r[key]!,0):null;
  const {currency,objective,indicator}=rows[0],spend=sum('spend'),clicks=sum('clicks'),impressions=sum('impressions');
  const unique=/reach|recall|frequency|tiếp cận|ghi nhớ/i.test((objective||'')+' '+indicator);
  const results=(!objective&&!indicator)||unique?null:sum('results');
  const trend=[...new Set(rows.map(d=>d.date))].sort().map(date=>{const subset=rows.filter(r=>r.date===date);return {date,spend:subset.every(r=>r.spend!==null)?subset.reduce((n,r)=>n+r.spend!,0):null}});
  return {accounts:[...new Set(rows.map(r=>r.account))],currency,objective,indicator,spend,clicks,impressions,results,cpa:results&&spend!==null?spend/results:null,ctr:impressions&&clicks!==null?100*clicks/impressions:null,cpm:impressions&&spend!==null?1000*spend/impressions:null,cpc:clicks&&spend!==null?spend/clicks:null,trend,days:trend.length,ads:new Set(rows.map(r=>adKey(r.account,r.id))).size};
 });
}
export function vnDate(offset=0,now=Date.now()){return new Date(now+7*3600000+offset*86400000).toISOString().slice(0,10)}
export function searchText(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim()}
export function validMediaIds(value:unknown):value is number[]{return Array.isArray(value)&&value.length>0&&value.length<=50&&new Set(value).size===value.length&&value.every(x=>Number.isSafeInteger(x)&&x>0)}

export type MediaRule={enabled?:boolean;price:number;spend:number;min:number;margin:number};
export function cpaGrade(s:ReturnType<typeof groupMediaDays>[number],product:string,rules:Record<string,MediaRule>){
 if(!s.currency||!s.objective||s.cpa===null||s.spend===null||s.results===null)return 'Chưa đủ số liệu';
 const account=s.accounts.length===1?s.accounts[0]:'';
 const keys=[...(account?[JSON.stringify([s.objective,s.currency,account,product]),JSON.stringify([s.objective,s.currency,account,''])]:[]),JSON.stringify([s.objective,s.currency,'',product]),JSON.stringify([s.objective,s.currency])];
 const rule=keys.map(k=>rules[k]).find(r=>r&&r.enabled!==false);
 if(!rule||!Number.isFinite(rule.price)||rule.price<=0)return 'Chưa đặt KPI';
 if(s.spend<rule.spend||s.results<rule.min)return 'Đang theo dõi';
 return s.cpa<=rule.price?'Đạt KPI giá/KQ':'Chưa đạt KPI giá/KQ';
}
export function snapshotRoas(rows:ReportAd[],links:MediaLink[],from:string,to:string,account=''){
 const keys=new Set(links.filter(l=>verified(l)&&!l.versionMismatch&&l.ad&&(!account||account===l.account)).map(l=>adKey(l.account,l.ad)));
 const selected=rows.filter(r=>r.since===from&&r.until===to&&keys.has(adKey(r.account,r.id)));
 const currencies=[...new Set(selected.map(r=>r.currency).filter(Boolean))];
 return currencies.flatMap(currency=>{
  const items=selected.filter(r=>r.currency===currency);
  if(!items.length||!items.every(r=>!r.conflict&&typeof r.spend==='number'&&Number.isFinite(r.spend)&&typeof r.revenue==='number'&&Number.isFinite(r.revenue)))return [];
  const spend=items.reduce((n,r)=>n+r.spend!,0),revenue=items.reduce((n,r)=>n+r.revenue!,0);
  return spend>0?[{currency,spend,revenue,roas:revenue/spend,ads:items.length}]:[];
 });
}
