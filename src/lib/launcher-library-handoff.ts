import type {CreativeDTO} from '../types/domain';
export function libraryHandoff(params:Pick<URLSearchParams,'get'|'has'>){
 const value=params.has('library')?params.get('library'):params.get('flow')==='flow1_drive'?params.get('creativeId'):null;
 if(value===null)return {ids:[] as number[],error:''};
 const parts=value.split(',');
 if(parts.length>50||parts.some(x=>!/^\d{1,10}$/.test(x)||!Number.isSafeInteger(Number(x))||Number(x)<=0))return {ids:[],error:'Lựa chọn Media không hợp lệ (tối đa 50).'};
 const ids=parts.map(Number);
 if(new Set(ids).size!==ids.length)return {ids:[],error:'Lựa chọn có Media trùng nhau.'};
 return {ids,error:''};
}
export function matchLibraryHandoff(ids:number[],media:CreativeDTO[],product:string){
 const matches=ids.map(id=>media.find(m=>m.id===id));
 if(!ids.length)return {media:[] as CreativeDTO[],error:''};
 if(matches.some(m=>!m))return {media:[],error:'Có Media không còn trong kho. Hãy chọn lại từ Thư viện.'};
 const items=matches as CreativeDTO[];
 if(!product||items.some(m=>m.product?.code!==product))return {media:[],error:'Sản phẩm không khớp lựa chọn từ Thư viện. Kiểm tra thiết lập chung.'};
 const type=items[0].mediaType;
 if(!['image','video'].includes(type)||items.some(m=>m.mediaType!==type))return {media:[],error:'Chỉ chuyển Media cùng loại trong một lần.'};
 return {media:items,error:''};
}
