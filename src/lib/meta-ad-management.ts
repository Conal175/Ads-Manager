/** Bounded Graph API operations; credentials never go to the browser. */
type Fetcher = typeof fetch;
export class MetaAdsError extends Error {
 code?: number;
 constructor(code?: number) { super(code === 190 ? 'Meta không xác thực được token đọc: token có thể hết hạn, bị thu hồi hoặc không hợp lệ. Quản trị viên hãy kiểm tra kết nối Meta; không gửi token qua chat.' : 'Meta từ chối hoặc không thể xử lý yêu cầu. Kiểm tra token và quyền tài khoản quảng cáo.'); this.code=code; }
}
export function validId(id: unknown): id is string { return typeof id === 'string' && /^\d{1,30}$/.test(id); }
export async function graphAds(token: string, version: string, path: string, params: Record<string,string>, method: 'GET'|'POST' = 'GET', fetcher: Fetcher = fetch): Promise<Record<string, unknown>> {
 const allowed=method==='GET'&&/^act_\d{1,30}\/(adimages|saved_audiences|adcreatives|advideos|adspixels|ads)$/.test(path)||path==='me/adaccounts'&&method==='GET'||/^(act_\d+|\d+)(\/(campaigns|insights))?$/.test(path)||method==='GET'&&/^\d+\/(adsets|ads)$/.test(path);
 if (!token.trim() || !/^v\d{2}\.0$/.test(version) || !allowed) throw new Error('Invalid configuration');
 const url = new URL(`https://graph.facebook.com/${version}/${path}`);
 const body = new URLSearchParams(params);
 if (method === 'GET') for (const [k,v] of body) url.searchParams.set(k,v);
 let response: Response;
 try { response = await fetcher(url, {method, headers: {Authorization:`Bearer ${token.trim()}`, ...(method === 'POST' ? {'Content-Type':'application/x-www-form-urlencoded'} : {})}, ...(method === 'POST' ? {body:body.toString()} : {}), cache:'no-store', redirect:'error', signal:AbortSignal.timeout(10000)}); }
 catch { throw new Error(method === 'POST' ? 'Không nhận được kết quả từ Meta. Thay đổi có thể đã được áp dụng; hãy tải lại trước khi thử lại.' : 'Không thể kết nối Meta hoặc yêu cầu đã hết thời gian.'); }
 let data: Record<string,unknown>;
 try { data = await response.json(); } catch { throw new Error(method === 'POST' ? 'Không xác định được kết quả. Hãy tải lại trạng thái trước khi thử lại.' : 'Phản hồi Meta không hợp lệ.'); }
 if (method === 'POST' && response.status >= 500) throw new Error('Không xác định được kết quả. Hãy tải lại trạng thái trước khi thử lại.');
 if (!response.ok || data.error) { const e = data.error as {code?:unknown}|undefined; throw new MetaAdsError(typeof e?.code === 'number' ? e.code : undefined); }
 return data;
}
export function parseCampaigns(data: Record<string,unknown>) {
 if (!Array.isArray(data.data)) throw new Error('Danh sách chiến dịch không hợp lệ.');
 return {campaigns:data.data.filter((c:Record<string,unknown>)=>validId(c.id) && typeof c.name==='string').map((c:Record<string,unknown>)=>({id:c.id,name:c.name,status:typeof c.status==='string'?c.status:null,effectiveStatus:typeof c.effective_status==='string'?c.effective_status:null})), more: Boolean((data.paging as {next?:unknown}|undefined)?.next)};
}

export function parseAdAccounts(data:Record<string,unknown>) {
 if(!Array.isArray(data.data)) throw new Error('Danh sách tài khoản không hợp lệ.');
 const accounts=data.data.slice(0,100).filter((v:unknown)=>v && typeof v==='object'&&!Array.isArray(v)).map((v:Record<string,unknown>)=>({id:typeof v.account_id==='string'?v.account_id:typeof v.id==='string'?v.id.replace(/^act_/,''):'',name:typeof v.name==='string'?v.name:''})).filter((v:{id:string;name:string})=>validId(v.id)&&v.name);
 return {accounts,more:Boolean((data.paging as {next?:unknown}|undefined)?.next)||data.data.length>100};
}

/** Sanitizes child lists and explicitly marks omitted or additional rows. */
export function parseCampaignChildren(data:Record<string,unknown>,campaignId:string,kind:'adsets'|'ads'){
 if(!Array.isArray(data.data))throw new Error('Danh sách con của chiến dịch không hợp lệ.');
 let skipped=0;const children=data.data.slice(0,100).flatMap((v:unknown)=>{
  if(!v||typeof v!=='object'||Array.isArray(v)){skipped++;return [];}
  const r=v as Record<string,unknown>;if(!validId(r.id)||typeof r.name!=='string'||r.campaign_id!==campaignId||(kind==='ads'&&!validId(r.adset_id))){skipped++;return [];}
  return [{id:r.id,name:r.name,status:typeof r.status==='string'?r.status:null,effectiveStatus:typeof r.effective_status==='string'?r.effective_status:null,...(kind==='ads'?{adsetId:r.adset_id as string}:{})}];
 });
 return {children,more:Boolean((data.paging as {next?:unknown}|undefined)?.next)||data.data.length>100,skipped};
}
