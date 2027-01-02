'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import type {ConnectionStatusResult} from '@/types/domain';

export function ConnectionOverview(){
 const [statuses,setStatuses]=useState<Record<string,ConnectionStatusResult>|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{let active=true;fetch('/api/settings',{cache:'no-store'}).then(async r=>{if(!r.ok)throw new Error('Không tải được kết quả kiểm tra đã lưu.');return r.json();}).then(d=>{if(active)setStatuses(d.settings?.connectionStatuses??{});}).catch(()=>{if(active)setError('Không tải được kết quả kiểm tra đã lưu.');});return()=>{active=false;};},[]);
 return <section className="rounded-xl border bg-white p-5 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Kết nối dữ liệu</h2><Link href="/assets?tab=connections" className="text-sm text-indigo-700 underline">Mở kiểm tra kết nối</Link></div><p className="text-sm text-slate-600">Thông tin dưới đây là kết quả đã lưu, có thể đã cũ; mở phần kiểm tra để xác nhận lại. Trang này không tự kết nối hoặc đồng bộ dịch vụ.</p>{error&&<p role="alert" className="text-sm text-amber-800">{error}</p>}<div className="grid gap-3 sm:grid-cols-3"><div className="rounded-lg border p-3 text-sm"><strong>Meta báo cáo</strong><p className="mt-1 text-slate-600">Chưa kiểm tra trong trang này. Dùng kiểm tra Meta chỉ đọc với tài khoản cần xem.</p></div>{(['drive','sheets'] as const).map(service=>{const st=statuses?.[service];const date=st?.checkedAt?new Date(st.checkedAt):null;return <div key={service} className="rounded-lg border p-3 text-sm"><strong>{service==='drive'?'Google Drive':'Google Sheet'}</strong><p className="mt-1 text-slate-600">{error?'Không xác định':!statuses?'Đang tải kết quả đã lưu…':!st?'Chưa có kết quả kiểm tra đã lưu':`${st.ok?'Lần trước báo thành công':'Lần trước báo lỗi'}${st.mode==='sandbox'?' · mô phỏng':''}`}</p>{date&&!Number.isNaN(date.getTime())&&<p className="mt-1 text-xs text-slate-500">Lúc {date.toLocaleString('vi-VN')}</p>}</div>;})}</div></section>;
}
