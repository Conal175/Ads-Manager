/** Resolve an authorized Page token on the server without returning credentials to clients. */
export async function resolvePageToken(pageId:string,baseToken:string,version:string,configuredPageId:string|undefined,fetcher:typeof fetch=fetch):Promise<{token:string;name:string}>{
 if(!/^\d{1,30}$/.test(pageId)||!baseToken.trim()||!/^v\d{2}\.0$/.test(version))throw new Error('Cấu hình Meta không hợp lệ.');
 if(configuredPageId && pageId!==configuredPageId)throw new Error('Token riêng không thuộc Trang đã chọn.');
 const path=configuredPageId?'me':pageId;
 const url=new URL(`https://graph.facebook.com/${version}/${path}`);url.searchParams.set('fields',configuredPageId?'id,name':'id,name,access_token');
 let response:Response;let data:{id?:unknown;name?:unknown;access_token?:unknown};
 try {response=await fetcher(url,{headers:{Authorization:`Bearer ${baseToken}`},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});data=await response.json();}catch{throw new Error('Không thể xác minh quyền Trang. Chưa gửi bài.');}
 if(!response.ok||data.id!==pageId||typeof data.name!=='string'||(!configuredPageId&&(typeof data.access_token!=='string'||!data.access_token)))throw new Error('Không thể lấy Page token. Chưa gửi bài; kiểm tra quyền Trang.');
 return {token:configuredPageId?baseToken:data.access_token as string,name:data.name};
}
