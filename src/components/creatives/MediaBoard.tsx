'use client';
import {useEffect,useState,useRef,type ComponentProps} from 'react';
import {DriveCreativeGrid} from './DriveCreativeGrid';
import {CopyShelf} from '../CopyShelf';
import type {CreativeDTO} from '@/types/domain';
type Usage={media:number;account:string;video:string;ad:string;campaign:string;name:string;grp:string;page:string;post:string;state:string;message:string};
type Daily={id:string;account:string;date:string;spend:number;clicks:number;impressions:number;currency:string;results:number|null};
type Info={admin:boolean;usage:Usage[];days:Daily[]};
const distinct=(r:string[])=>new Set(r.filter(Boolean)).size;
function performance(days:Daily[],links:Usage[],period:number){
 const start=new Date();start.setDate(start.getDate()-period+1);
 const since=start.toLocaleDateString('sv-SE');
 return days.filter(d=>d.date>=since&&links.some(u=>u.ad===d.id&&u.account===d.account))
}
export function MediaBoard(props:ComponentProps<typeof DriveCreativeGrid>&{info:Info}){
 const {creatives,info}=props;
 const [view,V]=useState('table'),[filter,F]=useState(''),[chosen,C]=useState<number[]>([]),[item,I]=useState<CreativeDTO>(),[tab,T]=useState(0),[period,D]=useState(7),[lookup,L]=useState(''),[compact,K]=useState(false);
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{V(localStorage.getItem('media.v2.view')||'table');K(localStorage.getItem('media.v2.compact')==='1')},[]);
 useEffect(()=>{if(item)ref.current?.showModal()},[item]);
 const by=(c:CreativeDTO)=>info.usage.filter(x=>Number(x.media)===c.id);
 const used=(c:CreativeDTO)=>by(c).some(x=>x.ad);
 const shown=creatives.filter(c=>(!filter||filter==='used'&&used(c)||filter==='new'&&!used(c)||filter==='warn'&&c.sizeWarning)&&(!lookup||by(c).some(x=>[x.account,x.page,x.name,x.ad,x.video].join(' ').toLowerCase().includes(lookup.toLowerCase()))));
 const links=item?by(item):[],days=performance(info.days,links,period);
 const selected=shown.filter(x=>chosen.includes(x.id));
 function pick(c:CreativeDTO){return <input aria-label={'Chọn '+c.creativeCode} type="checkbox" checked={chosen.includes(c.id)} onChange={e=>C(e.target.checked?[...chosen,c.id]:chosen.filter(i=>i!==c.id))}/>}
 function detail(c:CreativeDTO){return <button onClick={()=>{T(0);I(c)}}>Chi tiết</button>}
 const launch=(cs:CreativeDTO[])=>'/launcher?library='+cs.map(c=>c.id).join(',');
 const page=(c:CreativeDTO)=>'/pages?media='+encodeURIComponent(c.driveFileId);
 return <>
 <div className="rv-cards">{[['Media đã lọc',creatives.length],['Đã tải lên Meta',info.admin?creatives.filter(c=>by(c).some(x=>x.state==='ready')).length:'—'],['Đã tạo Ads',info.admin?creatives.filter(used).length:'—'],['Cảnh báo dung lượng',creatives.filter(x=>x.sizeWarning).length]].map(([k,v])=><div key={k}>{k}<b>{v}</b></div>)}</div>
 <div className="rv-row">{['table','grid'].map((v,i)=><button key={v} aria-pressed={view===v} onClick={()=>{V(v);localStorage.setItem('media.v2.view',v)}}>{i?'Lưới':'Bảng'}</button>)}
 {view==='table'&&<button onClick={()=>{K(!compact);localStorage.setItem('media.v2.compact',compact?'0':'1')}}>{compact?'Đủ cột':'Thu gọn cột'}</button>}
 {info.admin&&<><select value={filter} onChange={e=>F(e.target.value)}><option value="">Mọi trạng thái sử dụng</option><option value="used">Đã tạo Ads</option><option value="new">Chưa thấy Ads</option><option value="warn">Cảnh báo dung lượng</option></select><input value={lookup} onChange={e=>L(e.target.value)} placeholder="TKQC, Page ID, chiến dịch…"/></>}
 <small>Phạm vi lịch sử Launcher của bạn · Nhãn vòng đời chỉnh thủ công</small></div>
 <DriveCreativeGrid {...props} creatives={shown} table={view==='table'} extra={c=><div className="rv-row p-2">{pick(c)}{detail(c)}<small>{used(c)?by(c).filter(x=>x.ad).length+' Ads':''}</small></div>}/>
 {view==='table'&&<div className="rv-list"><table><thead><tr><th><input type="checkbox" aria-label="Chọn các dòng hiển thị" checked={!!shown.length&&shown.length===selected.length} onChange={e=>C(e.target.checked?shown.map(x=>x.id):[])}/></th><th>Media</th><th>Sản phẩm</th>{!compact&&<><th>Loại</th><th>Dung lượng</th><th>Video Meta</th></>}<th>Ads đã tạo</th><th>Thao tác</th></tr></thead>
 <tbody>{shown.map(c=><tr key={c.id}><td>{pick(c)}</td><td><button onClick={()=>props.onOpenPreview(c)}>{c.creativeCode} ↗</button><small className="block truncate max-w-64" title={c.fileName}>{c.fileName}</small></td><td>{c.product?.code}</td>{!compact&&<><td>{c.mediaType}</td><td>{c.sizeWarning?'⚠ ':''}{c.fileSizeMb} MB</td><td>{info.admin?distinct([...by(c).map(x=>x.video),...c.mediaCache.map(x=>x.metaVideoId)]):'—'}</td></>}<td>{info.admin?distinct(by(c).map(x=>x.ad)):'—'}</td><td><div className="rv-row">{detail(c)}<a className="rv-btn" href={launch([c])}>Tạo Ads</a>{info.admin&&<a className="rv-btn" href={page(c)}>Đăng Page</a>}</div></td></tr>)}</tbody></table></div>}
 {!!selected.length&&<div className="rv-row rv-foot"><strong>{selected.length} media đang chọn trong kết quả</strong><button onClick={()=>C([])}>Bỏ chọn</button>{selected.length<=50&&selected.every(x=>x.productId===selected[0].productId&&x.mediaType===selected[0].mediaType)?<a className="rv-btn rv-primary" href={launch(selected)}>Chuyển sang Launcher</a>:<span>Chọn tối đa 50 file cùng sản phẩm và loại.</span>}</div>}
 {item&&<dialog ref={ref} className="rv-drawer" onClose={()=>I(undefined)}><div className="rv-row"><h1>{item.creativeCode}</h1><button onClick={()=>ref.current?.close()}>Đóng</button></div>
 <div className="rv-row my-4">{['Thông tin','Lịch sử','Content','Hiệu quả'].map((s,i)=><button key={s} aria-pressed={tab===i} onClick={()=>T(i)}>{s}</button>)}</div>
 {tab===0?<section className="rv-panel space-y-3"><h2>{item.fileName}</h2><p>{item.driveFolderPath}</p><p>{item.mediaType} · {item.fileSizeMb} MB · {item.durationSec||'—'} giây</p><p>Hook / Angle · {item.hookAngle||'Chưa gắn'}</p><a className="rv-link" href={'https://drive.google.com/file/d/'+encodeURIComponent(item.driveFileId)+'/view'} target="_blank" rel="noreferrer">Mở Drive ↗</a><div className="rv-row"><a className="rv-btn" href={launch([item])}>Tạo Ads</a>{info.admin&&<a className="rv-btn" href={page(item)}>Đăng Page</a>}</div></section>:tab===1?<>{!links.length&&<p>Chưa có lịch sử Launcher được liên kết trong phạm vi truy cập.</p>}{links.map((x,i)=><article key={i} className="rv-panel space-y-2"><b>{x.name||'Đã tải tài nguyên'} · {x.grp}</b><p>TKQC {x.account} · Video {x.video} · {x.state}</p>{x.ad&&<><p>Ad {x.ad} · Post {x.post||'chưa xác minh'}</p><p>{x.message}</p><a className="rv-btn" href={'/comments?page='+x.page+'&ad='+x.ad}>Seeding</a> <a className="rv-link" target="_blank" rel="noreferrer" href={'https://adsmanager.facebook.com/adsmanager/manage/ads?act='+x.account+'&selected_ad_ids='+x.ad}>Meta ↗</a></>}</article>)}
 {item.posts.map(p=><p key={p.effectiveObjectStoryId}>Post ID · {p.effectiveObjectStoryId}</p>)}{item.mediaCache.map(x=><p key={x.id}>{x.adAccountMetaId} · {x.metaVideoId}</p>)}</>:tab===2?<CopyShelf media={item.creativeCode} admin={info.admin}/>:<>
 <select value={period} onChange={e=>D(Number(e.target.value))}>{[1,3,7,14,30].map(n=><option key={n} value={n}>{n} ngày</option>)}</select>
 {!days.length?<p className="rv-msg">Chưa đủ dữ liệu báo cáo cho các Ad ID đã liên kết.</p>:[...new Set(days.map(x=>x.currency))].map(currency=>{
 const rows=days.filter(x=>x.currency===currency),sum=(key:'spend'|'impressions'|'clicks')=>rows.reduce((s,r)=>s+Number(r[key]),0),cost=sum('spend'),im=sum('impressions'),clicks=sum('clicks');
 return <section className="rv-panel" key={currency}><h2>{cost.toLocaleString('vi-VN')} {currency}</h2><p>{distinct(rows.map(x=>x.date))} ngày có dữ liệu · {im} lượt hiển thị · {clicks} lượt nhấp</p><p>CTR {im?(100*clicks/im).toFixed(2)+'%':'—'} · CPM {im?(cost*1000/im).toFixed(2):'—'} · CPC {clicks?(cost/clicks).toFixed(2):'—'}</p></section>})}</>}
 </dialog>}</>
}
