export type ResourceKind='audiences'|'flows'|'greetings';
export type Resource={kind:ResourceKind;account:string;page:string;id:string;name:string;text:string};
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
  const row=object(raw);
  if(!numeric(row.id))continue;
  let text='';
  if(kind==='greetings'){
   const spec=object(row.object_story_spec);
   if(!page||spec.page_id!==page)continue;
   text=clean(object(spec.link_data).page_welcome_message)||clean(object(spec.video_data).page_welcome_message);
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
   if(!messaging||!numeric(page)||page!==source||selected.some(x=>x.kind!=='audiences'))continue;
   if(kind==='flows'?account!=='':!ids.has(account))continue;
  }else continue;
  selected.push({kind,id,account,page:source,name:clean(item.name).slice(0,180)||id,text:clean(item.text).slice(0,16000)});
 }
 return selected;
}
