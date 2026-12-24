'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {WorkspaceTabs} from '@/components/reports/WorkspaceTabs';
import {MetaInsights} from '@/components/reports/MetaInsights';

type Account={id:string;name:string};
type Result={rows:Record<string,unknown>[];more:boolean;nextCursor:string|null};
const control='rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
async function request(body:object):Promise<any>{
 const response=await fetch('/api/meta/ad-management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 const json=await response.json();if(!response.ok)throw new Error(json.error||'Không thể tải dữ liệu.');return json;
}
export function CampaignOverview({embedded=false}:{embedded?:boolean}){
 const [accounts,setAccounts]=useState<Account[]>([]),[admin,setAdmin]=useState(false),[userId,setUserId]=useState('');
 const [account,setAccount]=useState(''),[search,setSearch]=useState(''),[manual,setManual]=useState(''),[error,setError]=useState(''),[accountError,setAccountError]=useState('');
 useEffect(()=>{let active=true;
  Promise.all([request({action:'grants'}),fetch('/api/auth/me',{cache:'no-store'}).then(async r=>{if(!r.ok)throw new Error('Không thể xác thực người dùng.');return r.json();})]).then(async ([grants,me])=>{
   if(!active)return;const uid=me.profile?.id;if(typeof uid!=='string'||!uid)throw new Error('Không thể xác thực người dùng.');
   let list:Account[]=grants.grants.map((g:{account_id:string})=>({id:g.account_id,name:g.account_id}));
   if(grants.admin){try{const result=await request({action:'accounts'});list=result.accounts;}catch(e){if(active)setAccountError(e instanceof Error?e.message:'Không thể tải danh sách tài khoản.');}}
   if(!active)return;setAdmin(Boolean(grants.admin));setUserId(uid);setAccounts(list);
   let saved='';try{saved=localStorage.getItem('ads-manager-last-account')||'';}catch{}
   if(saved&&(grants.admin||list.some(a=>a.id===saved)))setAccount(saved);
  }).catch(e=>{if(active)setError(e instanceof Error?e.message:'Không thể tải tài khoản.');});
  return()=>{active=false;};
 },[]);
 function changeAccount(id:string){setAccount(id);try{if(id)localStorage.setItem('ads-manager-last-account',id);}catch{}}
 const options=accounts.filter(a=>`${a.name} ${a.id}`.toLowerCase().includes(search.trim().toLowerCase())||a.id===account);
 const call=(body:object):Promise<Result>=>request(body);
 return <main className="space-y-5">{!embedded&&<WorkspaceTabs active="overview"/>}
  <header><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Meta · Báo cáo chỉ đọc</p><h1 className="mt-2 text-2xl font-bold">Báo cáo quảng cáo</h1><p className="mt-2 text-sm text-slate-600">Một bảng cho từng cấp: chọn tài khoản, chiến dịch, nhóm hoặc quảng cáo. Số liệu lấy trực tiếp từ Meta, không cộng với file hay lịch sử đã lưu.</p></header>
  <section className="rounded-2xl border bg-white p-5 space-y-3"><div className="flex flex-wrap items-end gap-3"><label className="text-sm">Tìm tài khoản<input className={`${control} block mt-1`} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tên hoặc ID"/></label><label className="text-sm">Tài khoản<select className={`${control} block mt-1`} value={account} onChange={e=>changeAccount(e.target.value)}><option value="">Chọn tài khoản</option>{options.map(a=><option key={a.id} value={a.id}>{a.name} · {a.id}</option>)}{account&&!options.some(a=>a.id===account)&&<option value={account}>{account}</option>}</select></label></div>{admin&&<div className="flex gap-2"><input className={control} inputMode="numeric" value={manual} onChange={e=>setManual(e.target.value)} placeholder="Hoặc nhập ID tài khoản"/><button className={control} disabled={!/^\d{1,30}$/.test(manual)} onClick={()=>changeAccount(manual)}>Chọn ID</button></div>}<p className="text-xs text-slate-500">Một tài khoản mỗi lần. Chọn khoảng ngày và cấp xem trong bảng bên dưới.</p></section>
  {accountError&&<p role="alert" className="text-sm text-amber-800">Không tải được danh sách tài khoản: {accountError} Nhập ID không khắc phục được token không hợp lệ.</p>}
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  {account&&userId&&<MetaInsights key={`${userId}:${account}`} accountId={account} userId={userId} currency="" call={call}/>}
  <details className="rounded-xl border bg-white p-4 text-sm"><summary className="cursor-pointer font-semibold">Báo cáo khác và lịch sử</summary><p className="mt-2 text-slate-600">Những nguồn này được giữ riêng, không cộng vào bảng Meta ở trên.</p><div className="mt-3 flex flex-wrap gap-4"><Link className="text-indigo-700 underline" href="/ad-accounts/evaluation">Đánh giá media theo quy tắc và lịch sử</Link>{admin&&<><Link className="text-indigo-700 underline" href="/reports/import">Phân tích file Excel/CSV</Link><Link className="text-indigo-700 underline" href="/reports">Báo cáo nội bộ và đối soát</Link></>}</div></details>
 </main>;
}
