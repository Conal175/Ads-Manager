'use client';
import {useState} from 'react';
export default function Contact(){
 const [message,set]=useState(''),[busy,lock]=useState(false);
 return <form style={{display:'grid',gap:14,marginTop:28}} onSubmit={async e=>{
  e.preventDefault();if(busy)return;
  const form=e.currentTarget;
  lock(true);set('');
  try{
   const res=await fetch('/api/privacy-request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});
   const data=await res.json();
   if(res.ok){form.reset();set('Đã tiếp nhận. Mã yêu cầu '+data.id)}
   else set(data.error||'Không thể nhận yêu cầu. Vui lòng thử lại sau.');
  }catch{set('Không thể xác nhận. Vui lòng kiểm tra kết nối.')}finally{lock(false)}
 }}>
 <h2 className="text-lg font-semibold">Liên hệ nhóm quản trị ADS Manager</h2>
 <label>Email nhận phản hồi<input style={{display:'block',width:'100%',padding:12,border:'1px solid #617287',borderRadius:8}} type="email" name="email" required maxLength={254}/></label>
 <label>Yêu cầu xóa dữ liệu hoặc câu hỏi về quyền riêng tư<textarea style={{display:'block',width:'100%',padding:12,border:'1px solid #617287',borderRadius:8}} name="details" required minLength={8} maxLength={1200} rows={4}/></label>
 <p>Thông tin được lưu để xử lý yêu cầu và liên hệ với bạn. Không gửi thông tin đăng nhập.</p>
 <button style={{background:'#53dabe',padding:12,color:'#081824',fontWeight:700,borderRadius:8}} disabled={busy}>{busy?'Đang gửi…':'Gửi yêu cầu'}</button><p role="status">{message}</p>
 </form>
}