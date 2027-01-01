export type CommentDetail={code:number;subcode?:number;http:number;message:string;title:string;userMessage:string;type:string;trace:string;transient:boolean};
export function detail(error:Record<string,unknown>,http:number,token:string):CommentDetail{
 const safe=(s:unknown)=>typeof s==='string'?s.split(token).join('[ẩn]').replace(/https?:\/\/\S+|(?:Bearer\s+|access_token=|appsecret_proof=)\S+|[A-Za-z0-9_-]{48,}/gi,'[ẩn]').slice(0,800):'';
 return {code:Number(error.code)||http,subcode:Number(error.error_subcode)||undefined,http,message:safe(error.message),title:safe(error.error_user_title),userMessage:safe(error.error_user_msg),type:safe(error.type),trace:safe(error.fbtrace_id),transient:error.is_transient===true}
}
export class CommentError extends Error{
 constructor(public info:CommentDetail){
 super(['Meta #'+info.code,info.subcode?'Mã phụ '+info.subcode:'',info.title,info.userMessage,info.message,info.code===200?'Kiểm tra pages_manage_engagement và tác vụ MODERATE trên Trang.':'',info.trace?'Trace '+info.trace:''].filter(Boolean).join(' · '))
 }
}
