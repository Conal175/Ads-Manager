export type MediaLink = {
 media:number; account:string; ad:string; video:string; post:string; page:string; name:string; campaign:string; grp:string;
 state:string; message:string; source:'launcher'|'video'|'post'|'manual'|'candidate'|'conflict'; date?:string; objective?:string; currency?:string; indicator?:string; since?:string; until?:string; versionMismatch?:boolean; reason?:string; reviewKey?:string; confirmationKey?:string;
};
export type MediaDay={id:string;account:string;date:string;currency:string;indicator:string;objective?:string;spend:number|null;clicks:number|null;impressions:number|null;results:number|null};
export type ReportAd={id:string;account:string;name:string;campaign?:string;campaignId?:string;set?:string;videoId?:string;postId?:string;product?:string;objective?:string;currency?:string;mediaType?:string;creativeId?:string;conflict?:boolean;indicator?:string;since?:string;until?:string;spend?:number|null;revenue?:number|null;results?:number|null};
type Catalog={id:number;creativeCode:string;productCode:string;mediaType:string;driveFileId?:string;driveVersion?:string};
export const adKey=(account:string,id:string)=>account.replace(/^act_/,'')+':'+id;
export const verified=(link:MediaLink)=>link.source!=='candidate'&&link.source!=='conflict';
export type MediaConfirmation={account:string;ad:string;code:string;reviewKey?:string};
const accountId=(value:string)=>value.replace(/^act_/,'');
/** A manual review applies only to the exact observed Meta creative and catalog entry. A renamed ad
 * does not automatically rebind; changing any identity invalidates review even if the name is unchanged. */
export function mediaReviewKey(a:ReportAd,media:number,driveIdentity=''){
 const video=a.videoId||'',post=a.postId||'',creative=a.creativeId||'';
 if(!/^\d+$/.test(accountId(a.account))||!/^\d+$/.test(a.id)||!([video,creative].some(v=>/^\d+$/.test(v))||/^\d+_\d+$/.test(post)))return '';
 return JSON.stringify([media,accountId(a.account),a.id,creative,video,post,driveIdentity]);
}
export function resolveMediaLinks(ads:ReportAd[],catalog:Catalog[],evidence:MediaLink[],manual:MediaConfirmation[]){
 const video=new Map<string,Set<number>>(),post=new Map<string,Set<number>>(),byAd=new Map<string,Set<number>>();
 const valid=new Set(catalog.map(c=>c.id));
 const ids=new Map(catalog.map(c=>[c.id,c]));
 const keyFor=(a:ReportAd,id:number)=>{const c=ids.get(id);return mediaReviewKey(a,id,c?.driveFileId?JSON.stringify([c.driveFileId,c.driveVersion||'']):'')};
 const add=(map:Map<string,Set<number>>,k:string,id:number)=>{const s=map.get(k)||new Set<number>();s.add(id);map.set(k,s)};
 const saved=evidence.filter(e=>valid.has(e.media)).map(e=>({...e,account:accountId(e.account)}));
 for(const e of saved.filter(verified)){
  if(e.video&&e.account)add(video,adKey(e.account,e.video),e.media);
  if(e.post)add(post,e.post,e.media);
  if(e.ad&&e.account)add(byAd,adKey(e.account,e.ad),e.media);
 }
 const byCode=new Map<string,Catalog[]>();for(const c of catalog)byCode.set(c.creativeCode.trim().toUpperCase(),[...(byCode.get(c.creativeCode.trim().toUpperCase())||[]),c]);
 const manualByAd=new Map(manual.map(m=>[adKey(m.account,m.ad),m]));
 const conflicts=new Set([...byAd].filter(([,ids])=>ids.size>1).map(([key])=>key));
 const identityByAd=new Map<string,string>();
 for(const a of ads){if(!a.account||!a.id)continue;const k=adKey(a.account,a.id),identity=JSON.stringify([a.videoId||'',a.postId||'',a.creativeId||'']);if(identityByAd.has(k)&&identityByAd.get(k)!==identity)conflicts.add(k);identityByAd.set(k,identity)}
 const links:MediaLink[]=[];
 for(const raw of ads){
  if(!raw.id||!raw.account)continue;
  const a={...raw,account:accountId(raw.account)};
  const key=adKey(a.account,a.id),v=a.videoId?video.get(adKey(a.account,a.videoId)):undefined,p=a.postId?post.get(a.postId):undefined,direct=byAd.get(key),review=manualByAd.get(key);
  const reviewed=review?byCode.get(review.code.trim().toUpperCase())||[]:[];
  const reviewedMedia=reviewed.length===1?reviewed[0].id:undefined;
  const reviewKey=reviewedMedia?keyFor(a,reviewedMedia):'';
  const confirmed=!!review?.reviewKey&&!!reviewKey&&review.reviewKey===reviewKey;
  const stale=!!review?.reviewKey&&!confirmed;
  const exact=new Set([...(v||[]),...(p||[]),...(direct||[]),...(confirmed&&reviewedMedia?[reviewedMedia]:[])]);
  const changed=saved.some(e=>e.ad===a.id&&e.account===a.account&&((!!a.videoId&&!!e.video&&e.video!==a.videoId)||(!!a.postId&&!!e.post&&e.post!==a.postId)));
  const codes=[...new Set((a.name.toUpperCase().match(/(?:^|[^A-Z0-9])M\d+(?=[^A-Z0-9]|$)/g)||[]).map(s=>s.replace(/^[^A-Z0-9]/,'')))];
  const compatible=(c:Catalog)=>(!a.product||a.product.toUpperCase()===c.productCode.toUpperCase())&&(!a.mediaType||a.mediaType==='Video'&&c.mediaType==='video'||a.mediaType==='Ảnh'&&c.mediaType==='image');
  const candidates=[...new Map([...codes.flatMap(c=>byCode.get(c)||[]),...(!confirmed&&!stale?reviewed:[])].filter(compatible).map(c=>[c.id,c])).values()];
  const base={account:a.account,ad:a.id,video:a.videoId||'',post:a.postId||'',page:(a.postId||'').split('_')[0],name:a.name,campaign:a.campaignId||a.campaign||'',grp:a.set||'',state:'report',message:'',objective:a.conflict?undefined:a.objective,currency:a.currency,indicator:a.indicator,since:a.since,until:a.until};
  const reviewFields=(media:number)=>({reviewKey:keyFor(a,media),...(reviewedMedia===media&&review?.reviewKey?{confirmationKey:review.reviewKey}:{})});
  const reasons=conflicts.has(key)?'Báo cáo có nhiều danh tính Media cho cùng Ad ID.':changed?'Video ID hoặc Post ID đã thay đổi so với lịch sử Launcher.':stale?'Xác nhận cũ không còn khớp danh tính Meta; cần hủy và đối chiếu lại.':exact.size>1?'Video ID, Post ID hoặc xác nhận không cùng chỉ tới một Media.':'';
  if(reasons){conflicts.add(key);for(const media of new Set([...exact,...(reviewedMedia?[reviewedMedia]:[]),...candidates.map(c=>c.id)]))links.push({...base,media,source:'conflict',reason:reasons,...reviewFields(media)});}
  else if(exact.size===1){const media=[...exact][0];links.push({...base,media,versionMismatch:saved.some(e=>e.media===media&&e.account===a.account&&e.versionMismatch&&(e.ad===a.id||!!a.videoId&&e.video===a.videoId)),source:direct?.has(media)?'launcher':v?.has(media)?'video':p?.has(media)?'post':'manual',reason:confirmed?'Đã đối chiếu đúng danh tính Meta.':undefined,...reviewFields(media)});}
  else if(candidates.length)for(const c of candidates)links.push({...base,media:c.id,source:candidates.length===1?'candidate':'conflict',reason:candidates.length===1?'Khớp mã trong tên hoặc nhãn báo cáo; chưa chứng minh là cùng nội dung.':'Nhiều mã Media phù hợp với cùng quảng cáo.',...reviewFields(c.id)});
 }
 // Conflicting report evidence suppresses even a previous Launcher association in performance.
 for(const l of links.filter(l=>l.source==='conflict'))conflicts.add(adKey(l.account,l.ad));
 const resolved=new Map<string,MediaLink>();
 for(const l of [...saved,...links]){
  const x=conflicts.has(adKey(l.account,l.ad))&&l.ad?{...l,source:'conflict' as const,reason:l.reason||'Có bằng chứng xung đột cho cùng Ad ID.'}:l;
  const key=[x.media,x.account,x.ad||(x.video?'video:'+x.video:'post:'+x.post),x.source==='conflict'?'conflict':''].join(':');
  resolved.set(key,x);
 }
 return [...resolved.values()];
}
export function groupMediaDays(days:MediaDay[],links:MediaLink[],from:string,to:string,account=''){
 const keyLinks=new Map(links.filter(l=>verified(l)&&!l.versionMismatch&&l.ad&&(!account||l.account===account)).map(l=>[adKey(l.account,l.ad),l]));
 const map=new Map<string,MediaDay>(),invalid=new Set<string>();
 for(const d of days){const link=keyLinks.get(adKey(d.account,d.id));if(d.date>=from&&d.date<=to&&link&&(!link.since||d.date>=link.since)&&(!link.until||d.date<=link.until)){
  const k=adKey(d.account,d.id)+':'+d.date,old=map.get(k);
  if(old&&[old.currency,old.objective,old.indicator,old.spend,old.clicks,old.impressions,old.results].some((v,i)=>v!==[d.currency,d.objective,d.indicator,d.spend,d.clicks,d.impressions,d.results][i]))invalid.add(k);
  map.set(k,d);
 }}
 // An inconsistent duplicate cannot be counted using whichever version arrived last.
 if(invalid.size)return [];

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
 const unique=new Map<string,ReportAd>();
 for(const r of rows.filter(r=>r.since===from&&r.until===to&&keys.has(adKey(r.account,r.id)))){
  const key=adKey(r.account,r.id),old=unique.get(key);
  if(old&&[old.currency,old.spend,old.revenue,old.conflict].some((v,i)=>v!==[r.currency,r.spend,r.revenue,r.conflict][i]))return [];
  unique.set(key,r);
 }
 const selected=[...unique.values()];
 const currencies=[...new Set(selected.map(r=>r.currency).filter(Boolean))];
 return currencies.flatMap(currency=>{
  const items=selected.filter(r=>r.currency===currency);
  if(!items.length||!items.every(r=>!r.conflict&&typeof r.spend==='number'&&Number.isFinite(r.spend)&&typeof r.revenue==='number'&&Number.isFinite(r.revenue)))return [];
  const spend=items.reduce((n,r)=>n+r.spend!,0),revenue=items.reduce((n,r)=>n+r.revenue!,0);
  return spend>0?[{currency,spend,revenue,roas:revenue/spend,ads:items.length}]:[];
 });
}
