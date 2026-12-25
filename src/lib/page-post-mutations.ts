/** Building blocks only. Callers must authenticate admins, verify page/post ownership,
 * record a durable review and atomically claim it before calling. Never auto-retry.
 */
export type MutationResult={status:'accepted'}|{status:'rejected';code?:number}|{status:'unknown'};
export type PostMutation={kind:'edit';pageId:string;postId:string;message:string}|{kind:'delete';pageId:string;postId:string};
export function validatePostMutation(action:PostMutation):string|null{
 if(!/^\d{1,30}$/.test(action.pageId)||!new RegExp(`^${action.pageId}_[0-9]{1,30}$`).test(action.postId))return 'Bài viết không thuộc Trang đã chọn.';
 if(action.kind==='edit'&&(!action.message.trim()||Array.from(action.message).length>20000||action.message.includes('\0')))return 'Nội dung không hợp lệ.';
 if(action.kind!=='edit'&&action.kind!=='delete')return 'Thao tác không hợp lệ.';
 return null;
}
export async function sendPostMutation(action:PostMutation,token:string,version:string,fetcher:typeof fetch=fetch):Promise<MutationResult>{
 const error=validatePostMutation(action);if(error)throw Error(error);
 if(!token.trim()||!/^v\d{2}\.0$/.test(version))throw Error('Cấu hình Meta không hợp lệ.');
 let response:Response;try{response=await fetcher(`https://graph.facebook.com/${version}/${action.postId}`,{method:action.kind==='delete'?'DELETE':'POST',headers:{Authorization:`Bearer ${token}`,...(action.kind==='edit'?{'Content-Type':'application/x-www-form-urlencoded'}:{})},...(action.kind==='edit'?{body:new URLSearchParams({message:action.message})}:{}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});}catch{return {status:'unknown'};}
 let data:{success?:unknown;error?:{code?:unknown}};try{data=await response.json();}catch{return {status:'unknown'};}
 if(response.ok&&data.success===true)return {status:'accepted'};
 if(response.status>=400&&response.status<500&&typeof data.error?.code==='number'&&![1,2,4,17,32,341,613].includes(data.error.code))return {status:'rejected',code:data.error.code};
 return {status:'unknown'};
}
