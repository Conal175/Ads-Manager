export type ResourceKind='forms'|'audiences'|'flows'|'greetings'|'videos'|'pixels';
export type Resource={kind:ResourceKind;account:string;page:string;id:string;name:string;text:string;adId?:string};
const numeric=(v:unknown):v is string=>typeof v==='string'&&/^\d{1,30}$/.test(v);
function object(x:unknown):Record<string,unknown>{
 return x && typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
}
function clean(x:unknown){
 return typeof x==='string'&&!/access_token|authorization:|bearer\s/i.test(x)?x.trim():'';
}
export function parseResources(rows:unknown[],kind:ResourceKind,account:string,page:string){
 const result:Resource[]=[];
 for(const raw of rows){
  const r=object(raw);const row={...r,id:kind==='flows'?r.flow_id??r.id:r.id??r.flow_id,name:r.name??r.flow_name??r.title} as Record<string,unknown>;
  if(!numeric(row.id)||kind==='forms'&&row.status!=='ACTIVE')continue;
  let text='';
  if(kind==='flows'){
   const welcome=object(row.welcome_message);
   text=clean(welcome.text||row.welcome_message||row.greeting).slice(0,2000);
  }
  if(kind==='greetings'){
   let spec=object(row.object_story_spec);
   if(typeof row.object_story_spec==='string')try{spec=object(JSON.parse(row.object_story_spec))}catch{continue}
   const owner=spec.page_id??String(row.effective_object_story_id||'').match(/^(\d+)_\d+$/)?.[1];
   if(!page||String(owner)!==page)continue;
   for(const part of [spec.link_data,spec.video_data,spec.template_data,spec,row]){
    const msg=object(part).page_welcome_message;
    text=clean(msg&&typeof msg==='object'?JSON.stringify(msg):msg);
    if(text)break;
   }
   if(!text||text.length>16000)continue;
  }
  if(kind==='audiences' && row.account_id!==undefined && row.account_id!==account)continue;
  result.push({id:row.id,name:clean(row.name).slice(0,180)||row.id,text,kind,account,page});
 }
 return result;
}
export function scopedResources(raw:unknown,accounts:string[],page:string,messaging:boolean){
 const ids=new Set(accounts.map(x=>x.replace(/^act_/,'')));
 const selected:Resource[]=[];
 if(!Array.isArray(raw))return selected;
 for(const entry of raw){
  const item=object(entry);
  const {kind,id,account,page:source}=item;
  if(!numeric(id)||typeof account!=='string'||typeof source!=='string')continue;
  if(kind==='audiences'){
   if(!numeric(account)||!ids.has(account)||source||selected.some(x=>x.account===account&&x.kind===kind))continue;
  }else if(kind==='flows'||kind==='greetings'){
   if(!messaging||!numeric(page)||page!==source||selected.some(x=>x.kind!=='audiences'&&(kind==='flows'||x.kind==='flows'||x.account===account)))continue;
   if(kind==='flows'?account!=='':!ids.has(account))continue;
  }else continue;
  selected.push({kind,id,account,page:source,...(kind==='greetings'&&numeric(item.adId)?{adId:item.adId}:{}),name:clean(item.name).slice(0,180)||id,text:clean(item.text).slice(0,16000)});
 }
 return selected;
}
