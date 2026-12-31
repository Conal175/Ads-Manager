import type { ReactNode } from 'react';
export function PolicyPage({title,sections,children}:{title:string;sections:string[][];children?:ReactNode}){
 return <main style={{background:'#0c1420',color:'#e3ebf5',minHeight:'100dvh',height:'100dvh',overflowY:'auto'}}>
 <article style={{maxWidth:800,margin:'0 auto',padding:'44px 24px 90px',lineHeight:1.75}}>
 <header style={{color:'#63e1c7',fontWeight:700}}>ADS Manager · AdsPulse OS</header>
 <h1 style={{fontSize:'clamp(28px,5vw,40px)',lineHeight:1.2,fontWeight:750,margin:'16px 0'}}>{title}</h1>
 <p style={{color:'#9eb1c6'}}>Cập nhật ngày 01/01/2027</p>
 {sections.map(([name,body])=><section key={name} style={{marginTop:26}}>
 <h2 style={{fontSize:19,fontWeight:650,marginBottom:6}}>{name}</h2><p>{body}</p></section>)}
 {children}
 <nav style={{display:'flex',flexWrap:'wrap',gap:18,color:'#63e1c7',borderTop:'1px solid #364657',marginTop:38,paddingTop:18}}>
 <a href="/privacy-policy">Quyền riêng tư</a><a href="/terms-of-service">Điều khoản</a><a href="/data-deletion">Liên hệ và xóa dữ liệu</a>
 </nav></article></main>
}