/** Conservative preview for explicitly selected Drive files. This function never writes. */
export type SelectedSheetFile = { id:string; name:string; productCode:string; mimeType:string };
export type SelectedSheetChange = { row:number; code:string; fileId:string; changes:Array<{column:'D'|'J'|'O'|'P'; before:string; after:string}>; existingName:string; driveName:string; reason:string };
const norm=(v:unknown)=>typeof v==='string'?v.trim().toUpperCase():'';
const text=(v:unknown)=>typeof v==='string'?v:String(v??'');
export function planSelectedDriveSheet(values:unknown[][], files:SelectedSheetFile[], products:string[], formats:string[]):SelectedSheetChange[] {
 const h=values[0]??[];
 if(h[0]!=='Mã Media'||h[3]!=='Tên SP'||h[9]!=='Định dạng'||h[14]!=='Link Media / Post ID'||h[15]!=='Tên media') throw new Error('Cấu trúc Sheet đã thay đổi');
 const normProducts=products.map(norm),normFormats=formats.map(norm);
 return files.map(f=>{
  const code=/^(M\d+)(?=[_.-]|$)/i.exec(f.name)?.[1].toUpperCase()??'';
  const result:SelectedSheetChange={row:0,code,fileId:f.id,changes:[],existingName:'',driveName:f.name,reason:''};
  const rows=values.slice(1).map((r,i)=>({r,row:i+2})).filter(x=>norm(x.r[0])===code);
  if(!code || !/^[A-Za-z0-9_-]+$/.test(f.id) || files.filter(x=>x.id===f.id).length!==1 || files.filter(x=>/^(M\d+)(?=[_.-]|$)/i.exec(x.name)?.[1].toUpperCase()===code).length!==1 || rows.length!==1){result.reason='Mã hoặc file không duy nhất, hoặc không có dòng Sheet';return result;}
  const {r,row}=rows[0];result.row=row;result.existingName=text(r[15]);
  const product=norm(f.productCode),format=f.mimeType.startsWith('video/')?'VID':f.mimeType.startsWith('image/')?'IMG':'';
  const productIndex=normProducts.indexOf(product),formatIndex=normFormats.indexOf(format);
  if(!product||!format||productIndex<0||normProducts.lastIndexOf(product)!==productIndex||formatIndex<0||normFormats.lastIndexOf(format)!==formatIndex){result.reason='Sản phẩm hoặc định dạng không hợp lệ';return result;}
  const link=`https://drive.google.com/file/d/${f.id}/view`;
  if((text(r[3])&&norm(r[3])!==product)||(text(r[9])&&norm(r[9])!==format)||(text(r[14])&&text(r[14])!==link)){result.reason='Sản phẩm, định dạng hoặc link đã có dữ liệu khác';return result;}
  if(text(r[15]).startsWith('=')){result.reason='Tên media là công thức; không ghi đè';return result;}
  const changes:SelectedSheetChange['changes']=[];
  if(!text(r[3]))changes.push({column:'D',before:'',after:products[productIndex]});
  if(!text(r[9]))changes.push({column:'J',before:'',after:formats[formatIndex]});
  if(!text(r[14]))changes.push({column:'O',before:'',after:link});
  if(text(r[15])!==f.name)changes.push({column:'P',before:text(r[15]),after:f.name});
  result.changes=changes;result.reason=changes.length?'Có thay đổi cần xác nhận':'Đã khớp';return result;
 });
}
