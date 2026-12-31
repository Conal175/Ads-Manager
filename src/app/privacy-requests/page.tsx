import {pool} from '@/db';
import {authClient} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';
import {notFound} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function Page(){
 const identity=await resolveIdentity(await authClient());
 if(!identity.authenticated||identity.role!=='admin')notFound();
 const {rows}=await pool.query('select id,email,details,created_at from public.privacy_requests order by created_at desc limit 100');
 return <main className="p-6 space-y-5"><h1 className="text-xl font-bold">Yêu cầu quyền riêng tư · 100 mục gần nhất</h1>
 {!rows.length&&<p>Chưa có yêu cầu.</p>}
 {rows.map(r=><article className="border p-4 rounded-lg break-words" key={r.id}><p>{r.email} · {new Date(r.created_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</p><small>{r.id}</small><p>{r.details}</p></article>)}</main>
}