/** All requests are read-only; Page tokens stay exclusively on the server. */
type GraphData = {data?: unknown; paging?: {cursors?: {after?: unknown}; next?: unknown}; error?: {code?: unknown; error_subcode?: unknown}};
export class MetaPagesError extends Error { constructor(message: string, public code?: number, public subcode?: number, public stage?: 'pages'|'pageToken'|'posts') { super(message); } }
export type PageSummary = {id:string; name:string};
export type PostAttachment = {type:string|null;title:string|null;description:string|null;url:string|null;imageUrl:string|null;videoUrl:string|null;children:PostMedia[];moreChildren:boolean};
export type PostMedia = {type:string|null;imageUrl:string|null;videoUrl:string|null;url:string|null};
export type PagePost = {id:string; message:string; createdTime:string|null; updatedTime:string|null; permalinkUrl:string|null; fullPicture:string|null; shares:number|null; reactions:number|null; commentCount:number|null; attachments:PostAttachment[]; comments:{id:string;message:string;createdTime:string|null}[]; moreComments:boolean; commentsAvailable:boolean};
// Do not expose non-web URLs or credentials accidentally included in an upstream URL.
function safeUrl(value:unknown):string|null {
 if(typeof value!=='string')return null;
 try {const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||[...url.searchParams.keys()].some(k=>/token|secret/i.test(k)))return null;return url.toString();} catch{return null;}
}
// Only embed media from Meta-owned delivery hosts; link URLs are handled separately.
function mediaUrl(value:unknown):string|null {
 const url=safeUrl(value);if(!url)return null;
 const host=new URL(url).hostname.toLowerCase();
 return ['facebook.com','fbcdn.net','fbsbx.com'].some(domain=>host===domain||host.endsWith(`.${domain}`))?url:null;
}
function mapMedia(raw:Record<string,unknown>):PostMedia {
 const media=raw.media && typeof raw.media==='object'?raw.media as Record<string,unknown>:{};
 const image=media.image && typeof media.image==='object'?media.image as Record<string,unknown>:{};
 return {type:str(raw.type),imageUrl:mediaUrl(image.src),videoUrl:mediaUrl(media.source),url:safeUrl(raw.url)};
}
function count(value:unknown):number|null {return typeof value==='number' && Number.isSafeInteger(value) && value>=0 ? value : null;}
function str(value:unknown):string|null {return typeof value==='string' && value ? value : null;}

export async function createPageReader(token:string, version:string, fetcher:typeof fetch=fetch, configuredPageId?:string) {
 if(!token.trim() || !/^v\d{2}\.0$/.test(version)) throw new MetaPagesError('Chưa cấu hình token hoặc phiên bản API hợp lệ.');
 async function get(path:string, params:Record<string,string>, bearer:string, list=true, stage:'pages'|'pageToken'|'posts'='pages'):Promise<GraphData & Record<string, unknown>> {
  const url=new URL(`https://graph.facebook.com/${version}/${path}`);
  for(const [key,value] of Object.entries(params)) url.searchParams.set(key,value);
  let response:Response, data:GraphData & Record<string, unknown>;
  try { response=await fetcher(url,{method:'GET',headers:{Authorization:`Bearer ${bearer}`},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)}); data=await response.json(); }
  catch {throw new MetaPagesError('Không thể kết nối Meta hoặc yêu cầu đã hết thời gian.');}
  if(!response.ok || data.error) throw new MetaPagesError('Meta từ chối yêu cầu. Hãy kiểm tra token, quyền Trang và cấu hình ứng dụng.',typeof data.error?.code==='number'?data.error.code:undefined,typeof data.error?.error_subcode==='number'?data.error.error_subcode:undefined,stage);
  if(list && !Array.isArray(data.data)) throw new MetaPagesError('Meta trả về dữ liệu không hợp lệ.');
  return data;
 }
 if(configuredPageId!==undefined&&!/^\d{1,30}$/.test(configuredPageId))throw new MetaPagesError('ID Trang được cấu hình không hợp lệ.');
 async function directPage():Promise<PageSummary>{
  if(!configuredPageId)throw new MetaPagesError('Chưa cấu hình ID Trang.');
  const page=await get('me',{fields:'id,name'},token,false,'pageToken');
  if(page.id!==configuredPageId||typeof page.name!=='string')throw new MetaPagesError('Token Trang không khớp ID Trang được cấu hình. Hãy kiểm tra token loại Page và ID Trang.');
  return {id:configuredPageId,name:page.name};
 }
 async function collectPages() {
  const pages:{id:string;name:string;token:string}[]=[];
  let after:string|undefined, more=false, unavailable=0;
  for(let i=0;i<5;i++) {
   const params:Record<string,string>={fields:'id,name,access_token',limit:'50'};
   if(after) params.after=after;
   const response=await get('me/accounts',params,token);
   for(const raw of response.data as Record<string,unknown>[]) {
    if(typeof raw.id==='string' && /^\d{1,30}$/.test(raw.id) && typeof raw.name==='string' && typeof raw.access_token==='string' && raw.access_token) pages.push({id:raw.id,name:raw.name,token:raw.access_token});
    else unavailable++;
   }
   more=Boolean(response.paging?.next);
   if(!more) break;
   const next=response.paging?.cursors?.after;
   if(typeof next!=='string' || !next || next===after || next.length>1000) throw new MetaPagesError('Không thể đọc đầy đủ danh sách Trang.');
   after=next;
  }
  return {pages,more,unavailable};
 }
 async function tokenForPage(pageId:string){
   if(!/^\d{1,30}$/.test(pageId))throw new MetaPagesError('ID Trang không hợp lệ.');
   let pageToken:string;
   if(configuredPageId){if(pageId!==configuredPageId)throw new MetaPagesError('Token riêng chỉ được cấu hình cho một Trang.');await directPage();pageToken=token;}
   else {const page=await get(pageId,{fields:'id,name,access_token'},token,false,'pageToken');if(page.id!==pageId||typeof page.access_token!=='string'||!page.access_token)throw new MetaPagesError('Meta không cấp Page token cho Trang này.');pageToken=page.access_token;}
   return pageToken;
 }
 return {
  async leadForms(pageId:string,after?:string){
   return get(pageId+'/leadgen_forms',{fields:'id,name,status',limit:'50',...(after?{after}:{})},await tokenForPage(pageId));
  },
  async welcomeFlows(pageId:string,after?:string){
   const pageToken=await tokenForPage(pageId);
   return get(`${pageId}/welcome_message_flows`,{limit:'50',...(after?{after}:{})},pageToken);
  },
  async listPages():Promise<{pages:PageSummary[];more:boolean;unavailable:number}> {if(configuredPageId)return {pages:[await directPage()],more:false,unavailable:0};const {pages,more,unavailable}=await collectPages();return {pages:pages.map(({id,name})=>({id,name})),more,unavailable};},
  async listPostSummaries(pageId:string):Promise<{posts:{id:string;message:string;createdTime:string|null}[];more:boolean;skipped:number}> {
   const pageToken=await tokenForPage(pageId);
   const posts:{id:string;message:string;createdTime:string|null}[]=[];let after:string|undefined,more=false,skipped=0;
   for(let i=0;i<10;i++){const params:Record<string,string>={fields:'id,message,created_time',limit:'100'};if(after)params.after=after;
    const response=await get(`${pageId}/posts`,params,pageToken,true,'posts');
    for(const raw of response.data as unknown[]){if(!raw||typeof raw!=='object'||Array.isArray(raw)){skipped++;continue;}const p=raw as Record<string,unknown>;if(typeof p.id!=='string'||!/^\d+_\d+$/.test(p.id)){skipped++;continue;}posts.push({id:p.id,message:typeof p.message==='string'?p.message:'',createdTime:str(p.created_time)});}
    more=Boolean(response.paging?.next);if(!more)break;const next=response.paging?.cursors?.after;if(typeof next!=='string'||!next||next===after||next.length>1000)throw new MetaPagesError('Không thể đọc đầy đủ danh sách bài viết.');after=next;
   }return {posts,more,skipped};
  },
  async listPosts(pageId:string):Promise<{posts:PagePost[];more:boolean;page:PageSummary;unavailableFields:{field:string;code?:number}[]}> {
   if(!/^\d{1,30}$/.test(pageId)) throw new MetaPagesError('ID Trang không hợp lệ.');
   let pageName:string, pageToken:string;
   if(configuredPageId){
    if(pageId!==configuredPageId)throw new MetaPagesError('Token riêng chỉ được cấu hình cho một Trang.');
    const page=await directPage();pageName=page.name;pageToken=token;
   }else{
    const page=await get(pageId,{fields:'id,name,access_token'},token,false,'pageToken');
    if(page.id!==pageId || typeof page.name!=='string' || typeof page.access_token!=='string' || !page.access_token) throw new MetaPagesError('Meta không cấp Page token cho Trang này. Kiểm tra quyền Trang và phạm vi token.');
    pageName=page.name;pageToken=page.access_token;
   }
   const basic='id,message,created_time';
   const response=await get(`${pageId}/posts`,{fields:basic,limit:'20'},pageToken,true,'posts');
   const rawPosts=(response.data as Record<string,unknown>[]).filter(p=>typeof p.id==='string');
   const byId=new Map(rawPosts.map(p=>[p.id as string,{...p}]));
   // Optional fields are independent: one unsupported field must not erase all others.
   const groups:{field:string;variants:string[]}[]=[
    {field:'permalink_url',variants:['permalink_url']},
    {field:'updated_time',variants:['updated_time']},
    {field:'full_picture',variants:['full_picture']},
    {field:'shares',variants:['shares']},
    {field:'reactions',variants:['reactions.limit(0).summary(true)']},
    {field:'comments',variants:['comments.limit(10).summary(true){id,message,created_time}','comments.limit(10){id,message,created_time}']},
    {field:'attachments',variants:['attachments{type,title,description,url,media,subattachments.limit(10){type,url,media}}','attachments{type,title,description,url,media}','attachments{type,title,description,url}']},
   ];
   const unavailableFields:{field:string;code?:number}[]=[];
   if(rawPosts.length)await Promise.all(groups.map(async group=>{
    let last:unknown;
    for(const variant of group.variants){
     try{
      const part=await get(`${pageId}/posts`,{fields:`id,${variant}`,limit:'20'},pageToken,true,'posts');
      for(const item of part.data as Record<string,unknown>[]){
       const target=typeof item.id==='string'?byId.get(item.id):undefined;
       if(target && Object.prototype.hasOwnProperty.call(item,group.field))target[group.field]=item[group.field];
      }
      return;
     }catch(e){
      last=e;
      // Authentication errors should not be silently presented as partial success.
      if(e instanceof MetaPagesError && e.code===190)throw e;
      if(!(e instanceof MetaPagesError)||![10,100].includes(e.code ?? -1))break;
     }
    }
    unavailableFields.push({field:group.field,...(last instanceof MetaPagesError && last.code!==undefined?{code:last.code}:{})});
   }));
   const posts:PagePost[]=[...byId.values()].map(p=>{
    const edge=p.comments as {data?:unknown;paging?:{next?:unknown};summary?:{total_count?:unknown}}|undefined;
    const reactions=p.reactions as {summary?:{total_count?:unknown}}|undefined;
    const shares=p.shares as {count?:unknown}|undefined;
    const attachmentEdge=p.attachments as {data?:unknown}|undefined;
    const attachments:PostAttachment[]=Array.isArray(attachmentEdge?.data)?attachmentEdge.data.filter((a:unknown)=>a && typeof a==='object').map((a:Record<string,unknown>)=>{
     const sub=a.subattachments as {data?:unknown;paging?:{next?:unknown}}|undefined;
     const children=Array.isArray(sub?.data)?sub.data.filter((item:unknown)=>item && typeof item==='object').map((item:Record<string,unknown>)=>mapMedia(item)):[];
     return {...mapMedia(a),title:str(a.title),description:str(a.description),children,moreChildren:Boolean(sub?.paging?.next)};
    }):[];
    const comments=Array.isArray(edge?.data)?edge.data.filter((c:Record<string,unknown>)=>typeof c.id==='string').map((c:Record<string,unknown>)=>({id:c.id as string,message:typeof c.message==='string'?c.message:'',createdTime:typeof c.created_time==='string'?c.created_time:null})):[];
    return {id:p.id as string,message:typeof p.message==='string'?p.message:'',createdTime:str(p.created_time),updatedTime:str(p.updated_time),permalinkUrl:safeUrl(p.permalink_url),fullPicture:mediaUrl(p.full_picture),shares:count(shares?.count),reactions:count(reactions?.summary?.total_count),commentCount:count(edge?.summary?.total_count),attachments,comments,moreComments:Boolean(edge?.paging?.next),commentsAvailable:Array.isArray(edge?.data)};
   });
   return {posts,more:Boolean(response.paging?.next),page:{id:pageId,name:pageName},unavailableFields};
  }
 };
}
