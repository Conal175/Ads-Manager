'use client';
import {useEffect,useState} from 'react';
import {ResourceSelect} from '@/components/ui/ResourceSelect';
import Link from 'next/link';
import {MediaPeriodHistory} from '@/components/reports/MediaPeriodHistory';
type Account={account_id:string;latest:string};
export function StoredMediaOverview(){
 const [accounts,setAccounts]=useState<Account[]>([]),[account,setAccount]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState(''),[more,setMore]=useState(false);
 useEffect(()=>{let active=true;fetch('/api/meta/evaluation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'storedAccounts'}),cache:'no-store'}).then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error||'Không thể tải danh sách tài khoản đã lưu.');return data;}).then(d=>{if(!active)return;setAccounts(d.accounts);setMore(d.more);if(d.accounts.length)setAccount(d.accounts[0].account_id);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
 const selected=accounts.find(a=>a.account_id===account);
 return <section className="space-y-4">
 <div className="pulse-panel flex flex-wrap items-center justify-between gap-4">
 {loading?<p>Đang tải tài khoản…</p>:error?<p role="alert">{error}</p>:selected?<div>
 <ResourceSelect label="Tài khoản quảng cáo" items={accounts.map(a=>({id:a.account_id,name:'TKQC '+a.account_id}))} value={account} onSelect={setAccount}/>
 <p className="mt-2 text-xs text-slate-500">Lưu lúc {new Date(selected.latest).toLocaleString('vi-VN')} · không phải lượt kéo Meta hiện tại.</p>
 {more&&<p>Chỉ hiển thị 500 tài khoản gần nhất.</p>}</div>:<p>Chưa có dữ liệu. Mở báo cáo để lấy và lưu kỳ đầu tiên.</p>}
 <Link href="/ad-accounts/evaluation" className="pulse-primary">Mở báo cáo Meta →</Link></div>
 {account&&<MediaPeriodHistory account={account} key={account} refresh={0} latestOnly/>}</section>;
}
