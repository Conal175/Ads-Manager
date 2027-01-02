export type MetaDetail = {
 code?:number; error_subcode?:number; message?:string; error_user_title?:string;
 error_user_msg?:string; fields:string[]; fbtrace_id?:string; type?:string;
 is_transient?:boolean; http_status:number; api_version:string;
};
const clean=(v:unknown,secret='')=>{
 if(typeof v!=='string'||(secret&&v.includes(secret))||/access.token|authorization|bearer|appsecret|password|client.secret|refresh.token|EAA\w{10}/i.test(v))return;
 return v.replace(/https?:\/\/\S+|\S+@\S+|[\w.-]{32,}|\d{8,}/gi,'[…]').replace(/[\x00-\x1f]/g,' ').trim().slice(0,500)||undefined;
};
const num=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)?v:undefined;
export function metaDetail(e:Record<string,unknown>|null,status:number,version:string,secret=''):MetaDetail{
 const blame=(e?.error_data as {blame_field_specs?:unknown})?.blame_field_specs;
 const fields:string[]=[];
 if(Array.isArray(blame))for(const path of blame.slice(0,8)){
  if(Array.isArray(path)&&path.length>0&&path.length<=10&&path.every(k=>
    typeof k==='string'?(!secret||!k.includes(secret))&&/^[a-z][a-z0-9_]{0,39}$/.test(k)&&!/(token|secret|password)/.test(k):
    Number.isInteger(k)&&k>=0&&k<1000))fields.push(path.join('.'));
 }
 const trace=e?.fbtrace_id;
 return {fields,http_status:status,api_version:version,code:num(e?.code),error_subcode:num(e?.error_subcode),
  error_user_title:clean(e?.error_user_title,secret),error_user_msg:clean(e?.error_user_msg,secret),message:clean(e?.message,secret),
  type:clean(e?.type,secret),is_transient:typeof e?.is_transient==='boolean'?e.is_transient:undefined,
  fbtrace_id:typeof trace==='string'&&(!secret||!trace.includes(secret))&&/^[\w-]{1,64}$/.test(trace)?trace:undefined};
}
export function describeMeta(d?:MetaDetail){
 if(!d)return '';
 return [...new Set([d.code!=null?'Meta #'+d.code:'',d.error_subcode!=null?'Mã phụ '+d.error_subcode:'',
  d.fields.join(', ')||'Meta chưa chỉ rõ trường lỗi',d.error_user_title,d.error_user_msg,d.message].filter(Boolean))].join(' · ');
}
